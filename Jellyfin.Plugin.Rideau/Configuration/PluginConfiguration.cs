using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.Rideau.Configuration;

/// <summary>
/// Settings of the Rideau plugin. Every improvement has its own switch.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Gets or sets a value indicating whether the home page opens on a featured title.</summary>
    public bool Hero { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the featured title plays its trailer.</summary>
    public bool Trailers { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether trailers from YouTube are asked for in 4K.</summary>
    public bool Trailers4K { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether SponsorBlock is asked which parts of a trailer to skip.</summary>
    public bool SponsorBlock { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the colour palette is applied.</summary>
    public bool Palette { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the cards are restyled.</summary>
    public bool Cards { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the header is transparent at the top of a page.</summary>
    public bool Header { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the detail page is restyled.</summary>
    public bool Details { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the sign-in page is restyled.</summary>
    public bool Login { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the home page shows placeholders while it loads.</summary>
    public bool Skeletons { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether pages fade in.</summary>
    public bool Transitions { get; set; } = true;

    /// <summary>Gets or sets the accent colour, written as #rrggbb.</summary>
    public string AccentColor { get; set; } = "#d9b36c";
}
