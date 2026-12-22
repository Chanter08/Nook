using System.Text.Json;
using Nook.Api.Endpoints;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class EndpointRuleTests
{
    [Theory]
    [InlineData("image/jpeg", ".jpg")]
    [InlineData("IMAGE/PNG", ".png")]
    [InlineData("image/webp", ".webp")]
    [InlineData("image/svg+xml", null)]
    [InlineData("text/html", null)]
    [InlineData(null, null)]
    public void PlantPhotoExtensionComesFromAllowedTypesOnly(string? contentType, string? expected) =>
        Assert.Equal(expected, PlantEndpoints.PlantImageExtension(contentType));

    [Fact]
    public void OnlyNookPlantPhotosAreDeleted()
    {
        var files = PlantEndpoints.PlantPhotoFiles("root", ["/images/plants/1-a.jpg", "/images/plants/1-a.jpg",
            "/images/plants/../recipes/pasta.jpg", "/images/recipes/pasta.jpg", "https://example.com/x.jpg", "/images/plants/"]);
        Assert.Equal(Path.Combine("root", "images", "plants", "1-a.jpg"), Assert.Single(files));
    }

    [Fact]
    public void StoredDatesAreSentAsUtc()
    {
        var options = new JsonSerializerOptions();
        options.Converters.Add(new UtcDateTimeJsonConverter());
        // SQL Server returns datetime2 without a kind.
        var stored = new DateTime(2026, 7, 1, 22, 30, 0, DateTimeKind.Unspecified);

        Assert.Equal("\"2026-07-01T22:30:00Z\"", JsonSerializer.Serialize(stored, options));
        Assert.Equal("\"2026-07-01T22:30:00Z\"", JsonSerializer.Serialize<DateTime?>(stored, options));
        Assert.Equal(new DateTime(2026, 7, 1, 20, 30, 0),
            JsonSerializer.Deserialize<DateTime>("\"2026-07-01T22:30:00+02:00\"", options));
    }

    [Fact]
    public void RepeatingChoresKeepTheirScheduleWhenOverdue()
    {
        var today = new DateOnly(2027, 3, 5);
        Assert.Equal(new DateOnly(2027, 3, 31), ChoreEndpoints.GetNextDueDate(new DateOnly(2027, 1, 31), "Monthly", today));
        Assert.Equal(new DateOnly(2027, 3, 8), ChoreEndpoints.GetNextDueDate(new DateOnly(2027, 2, 15), "Weekly", today));
        Assert.Equal(new DateOnly(2027, 3, 6), ChoreEndpoints.GetNextDueDate(null, "Daily", today));
        // The original day comes back after a shorter month.
        Assert.Equal(new DateOnly(2027, 2, 28), ChoreEndpoints.GetNextDueDate(new DateOnly(2027, 1, 31), "Monthly", new DateOnly(2027, 1, 31), 31));
        Assert.Equal(new DateOnly(2027, 3, 31), ChoreEndpoints.GetNextDueDate(new DateOnly(2027, 2, 28), "Monthly", new DateOnly(2027, 2, 28), 31));
        // Completing early moves to the occurrence after the one just finished.
        Assert.Equal(new DateOnly(2027, 3, 17), ChoreEndpoints.GetNextDueDate(new DateOnly(2027, 3, 10), "Weekly", today));
    }
}
