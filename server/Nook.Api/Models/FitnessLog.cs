namespace Nook.Api.Models;

/// <summary>One member's targets, habits and training start. Private to that member.</summary>
public class FitnessProfile
{
    public Guid UserId { get; set; }
    /// <summary>A small JSON document. FitnessRules lists every field it may hold.</summary>
    public string Data { get; set; } = "{}";
    public int Version { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

/// <summary>What one member logged on one day. Private to that member.</summary>
public class FitnessDay
{
    public Guid UserId { get; set; }
    public DateOnly Date { get; set; }
    public string Data { get; set; } = "{}";
    public int Version { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

/// <summary>The owner lets the viewer read their log. Without this row nobody else can.</summary>
public class FitnessShare
{
    public Guid OwnerId { get; set; }
    public Guid ViewerId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
