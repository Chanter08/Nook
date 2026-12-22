using System.Text.Json;
using System.Text.Json.Serialization;

namespace Nook.Api.Services;

/// <summary>
/// Every DateTime Nook stores is UTC, but SQL Server's datetime2 has no offset, so values
/// come back as Unspecified and would be sent without a "Z". Browsers then read them as
/// local time. Always label them as UTC on the wire.
/// </summary>
public sealed class UtcDateTimeJsonConverter : JsonConverter<DateTime>
{
    public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        ToUtc(reader.GetDateTime());

    public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options) =>
        writer.WriteStringValue(ToUtc(value));

    private static DateTime ToUtc(DateTime value) => value.Kind == DateTimeKind.Unspecified
        ? DateTime.SpecifyKind(value, DateTimeKind.Utc)
        : value.ToUniversalTime();
}
