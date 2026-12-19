// Serves the fake Jellyfin with the plugin in it. Run: node test/server.mjs   then open http://localhost:8097/
// Address options: ?layout=tv|mobile|desktop  ?Hero=false (any switch)  ?AccentColor=%23ff0000  ?offline  ?empty  ?slow
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const plugin = join(here, "../Jellyfin.Plugin.Rideau");
const read = (...path) => readFileSync(join(...path), "utf8");
const types = { ".js": "application/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8" };

// Both lists come from the C# sources, so the page gets what the plugin would send
const tags = [...read(plugin, "ScriptInjector.cs").matchAll(/Tag = "(<.*)";/g)].map((m) => m[1].replaceAll('\\"', '"').replace("../", "/"));
const parts = [...read(plugin, "Helpers/Bundle.cs").matchAll(/\("([\w.]+)", config\.(\w+)\)/g)].map((m) => [m[1], m[2]]);

const switches = [...read(plugin, "Helpers/Bundle.cs").matchAll(/(\w+) = config\.(\w+)/g)].map((m) => [m[1], m[2]]);

const isOn = (query, name) => query.get(name) !== "false";
const bundle = {
  css: (query) => `:root{--rideau-accent:${query.get("AccentColor") || "#d9b36c"}}\n` + read(plugin, "Web/base.css") + parts.filter(([, name]) => isOn(query, name)).map(([file]) => read(plugin, "Web", file)).join(""),
  js: (query) => `window.RideauConfig=${JSON.stringify(Object.fromEntries(switches.map(([key, name]) => [key, isOn(query, name)])))};\n` + read(plugin, "Web/rideau.js")
};

export function start(port) {
  return createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const path = normalize(decodeURIComponent(url.pathname)).replaceAll("\\", "/");
    try {
      let body;
      if (path === "/Videos/trailer/stream") return res.writeHead(200, { "Content-Type": "video/webm" }).end(readFileSync(join(here, "trailer.webm")));
      if (path.startsWith("/Rideau/rideau.")) body = bundle[extname(path).slice(1)](url.searchParams);
      else if (path === "/configPage.html") body = read(plugin, "Configuration/configPage.html");
      else body = read(here, path === "/" ? "index.html" : path);
      if (path === "/" && !url.searchParams.has("stock")) {
        const [css, js] = tags.map((tag) => tag.replace(/(rideau\.\w+)/, `$1${url.search.replace(/"/g, "")}`));
        body = body.replace("</head>", css + "</head>").replace("</body>", js + "</body>");
      }
      res.writeHead(200, { "Content-Type": types[extname(path)] || types[".html"], "Cache-Control": "no-store" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(port, "127.0.0.1");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) start(process.env.PORT || 8097);
