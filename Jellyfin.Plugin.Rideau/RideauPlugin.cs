using System;
using System.Collections.Generic;
using Jellyfin.Plugin.Rideau.Configuration;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Rideau;

/// <summary>
/// The Rideau plugin.
/// </summary>
public class RideauPlugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    private readonly ScriptInjector _injector;

    /// <summary>
    /// Initializes a new instance of the <see cref="RideauPlugin"/> class.
    /// </summary>
    /// <param name="applicationPaths">Instance of <see cref="IApplicationPaths"/>.</param>
    /// <param name="xmlSerializer">Instance of <see cref="IXmlSerializer"/>.</param>
    /// <param name="loggerFactory">Instance of <see cref="ILoggerFactory"/>.</param>
    public RideauPlugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer, ILoggerFactory loggerFactory)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
        _injector = new ScriptInjector(applicationPaths, loggerFactory.CreateLogger<ScriptInjector>());
        _injector.Inject();
    }

    /// <summary>Gets the running plugin.</summary>
    public static RideauPlugin? Instance { get; private set; }

    /// <inheritdoc />
    public override string Name => "Rideau";

    /// <inheritdoc />
    public override Guid Id => Guid.Parse("f0180e11-1c5f-4454-8ef6-afbe710689ee");

    /// <inheritdoc />
    public override string Description => "A cinema look for the Jellyfin web interface.";

    /// <inheritdoc />
    public override void OnUninstalling()
    {
        _injector.Remove();
        base.OnUninstalling();
    }

    /// <inheritdoc />
    public IEnumerable<PluginPageInfo> GetPages()
    {
        yield return new PluginPageInfo
        {
            Name = Name,
            EnableInMainMenu = true,
            MenuIcon = "theaters",
            EmbeddedResourcePath = "Jellyfin.Plugin.Rideau.Configuration.configPage.html"
        };
    }
}
