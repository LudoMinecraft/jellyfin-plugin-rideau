# Rideau

A dark, elegant cinema look for the whole [Jellyfin](https://jellyfin.org) web interface. *Rideau* is French for the curtain of a theatre.

![The home page](docs/home.jpg)

![A trailer playing on the home page](docs/trailer.jpg)

Every improvement has its own switch, and what is switched off is never sent to the browser.

| Improvement | What it does |
| :--- | :--- |
| **Now showing** | The home page opens on a film or series you have not seen, with four more to choose from. A velvet curtain opens once, on the first visit. |
| **Trailers** | The title on show plays its trailer by itself, muted at first, then the next title follows. A trailer file on your server comes first, YouTube otherwise. Buttons turn on the sound and pause. |
| **Trailers in 4K** | Asks YouTube for 4K where it exists. Phones get up to 1080p. |
| **SponsorBlock** | Skips the sponsors, intros and endings the [SponsorBlock](https://sponsor.ajay.app) community has marked. |
| **Colours** | Velvet black, ivory and brass instead of grey and blue, player included. The accent colour is yours to choose. |
| **Cards** | Round corners, a quiet zoom, captions lined up with the picture, and a position you can see with keyboard or remote. |
| **Transparent header** | The header lets the picture show at the top of a page and fills in when you scroll. |
| **Detail pages** | The film's picture fills the page, with a larger title and a Play button that says so. |
| **Sign-in page** | A centred panel in front of a curtain, or of your server's splash screen. |
| **Loading placeholders** | Empty cards hold the space while the home page loads. |
| **Fade between pages** | Pages fade in. |

| Before | After |
| :---: | :---: |
| ![Home page without Rideau](docs/home-stock.jpg) | ![Rows with Rideau](docs/home-rows.jpg) |
| ![Detail page without Rideau](docs/details-stock.jpg) | ![Detail page with Rideau](docs/details.jpg) |

| The curtain | Sign-in |
| :---: | :---: |
| ![The curtain opening on the home page](docs/curtain.jpg) | ![Sign-in page](docs/login.jpg) |

| TV layout | Phone |
| :---: | :---: |
| ![TV layout with a focused card](docs/tv-rows.jpg) | <img src="docs/mobile.jpg" alt="Phone layout" width="260"> |

These pictures come from the test page described below, with invented films and drawn artwork, before the trailer starts. The trailer shown is *Big Buck Bunny*, © Blender Foundation, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

## Performance

- While a film plays, none of the plugin's JavaScript runs. Only colours remain.
- Animations use `transform` and `opacity`, and stop when the system asks for reduced motion. The trailer then waits for its play button.
- The trailer pauses when you scroll past it or switch tabs, and is removed when you leave the home page.
- One question to the server for the home page, and only the picture on show is loaded, sized for the screen up to 4K.

## Installation

For Jellyfin 10.11.

1. Open **Dashboard** > **Plugins** > **Repositories** and add:
   ```text
   https://raw.githubusercontent.com/LudoMinecraft/jellyfin-plugin-rideau/main/manifest.json
   ```
2. Install **Rideau** from the **Catalog**.
3. Restart Jellyfin, then refresh the browser with `Ctrl+F5`.

If Jellyfin cannot write to its web folder (Docker, some Linux packages), also install the [File Transformation](https://github.com/IAmParadox27/jellyfin-plugin-file-transformation) plugin.

The switches are in **Dashboard** > **Plugins** > **Rideau**. Reload the page after saving.

## Limits

- YouTube decides on the final quality, from the connection and the video. Only a trailer file on your server is sure to be 4K.
- YouTube shows its title and a pause sign for about five seconds after each start. The film's picture covers them until they are gone.
- Browsers only allow sound after a click or a key press, so the first trailer starts muted.
- With trailers on, the browser of each user contacts YouTube, and with SponsorBlock on, sponsor.ajay.app, which receives the id of the video. Both have a switch.
- It changes the web interface: browsers and the apps that show it. Apps with an interface of their own (Android TV, Roku, Swiftfin, Kodi) stay as they are.
- The colours are made for Jellyfin's dark theme.
- On the TV layout, Jellyfin shows the film's picture on detail pages only if **Backdrops** is on in the user's display settings. It is off by default.
- Loading placeholders need a browser that knows `:has()` (2023 or later). Older ones simply do without.

## Development

```powershell
dotnet build Jellyfin.Plugin.Rideau/Jellyfin.Plugin.Rideau.csproj --configuration Release --output bin/Publish
```

No Jellyfin server is needed to work on the design. With Node 22 or later, `node test/server.mjs` serves a page at `http://localhost:8097/` made of Jellyfin's real styles and page templates around invented films. Add `?layout=tv`, `?layout=mobile`, `?stock`, or any setting such as `?Hero=false`.

`node test/run.mjs` runs every check in a headless browser, and `node test/run.mjs shots` also redraws the pictures in `docs`. Set `CHROME` to the path of Chrome or Chromium if it is not found.

A push to `main` publishes a release when `manifest.json` names a version that has none yet. Push to `dev` to only build.

## Licence

[GPL-3.0](LICENSE). `test/jellyfin` holds files taken from [jellyfin-web](https://github.com/jellyfin/jellyfin-web), GPL-2.0-or-later. SponsorBlock data is used under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), from <https://sponsor.ajay.app>.
