using System;
using System.Security.Cryptography;
using System.Text;
using Jellyfin.Plugin.Rideau.Configuration;
using Jellyfin.Plugin.Rideau.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;

namespace Jellyfin.Plugin.Rideau.Api;

/// <summary>
/// Serves the stylesheet and the script. Both load before anyone signs in, so they are public; they hold no private data.
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("Rideau")]
public class RideauController : ControllerBase
{
    private static PluginConfiguration Config => RideauPlugin.Instance?.Configuration ?? new PluginConfiguration();

    /// <summary>
    /// Gets the stylesheet.
    /// </summary>
    /// <returns>The CSS of the improvements that are switched on.</returns>
    [HttpGet("rideau.css")]
    public IActionResult GetCss() => Serve(Bundle.Css(Config), "text/css; charset=utf-8");

    /// <summary>
    /// Gets the script.
    /// </summary>
    /// <returns>The JavaScript with its settings.</returns>
    [HttpGet("rideau.js")]
    public IActionResult GetJs() => Serve(Bundle.Js(Config), "application/javascript; charset=utf-8");

    private FileContentResult Serve(string text, string contentType)
    {
        var bytes = Encoding.UTF8.GetBytes(text);

        // The browser asks every time and gets an empty 304 unless the plugin or its settings changed.
        Response.Headers[HeaderNames.CacheControl] = "no-cache";
        var tag = new EntityTagHeaderValue($"\"{Convert.ToHexString(SHA256.HashData(bytes))}\"");
        return File(bytes, contentType, lastModified: null, entityTag: tag);
    }
}
