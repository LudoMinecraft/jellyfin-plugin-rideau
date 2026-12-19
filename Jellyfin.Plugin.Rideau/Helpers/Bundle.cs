using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Jellyfin.Plugin.Rideau.Configuration;

namespace Jellyfin.Plugin.Rideau.Helpers;

/// <summary>
/// Puts together the one stylesheet and the one script the browser loads, from the improvements that are switched on.
/// What is switched off is never sent.
/// </summary>
public static class Bundle
{
    private const string DefaultAccent = "#d9b36c";

    /// <summary>
    /// Builds the stylesheet.
    /// </summary>
    /// <param name="config">The plugin configuration.</param>
    /// <returns>The CSS text.</returns>
    public static string Css(PluginConfiguration config)
    {
        // The colour ends up inside CSS that every visitor loads, so nothing but a plain hex colour gets through.
        var accent = Regex.IsMatch(config.AccentColor ?? string.Empty, @"\A#[0-9a-fA-F]{6}\z") ? config.AccentColor : DefaultAccent;
        var css = new StringBuilder($":root{{--rideau-accent:{accent}}}\n").Append(Read("base.css"));

        // test/server.mjs reads this list, keep one entry per line
        (string File, bool Enabled)[] parts =
        {
            ("palette.css", config.Palette),
            ("cards.css", config.Cards),
            ("header.css", config.Header),
            ("hero.css", config.Hero),
            ("details.css", config.Details),
            ("login.css", config.Login),
            ("skeletons.css", config.Skeletons),
            ("transitions.css", config.Transitions),
        };
        foreach (var (file, enabled) in parts)
        {
            if (enabled)
            {
                css.Append(Read(file));
            }
        }

        return css.ToString();
    }

    /// <summary>
    /// Builds the script.
    /// </summary>
    /// <param name="config">The plugin configuration.</param>
    /// <returns>The JavaScript text.</returns>
    public static string Js(PluginConfiguration config)
        => "window.RideauConfig=" + JsonSerializer.Serialize(new { hero = config.Hero, trailers = config.Trailers, trailers4k = config.Trailers4K, sponsorBlock = config.SponsorBlock }) + ";\n" + Read("rideau.js");

    private static string Read(string file)
    {
        using var stream = typeof(Bundle).Assembly.GetManifestResourceStream("Jellyfin.Plugin.Rideau.Web." + file)
            ?? throw new FileNotFoundException("Embedded resource not found", file);
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
