using System;
using System.IO;
using System.Linq;
using System.Runtime.Loader;
using Jellyfin.Plugin.Rideau.Helpers;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;
using Newtonsoft.Json.Linq;

namespace Jellyfin.Plugin.Rideau;

/// <summary>
/// Adds the plugin's stylesheet and script to Jellyfin's index.html. Where that file cannot be written (Docker, some
/// Linux packages), the File Transformation plugin adds them on the fly instead.
/// </summary>
public class ScriptInjector
{
    private const string CssTag = "<link rel=\"stylesheet\" href=\"../Rideau/rideau.css\" />";
    private const string ScriptTag = "<script src=\"../Rideau/rideau.js\" defer></script>";

    // Any fixed GUID does: it names our transformation inside the File Transformation plugin.
    private const string TransformationId = "54883128-9328-4505-a830-cfede21ee1b4";

    private readonly IApplicationPaths _paths;
    private readonly ILogger<ScriptInjector> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="ScriptInjector"/> class.
    /// </summary>
    /// <param name="paths">Instance of <see cref="IApplicationPaths"/>.</param>
    /// <param name="logger">The logger.</param>
    public ScriptInjector(IApplicationPaths paths, ILogger<ScriptInjector> logger)
    {
        _paths = paths;
        _logger = logger;
    }

    /// <summary>
    /// Adds both tags to a page, once.
    /// </summary>
    /// <param name="html">The page.</param>
    /// <returns>The page with the tags.</returns>
    public static string AddTags(string html)
        => InsertBefore(InsertBefore(html, "</head>", CssTag), "</body>", ScriptTag);

    /// <summary>
    /// Adds the tags to index.html, or asks the File Transformation plugin to do so.
    /// </summary>
    public void Inject()
    {
        try
        {
            var index = FindIndex();
            if (index is not null)
            {
                var html = File.ReadAllText(index);
                var changed = AddTags(html);
                if (!string.Equals(changed, html, StringComparison.Ordinal))
                {
                    File.WriteAllText(index, changed);
                    _logger.LogInformation("[Rideau] Added to {Path}", index);
                }

                return;
            }

            _logger.LogWarning("[Rideau] index.html not found, trying the File Transformation plugin");
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or IOException)
        {
            _logger.LogWarning("[Rideau] index.html cannot be written ({Reason}), trying the File Transformation plugin", ex.Message);
        }

        RegisterTransformation();
    }

    /// <summary>
    /// Takes the tags out again.
    /// </summary>
    public void Remove()
    {
        try
        {
            CallFileTransformation("RemoveTransformation", Guid.Parse(TransformationId));

            var index = FindIndex();
            if (index is null)
            {
                return;
            }

            var html = File.ReadAllText(index);
            var changed = html;
            foreach (var tag in new[] { CssTag, ScriptTag })
            {
                changed = changed.Replace(tag + "\n", string.Empty, StringComparison.Ordinal).Replace(tag, string.Empty, StringComparison.Ordinal);
            }

            if (!string.Equals(changed, html, StringComparison.Ordinal))
            {
                File.WriteAllText(index, changed);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "[Rideau] Could not clean up index.html");
        }
    }

    private static string InsertBefore(string html, string marker, string tag)
    {
        var at = html.LastIndexOf(marker, StringComparison.OrdinalIgnoreCase);
        return at < 0 || html.Contains(tag, StringComparison.Ordinal) ? html : html.Insert(at, tag + "\n");
    }

    private string? FindIndex()
        => new[]
            {
                // WebPath belongs to the server's own path class, not to this interface
                _paths.GetType().GetProperty("WebPath")?.GetValue(_paths) as string,
                Path.Combine(AppContext.BaseDirectory, "jellyfin-web"),
                Path.Combine(AppContext.BaseDirectory, "web")
            }
            .Where(folder => !string.IsNullOrWhiteSpace(folder))
            .Select(folder => Path.Combine(folder!, "index.html"))
            .FirstOrDefault(File.Exists);

    private void RegisterTransformation()
    {
        try
        {
            var done = CallFileTransformation("RegisterTransformation", new JObject
            {
                ["id"] = TransformationId,
                ["fileNamePattern"] = "index.html",
                ["callbackAssembly"] = GetType().Assembly.FullName,
                ["callbackClass"] = typeof(TransformationPatches).FullName,
                ["callbackMethod"] = nameof(TransformationPatches.IndexHtml)
            });
            if (done)
            {
                _logger.LogInformation("[Rideau] Added through the File Transformation plugin");
            }
            else
            {
                _logger.LogError("[Rideau] Not active: make index.html writable or install the File Transformation plugin");
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[Rideau] The File Transformation plugin refused the change");
        }
    }

    private static bool CallFileTransformation(string method, object argument)
    {
        var call = AssemblyLoadContext.All
            .SelectMany(context => context.Assemblies)
            .FirstOrDefault(assembly => assembly.FullName?.Contains(".FileTransformation", StringComparison.Ordinal) ?? false)
            ?.GetType("Jellyfin.Plugin.FileTransformation.PluginInterface")
            ?.GetMethod(method);
        call?.Invoke(null, new[] { argument });
        return call is not null;
    }
}
