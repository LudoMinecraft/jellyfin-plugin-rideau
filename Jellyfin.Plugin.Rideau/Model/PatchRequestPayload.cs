using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.Rideau.Model;

/// <summary>
/// What the File Transformation plugin hands over when index.html is requested.
/// </summary>
public class PatchRequestPayload
{
    /// <summary>
    /// Gets or sets the file contents.
    /// </summary>
    [JsonPropertyName("contents")]
    public string? Contents { get; set; }
}
