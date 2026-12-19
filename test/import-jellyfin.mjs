// Copies the parts of jellyfin-web the checks need into test/jellyfin: its real styles as plain CSS, and its real page templates.
// Run: node test/import-jellyfin.mjs <path to a jellyfin-web checkout, branch release-10.11.z>
// Browsers understand nested rules now, so only comments, imports and two mixins need work.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const src = join(process.argv[2], "src");
const FILES = [
  "styles/site", "styles/fonts", "styles/fonts.noto", "styles/flexstyles", "styles/scrollstyles", "styles/librarybrowser", "styles/videoosd",
  "components/cardbuilder/card", "components/indicators/indicators", "components/backdrop/backdrop", "components/images/style",
  "components/homesections/homesections", "components/viewManager/viewContainer", "elements/emby-button/emby-button",
  "elements/emby-scroller/emby-scroller", "elements/emby-scrollbuttons/emby-scrollbuttons", "elements/emby-tabs/emby-tabs",
  "elements/emby-input/emby-input", "elements/emby-select/emby-select", "elements/emby-checkbox/emby-checkbox",
  "elements/emby-slider/emby-slider", "controllers/session/login/login", "plugins/htmlVideoPlayer/style"
];

const BREAKPOINTS = [["43.75em", 25], ["50em", 20], ["75em", 100 / 6], ["87.5em", 100 / 7], ["100em", 12.5], ["120em", 100 / 9], ["131.25em", 10]];
const posterPadding = (side) => `padding-${side}: 37.5%; ` + BREAKPOINTS.map(([w, p]) => `@media all and (min-width: ${w}) { padding-${side}: ${p}%; }`).join(" ");

const read = (file) => readFileSync(join(src, file), "utf8").replace(/\r\n/g, "\n");

function convert(file) {
  return read(file + ".scss")
    .replace(/^\s*\/\/.*$/gm, "").replace(/([;{}])\s*\/\/.*$/gm, "$1")
    .replace(/@mixin font[\s\S]*?\n}\n/, "").replace(/@mixin fullpage[\s\S]*?\n}\n/, "").replace(/@mixin header-poster-padding(-rtl)?\(\)[\s\S]*?\n}\n/g, "")
    .replace(/^@use .*$/gm, "").replace(/^@import .*$/gm, "")
    .replace(/@include fullpage;/g, "margin: 0; padding: 0; height: 100%;")
    .replace(/@include font\((\d+), ([\d.]+em)\);/g, "font-weight: $1; font-size: $2;").replace(/@include font\(\$size: (.*?)\);/g, "font-size: $1;")
    .replace(/@include header-poster-padding-rtl;/g, posterPadding("right")).replace(/@include header-poster-padding;/g, posterPadding("left"))
    .replace(/@include conditional-max\(([\w-]+), ([\d.]+\w*%?), (env\([\w-]+\))\);/g, "$1: max($3, $2);")
    .replace(/url\(["']?(@jellyfin|\.)[^)]*\)/g, "none")
    .replace(/&--(pinned|unpinned) \{[^}]*\}/g, "");
}

const header = "/* Generated from jellyfin-web (GPL-2.0-or-later) by test/import-jellyfin.mjs. Do not edit. */\n";
const out = new URL("./jellyfin/", import.meta.url);
mkdirSync(out, { recursive: true });
const app = FILES.map((f) => `/* ${f} */\n${convert(f)}`).join("\n");
const left = app.match(/@(include|mixin|use|each|if)\b.*|\$[a-z-]+.*/g);
if (left) throw new Error("Not converted:\n" + left.join("\n"));
writeFileSync(new URL("app.css", out), header + app);
writeFileSync(new URL("theme.css", out), header + convert("themes/dark/theme"));

// Page templates, with the French texts put in
const texts = JSON.parse(read("strings/fr.json"));
const view = (file) => read(file).replace(/\$\{(\w+)\}/g, (_, key) => texts[key] ?? key);
const views = { home: view("controllers/home.html"), details: view("controllers/itemDetails/index.html"), login: view("controllers/session/login/index.html"), video: view("controllers/playback/video/index.html") };
writeFileSync(new URL("views.js", out), header + "window.JELLYFIN_VIEWS = " + JSON.stringify(views, null, 1) + ";\n");
