using System.Data;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Services;

namespace Nook.Api.Endpoints;

public static class PlantEndpoints
{
    public static IEndpointRouteBuilder MapPlantEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/plants");

        group.MapGet("", GetPlants);
        group.MapGet("/weather", GetGardenWeather);
        group.MapGet("/{id:int}", GetPlant);
        group.MapGet("/{id:int}/advice", GetPlantAdvice);
        group.MapPost("", CreatePlant);
        group.MapPut("/{id:int}", UpdatePlant);
        group.MapDelete("/{id:int}", DeletePlant);
        group.MapPost("/{id:int}/observations", AddObservation).DisableAntiforgery();
        group.MapPost("/{id:int}/care", AddCareEvent);
        group.MapPost("/care/bulk", AddBulkCareEvent);
        group.MapPost("/analyze", AnalyzePhoto).DisableAntiforgery();

        return app;
    }

    private static async Task<IResult> GetGardenWeather(MaltaWeatherService weatherService, CancellationToken cancellationToken)
    {
        try
        {
            return Results.Ok(await weatherService.GetContextAsync(cancellationToken));
        }
        catch (Exception ex)
        {
            return Results.Problem($"Weather data is temporarily unavailable: {ex.Message}", statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    private static async Task<IResult> GetPlantAdvice(
        int id,
        NookDbContext db,
        MaltaWeatherService weatherService,
        PlantCareAdviceService adviceService,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT p.Name, p.Species, p.Location, p.Notes,
                   (SELECT MAX(c.OccurredAtUtc) FROM PlantCareEvent c
                    WHERE c.PlantId = p.PlantId AND c.EventType = 'Watered') AS LastWateredAtUtc,
                   (SELECT TOP 1 o.Notes FROM PlantObservation o
                    WHERE o.PlantId = p.PlantId ORDER BY o.ObservedAtUtc DESC, o.PlantObservationId DESC) AS LatestObservationNotes,
                   (SELECT TOP 1 o.IssueSummary FROM PlantObservation o
                    WHERE o.PlantId = p.PlantId ORDER BY o.ObservedAtUtc DESC, o.PlantObservationId DESC) AS LatestIssueSummary,
                   p.GrowingIn, p.RainExposure, p.SunExposure
            FROM Plant p
            WHERE p.PlantId = @id;
            """;
        AddParameter(command, "@id", id);

        PlantAdviceInput plant;
        await using (var reader = await command.ExecuteReaderAsync(cancellationToken))
        {
            if (!await reader.ReadAsync(cancellationToken)) return Results.NotFound();
            plant = new PlantAdviceInput(
                reader.GetString(0),
                GetNullableString(reader, 1),
                GetNullableString(reader, 2),
                GetNullableString(reader, 3),
                reader.IsDBNull(4) ? null : reader.GetDateTime(4),
                GetNullableString(reader, 5),
                GetNullableString(reader, 6),
                GetNullableString(reader, 7),
                GetNullableString(reader, 8),
                GetNullableString(reader, 9));
        }

        try
        {
            var weather = await weatherService.GetContextAsync(cancellationToken);
            return Results.Ok(adviceService.Build(plant, weather));
        }
        catch (Exception ex)
        {
            return Results.Problem($"Plant advice is temporarily unavailable: {ex.Message}", statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    private static async Task<IResult> GetPlants(NookDbContext db)
    {
        var rows = new List<object>();
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();

        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT p.PlantId, p.Name, p.Species, p.Variety, p.Location, p.AcquiredDate,
                   p.Notes, p.CoverImageUrl, p.CreatedAtUtc,
                   (SELECT MAX(o.ObservedAtUtc) FROM PlantObservation o WHERE o.PlantId = p.PlantId) AS LastObservedAtUtc,
                   (SELECT MAX(c.OccurredAtUtc) FROM PlantCareEvent c WHERE c.PlantId = p.PlantId AND c.EventType = 'Watered') AS LastWateredAtUtc,
                   p.GrowingIn, p.RainExposure, p.SunExposure
            FROM Plant p
            ORDER BY p.Name;
            """;

        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            rows.Add(ReadPlantSummary(reader));
        }

        return Results.Ok(rows);
    }

    private static async Task<IResult> GetPlant(int id, NookDbContext db)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();

        object? plant;
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = """
                SELECT PlantId, Name, Species, Variety, Location, AcquiredDate, Notes, CoverImageUrl, CreatedAtUtc,
                       GrowingIn, RainExposure, SunExposure
                FROM Plant WHERE PlantId = @id;
                """;
            AddParameter(command, "@id", id);

            await using var reader = await command.ExecuteReaderAsync();
            if (!await reader.ReadAsync()) return Results.NotFound();
            plant = new
            {
                id = reader.GetInt32(0),
                name = reader.GetString(1),
                species = GetNullableString(reader, 2),
                variety = GetNullableString(reader, 3),
                location = GetNullableString(reader, 4),
                acquiredDate = GetNullableDateOnly(reader, 5),
                notes = GetNullableString(reader, 6),
                coverImageUrl = GetNullableString(reader, 7),
                createdAtUtc = reader.GetDateTime(8),
                growingIn = GetNullableString(reader, 9),
                rainExposure = GetNullableString(reader, 10),
                sunExposure = GetNullableString(reader, 11)
            };
        }

        var observations = new List<object>();
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = """
                SELECT PlantObservationId, ObservedAtUtc, Notes, ImageUrl, IssueSummary
                FROM PlantObservation WHERE PlantId = @id
                ORDER BY ObservedAtUtc DESC, PlantObservationId DESC;
                """;
            AddParameter(command, "@id", id);
            await using var reader = await command.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                observations.Add(new
                {
                    id = reader.GetInt32(0),
                    observedAtUtc = reader.GetDateTime(1),
                    notes = GetNullableString(reader, 2),
                    imageUrl = GetNullableString(reader, 3),
                    issueSummary = GetNullableString(reader, 4)
                });
            }
        }

        var careEvents = new List<object>();
        await using (var command = connection.CreateCommand())
        {
            command.CommandText = """
                SELECT PlantCareEventId, EventType, OccurredAtUtc, Notes
                FROM PlantCareEvent WHERE PlantId = @id
                ORDER BY OccurredAtUtc DESC, PlantCareEventId DESC;
                """;
            AddParameter(command, "@id", id);
            await using var reader = await command.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                careEvents.Add(new
                {
                    id = reader.GetInt32(0),
                    eventType = reader.GetString(1),
                    occurredAtUtc = reader.GetDateTime(2),
                    notes = GetNullableString(reader, 3)
                });
            }
        }

        return Results.Ok(new { plant, observations, careEvents });
    }

    private static async Task<IResult> CreatePlant(PlantRequest request, NookDbContext db)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Results.BadRequest(new { message = "Plant name is required." });
        if (PlantTextError(request) is { } textError) return Results.BadRequest(new { message = textError });

        if (!IsValidCondition(request.GrowingIn, "pot", "ground") ||
            !IsValidCondition(request.RainExposure, "exposed", "sheltered", "indoor") ||
            !IsValidCondition(request.SunExposure, "full", "partial", "shade"))
            return Results.BadRequest(new { message = "Choose valid growing, rain and sunlight conditions." });

        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO Plant (Name, Species, Variety, Location, AcquiredDate, Notes, GrowingIn, RainExposure, SunExposure, CreatedAtUtc)
            OUTPUT INSERTED.PlantId
            VALUES (@name, @species, @variety, @location, @acquiredDate, @notes, @growingIn, @rainExposure, @sunExposure, SYSUTCDATETIME());
            """;
        AddParameter(command, "@name", request.Name.Trim());
        AddParameter(command, "@species", request.Species);
        AddParameter(command, "@variety", request.Variety);
        AddParameter(command, "@location", request.Location);
        AddParameter(command, "@acquiredDate", request.AcquiredDate);
        AddParameter(command, "@notes", request.Notes);
        AddParameter(command, "@growingIn", request.GrowingIn);
        AddParameter(command, "@rainExposure", request.RainExposure);
        AddParameter(command, "@sunExposure", request.SunExposure);
        var id = Convert.ToInt32(await command.ExecuteScalarAsync());
        return Results.Created($"/api/plants/{id}", new { id });
    }

    private static async Task<IResult> UpdatePlant(int id, PlantRequest request, NookDbContext db)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Results.BadRequest(new { message = "Plant name is required." });
        if (PlantTextError(request) is { } textError) return Results.BadRequest(new { message = textError });

        if (!IsValidCondition(request.GrowingIn, "pot", "ground") ||
            !IsValidCondition(request.RainExposure, "exposed", "sheltered", "indoor") ||
            !IsValidCondition(request.SunExposure, "full", "partial", "shade"))
            return Results.BadRequest(new { message = "Choose valid growing, rain and sunlight conditions." });

        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            UPDATE Plant SET Name=@name, Species=@species, Variety=@variety, Location=@location,
                AcquiredDate=@acquiredDate, Notes=@notes, GrowingIn=@growingIn,
                RainExposure=@rainExposure, SunExposure=@sunExposure
            WHERE PlantId=@id;
            """;
        AddParameter(command, "@id", id);
        AddParameter(command, "@name", request.Name.Trim());
        AddParameter(command, "@species", request.Species);
        AddParameter(command, "@variety", request.Variety);
        AddParameter(command, "@location", request.Location);
        AddParameter(command, "@acquiredDate", request.AcquiredDate);
        AddParameter(command, "@notes", request.Notes);
        AddParameter(command, "@growingIn", request.GrowingIn);
        AddParameter(command, "@rainExposure", request.RainExposure);
        AddParameter(command, "@sunExposure", request.SunExposure);
        return await command.ExecuteNonQueryAsync() == 0 ? Results.NotFound() : Results.NoContent();
    }

    private static async Task<IResult> DeletePlant(int id, IWebHostEnvironment environment, NookDbContext db, ILoggerFactory loggers)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();

        var photos = new List<string>();
        await using (var photoCommand = connection.CreateCommand())
        {
            photoCommand.CommandText = """
                SELECT CoverImageUrl FROM Plant WHERE PlantId=@id AND CoverImageUrl IS NOT NULL
                UNION SELECT ImageUrl FROM PlantObservation WHERE PlantId=@id AND ImageUrl IS NOT NULL;
                """;
            AddParameter(photoCommand, "@id", id);
            await using var reader = await photoCommand.ExecuteReaderAsync();
            while (await reader.ReadAsync()) photos.Add(reader.GetString(0));
        }

        await using var command = connection.CreateCommand();
        command.CommandText = "DELETE FROM Plant WHERE PlantId=@id;";
        AddParameter(command, "@id", id);
        if (await command.ExecuteNonQueryAsync() == 0) return Results.NotFound();

        foreach (var file in PlantPhotoFiles(environment.WebRootPath, photos))
        {
            try { File.Delete(file); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                loggers.CreateLogger("Nook.Plants").LogWarning(ex, "Could not delete a photo of removed plant {PlantId}", id);
            }
        }
        return Results.NoContent();
    }

    // Only files Nook itself stored in the plant folder; anything else is left alone.
    public static string[] PlantPhotoFiles(string webRoot, IEnumerable<string> urls) => urls
        .Where(url => url.StartsWith("/images/plants/", StringComparison.Ordinal))
        .Select(url => url["/images/plants/".Length..])
        .Where(name => name.Length > 0 && name == Path.GetFileName(name) && !name.Contains('\\') && name is not ("." or ".."))
        .Select(name => Path.Combine(webRoot, "images", "plants", name)).Distinct().ToArray();

    private static async Task<IResult> AddObservation(int id, HttpRequest request, IWebHostEnvironment environment, NookDbContext db)
    {
        if (!request.HasFormContentType)
            return Results.BadRequest(new { message = "Observation must be submitted as form data." });

        var form = await request.ReadFormAsync();
        var notes = form["notes"].ToString().Trim();
        var issueSummary = form["issueSummary"].ToString().Trim();
        var observedAt = DateTime.UtcNow;
        if (DateTime.TryParse(form["observedAtUtc"], out var parsed)) observedAt = parsed.ToUniversalTime();

        if (notes.Length > 1500 || issueSummary.Length > 500)
            return Results.BadRequest(new { message = "Keep notes under 1,500 characters and the issue summary under 500." });

        string? extension = null;
        var image = form.Files.GetFile("image");
        if (image is { Length: > 0 })
        {
            extension = PlantImageExtension(image.ContentType);
            if (extension is null)
                return Results.BadRequest(new { message = "Use a JPEG, PNG, or WebP plant photo." });
            if (image.Length > 10 * 1024 * 1024)
                return Results.BadRequest(new { message = "Plant photos must be 10 MB or smaller." });
        }

        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();

        await using (var existsCommand = connection.CreateCommand())
        {
            existsCommand.CommandText = "SELECT 1 FROM Plant WHERE PlantId=@id;";
            AddParameter(existsCommand, "@id", id);
            if (await existsCommand.ExecuteScalarAsync() is null) return Results.NotFound();
        }

        string? imageUrl = null;
        if (image is not null && extension is not null)
        {
            var directory = Path.Combine(environment.WebRootPath, "images", "plants");
            Directory.CreateDirectory(directory);
            var fileName = $"{id}-{Guid.NewGuid():N}{extension}";
            await using var stream = File.Create(Path.Combine(directory, fileName));
            await image.CopyToAsync(stream);
            imageUrl = $"/images/plants/{fileName}";
        }

        await using var command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO PlantObservation (PlantId, ObservedAtUtc, Notes, ImageUrl, IssueSummary)
            OUTPUT INSERTED.PlantObservationId
            SELECT @id, @observedAt, @notes, @imageUrl, @issueSummary
            WHERE EXISTS (SELECT 1 FROM Plant WHERE PlantId=@id);
            """;
        AddParameter(command, "@id", id);
        AddParameter(command, "@observedAt", observedAt);
        AddParameter(command, "@notes", string.IsNullOrWhiteSpace(notes) ? null : notes);
        AddParameter(command, "@imageUrl", imageUrl);
        AddParameter(command, "@issueSummary", string.IsNullOrWhiteSpace(issueSummary) ? null : issueSummary);

        var result = await command.ExecuteScalarAsync();
        if (result is null) return Results.NotFound();

        if (imageUrl is not null)
        {
            await using var coverCommand = connection.CreateCommand();
            coverCommand.CommandText = "UPDATE Plant SET CoverImageUrl=@imageUrl WHERE PlantId=@id;";
            AddParameter(coverCommand, "@id", id);
            AddParameter(coverCommand, "@imageUrl", imageUrl);
            await coverCommand.ExecuteNonQueryAsync();
        }

        return Results.Created($"/api/plants/{id}", new { id = Convert.ToInt32(result), imageUrl });
    }

    private static async Task<IResult> AnalyzePhoto(HttpRequest request, PlantAnalysisService service, CancellationToken cancellationToken)
    {
        if (!request.HasFormContentType)
            return Results.BadRequest(new { message = "Plant analysis requires an image upload." });

        var form = await request.ReadFormAsync(cancellationToken);
        var image = form.Files.GetFile("image");
        if (image is null)
            return Results.BadRequest(new { message = "Choose a plant photo first." });

        try
        {
            var result = await service.AnalyzeAsync(
                image,
                form["plantName"].ToString(),
                form["species"].ToString(),
                cancellationToken);
            return Results.Ok(result);
        }
        catch (PlantAnalysisException ex)
        {
            return Results.BadRequest(new { message = ex.Message });
        }
    }

    private static async Task<IResult> AddCareEvent(int id, CareEventRequest request, NookDbContext db)
    {
        var allowed = new[] { "Watered", "Fed", "Pruned", "Repotted", "Treated", "Moved", "Other" };
        if (!allowed.Contains(request.EventType, StringComparer.OrdinalIgnoreCase))
            return Results.BadRequest(new { message = "Unknown care event type." });
        if (request.Notes?.Trim().Length > 800)
            return Results.BadRequest(new { message = "Keep care notes under 800 characters." });

        var eventType = allowed.First(x => x.Equals(request.EventType, StringComparison.OrdinalIgnoreCase));
        var occurredAt = request.OccurredAtUtc ?? DateTime.UtcNow;
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();

        await using var command = connection.CreateCommand();
        command.CommandText = """
            INSERT INTO PlantCareEvent (PlantId, EventType, OccurredAtUtc, Notes)
            OUTPUT INSERTED.PlantCareEventId
            SELECT @id, @eventType, @occurredAt, @notes
            WHERE EXISTS (SELECT 1 FROM Plant WHERE PlantId=@id);
            """;
        AddParameter(command, "@id", id);
        AddParameter(command, "@eventType", eventType);
        AddParameter(command, "@occurredAt", occurredAt);
        AddParameter(command, "@notes", request.Notes);
        var result = await command.ExecuteScalarAsync();
        return result is null ? Results.NotFound() : Results.Created($"/api/plants/{id}", new { id = Convert.ToInt32(result) });
    }

    private static async Task<IResult> AddBulkCareEvent(BulkCareEventRequest request, NookDbContext db)
    {
        if (request.PlantIds is null || request.PlantIds.Count == 0)
            return Results.BadRequest(new { message = "Select at least one plant." });

        var plantIds = request.PlantIds.Distinct().ToArray();
        if (plantIds.Length > 100 || plantIds.Any(id => id <= 0))
            return Results.BadRequest(new { message = "Select between 1 and 100 valid plants." });

        var allowed = new[] { "Watered", "Fed", "Pruned", "Repotted", "Treated", "Moved", "Other" };
        if (!allowed.Contains(request.EventType, StringComparer.OrdinalIgnoreCase))
            return Results.BadRequest(new { message = "Unknown care event type." });
        if (request.Notes?.Trim().Length > 800)
            return Results.BadRequest(new { message = "Keep care notes under 800 characters." });

        var eventType = allowed.First(type => type.Equals(request.EventType, StringComparison.OrdinalIgnoreCase));
        var occurredAt = request.OccurredAtUtc ?? DateTime.UtcNow;

        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = connection.CreateCommand();
        command.Transaction = transaction;

        var placeholders = string.Join(", ", plantIds.Select((_, index) => $"@plant{index}"));
        command.CommandText = $"""
            INSERT INTO PlantCareEvent (PlantId, EventType, OccurredAtUtc, Notes)
            SELECT PlantId, @eventType, @occurredAt, @notes
            FROM Plant
            WHERE PlantId IN ({placeholders});
            """;
        AddParameter(command, "@eventType", eventType);
        AddParameter(command, "@occurredAt", occurredAt);
        AddParameter(command, "@notes", string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim());
        for (var index = 0; index < plantIds.Length; index++)
            AddParameter(command, $"@plant{index}", plantIds[index]);

        var createdCount = await command.ExecuteNonQueryAsync();
        if (createdCount != plantIds.Length)
        {
            await transaction.RollbackAsync();
            return Results.BadRequest(new { message = "One or more selected plants no longer exist. No logs were saved." });
        }

        await transaction.CommitAsync();
        return Results.Ok(new { createdCount });
    }

    private static object ReadPlantSummary(IDataRecord reader) => new
    {
        id = reader.GetInt32(0),
        name = reader.GetString(1),
        species = GetNullableString(reader, 2),
        variety = GetNullableString(reader, 3),
        location = GetNullableString(reader, 4),
        acquiredDate = GetNullableDateOnly(reader, 5),
        notes = GetNullableString(reader, 6),
        coverImageUrl = GetNullableString(reader, 7),
        createdAtUtc = reader.GetDateTime(8),
        lastObservedAtUtc = reader.IsDBNull(9) ? (DateTime?)null : reader.GetDateTime(9),
        lastWateredAtUtc = reader.IsDBNull(10) ? (DateTime?)null : reader.GetDateTime(10),
        growingIn = GetNullableString(reader, 11),
        rainExposure = GetNullableString(reader, 12),
        sunExposure = GetNullableString(reader, 13)
    };

    // These files are served from Nook's own origin, so never take the extension from the
    // upload: an .html or .svg "photo" would run as a page with access to the whole API.
    public static string? PlantImageExtension(string? contentType) =>
        contentType?.Split(';')[0].Trim().ToLowerInvariant() switch
        {
            "image/jpeg" or "image/jpg" => ".jpg",
            "image/png" => ".png",
            "image/webp" => ".webp",
            _ => null
        };

    private static string? GetNullableString(IDataRecord reader, int index) =>
        reader.IsDBNull(index) ? null : reader.GetString(index);

    private static DateOnly? GetNullableDateOnly(IDataRecord reader, int index) =>
        reader.IsDBNull(index) ? null : DateOnly.FromDateTime(reader.GetDateTime(index));

    private static string? PlantTextError(PlantRequest request) =>
        request.Name.Trim().Length > 120 || request.Species?.Length > 160 || request.Variety?.Length > 120 ||
        request.Location?.Length > 120 || request.Notes?.Length > 1000
            ? "Keep the name, variety and location under 120 characters, species under 160 and notes under 1,000."
            : null;

    private static bool IsValidCondition(string? value, params string[] allowed) =>
        value is null || allowed.Contains(value, StringComparer.OrdinalIgnoreCase);

    private static void AddParameter(System.Data.Common.DbCommand command, string name, object? value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value ?? DBNull.Value;
        command.Parameters.Add(parameter);
    }

    public sealed record PlantRequest(
        string Name, string? Species, string? Variety, string? Location, DateOnly? AcquiredDate, string? Notes,
        string? GrowingIn, string? RainExposure, string? SunExposure);
    public sealed record CareEventRequest(string EventType, DateTime? OccurredAtUtc, string? Notes);
    public sealed record BulkCareEventRequest(List<int>? PlantIds, string EventType, DateTime? OccurredAtUtc, string? Notes);
}
