using Jellyfin.Plugin.Rideau.Model;

namespace Jellyfin.Plugin.Rideau.Helpers;

/// <summary>
/// Callback for the File Transformation plugin.
/// </summary>
public static class TransformationPatches
{
    /// <summary>
    /// Adds the plugin's tags to index.html as it is served.
    /// </summary>
    /// <param name="payload">The original file.</param>
    /// <returns>The file with the tags.</returns>
    public static string IndexHtml(PatchRequestPayload payload) => ScriptInjector.AddTags(payload?.Contents ?? string.Empty);
}
