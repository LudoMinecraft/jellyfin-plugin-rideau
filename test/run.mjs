// Runs the checks and takes the screenshots in a headless Chrome. No packages needed, Node 22 or later.
// CHROME=<path to chrome> node test/run.mjs          all checks
// CHROME=<path to chrome> node test/run.mjs shots    also writes docs/*.jpg
// CHROME=<path to chrome> node test/run.mjs only TV  one group
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { start } from "./server.mjs";

const server = start(0);
await new Promise((done) => server.on("listening", done));
const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = spawn(process.env.CHROME || "chrome", ["--headless", "--remote-debugging-port=0", "--hide-scrollbars", "--force-color-profile=srgb", `--user-data-dir=${mkdtempSync(join(tmpdir(), "rideau-"))}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const browserUrl = await new Promise((done, fail) => {
  let log = "";
  chrome.stderr.on("data", (d) => { log += d; const m = /ws:\/\/\S+/.exec(log); if (m) done(m[0]); });
  chrome.on("error", fail);
});
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const SIZES = { desktop: [1440, 810, 1], tv: [1920, 1080, 1], mobile: [390, 844, 2], uhd: [3840, 2160, 1] };

/** Nothing leaves the computer: these two answer for SponsorBlock and for YouTube's player. */
const SEGMENTS = [{ actionType: "skip", segment: [0, 5] }, { actionType: "skip", segment: [20, 25] }, { actionType: "mute", segment: [30, 35] }, { actionType: "skip", segment: [50, 60] }];
const PLAYER = `<script>
  let time = 0, state = -1;
  const say = (m) => parent.postMessage(JSON.stringify(m), "*");
  addEventListener("message", ({ data }) => {
    const { event, func, args } = JSON.parse(data);
    if (event === "listening") {
      if (location.pathname.includes("refused")) return say({ event: "onError", info: 101 });
      state = 1;
      say({ event: "onReady", info: null });
    }
    if (!func) return;
    say({ event: "told", func, args });
    if (func === "seekTo") time = args[0];
    if (func === "playVideo") state = 1;
    if (func === "pauseVideo") state = 2;
  });
  setInterval(() => { if (state === 1) { time += 0.1; say({ event: "infoDelivery", info: { currentTime: time, duration: 60, playerState: 1 } }); } }, 100);
</script>`;
function outside({ requestId, request }, send) {
  const body = request.url.startsWith("https://www.youtube-nocookie.com/embed/") ? PLAYER : request.url.startsWith("https://sponsor.ajay.app/api/skipSegments?videoID=") ? JSON.stringify(SEGMENTS) : null;
  send(body ? "Fetch.fulfillRequest" : "Fetch.failRequest", body ? { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/html" }, { name: "Access-Control-Allow-Origin", value: "*" }], body: Buffer.from(body).toString("base64") } : { requestId, errorReason: "Failed" }).catch(() => {});
}

/** Opens a page and hands back a small remote control for it. */
async function open(query, size, { reducedMotion = false } = {}) {
  const [width, height, deviceScaleFactor] = SIZES[size];
  const target = await (await fetch(`http://${new URL(browserUrl).host}/json/new?about:blank`, { method: "PUT" })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done) => { socket.onopen = done; });
  let id = 0;
  const waiting = new Map(), errors = [];
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Fetch.requestPaused") outside(m.params, send);
    waiting.get(m.id)?.(m);
  };
  const send = (method, args = {}) => new Promise((done, fail) => { waiting.set(++id, (m) => m.error ? fail(new Error(m.error.message)) : done(m.result)); socket.send(JSON.stringify({ id, method, params: args })); });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: size === "mobile" });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reducedMotion ? "reduce" : "no-preference" }, { name: "hover", value: size === "mobile" ? "none" : "hover" }] });
  await send("Fetch.enable", { patterns: [{ urlPattern: "https://*" }] });
  await send("Page.navigate", { url: base + query });
  const run = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    errors, run, send,
    shot: async (file, quality = 86) => writeFileSync(new URL(file, new URL("../docs/", import.meta.url)), Buffer.from((await send("Page.captureScreenshot", { format: "jpeg", quality })).data, "base64")),
    // The page may be gone before it can answer
    close: () => { send("Page.close").catch(() => {}); return wait(50); }
  };
}

let failed = 0;
const report = (name, lines, errors) => {
  console.log(`\n${name}`);
  lines.push(...errors.map((e) => "FAIL  script error: " + e));
  if (!lines.length) lines.push("FAIL  no checks ran");
  lines.forEach((line) => { if (line.startsWith("FAIL")) failed++; console.log("  " + line); });
};

const only = process.argv[2] === "only" && process.argv[3];
try {
  for (const [name, query, size, options] of [
    ["Desktop", "?check=all&layout=desktop", "desktop"],
    ["TV", "?check=all&layout=tv", "tv"],
    ["Mobile", "?check=all&layout=mobile", "mobile"],
    ["Trailer", "?check=trailer", "desktop"],
    ["Trailer file on the server", "?check=file&file=trailer", "desktop"],
    ["Trailer file that does not play", "?check=brokenfile&file=broken", "desktop"],
    ["Trailer switched off", "?check=notrailer&Trailers=false", "desktop"],
    ["Trailer without 4K and SponsorBlock", "?check=plaintrailer&Trailers4K=false&SponsorBlock=false", "desktop"],
    ["4K", "?check=picture", "uhd"],
    ["Reduced motion", "?check=still", "desktop", { reducedMotion: true }],
    ["Everything off", "?check=off&Hero=false&Palette=false&Cards=false&Header=false&Details=false&Login=false&Skeletons=false&Transitions=false", "desktop"],
    ["Server unreachable", "?check=nohero&offline", "desktop"],
    ["Empty library", "?check=nohero&empty", "desktop"],
    ["Slow server", "?check=slow&slow", "desktop"],
    ["Jellyfin does not take the click", "?check=fallback&noshortcuts", "desktop"]
  ]) {
    if (only && only !== name) continue;
    const page = await open(query, size, options);
    let lines;
    for (let i = 0; i < 400 && !lines; i++) { await wait(250); lines = await page.run("window.checkLines"); }
    report(name, lines || [], page.errors);
    await page.close();
  }

  const config = await open("config.html", "desktop");
  await wait(500);
  report("Settings page", await config.run("checkConfig()"), config.errors);
  if (process.argv[2] === "shots") await config.shot("settings.jpg");
  await config.close();

  if (process.argv[2] === "shots") {
    const details = "&layout=LAYOUT#/details?id=film0";
    for (const [file, query, size, script] of [
      ["home.jpg", "?", "desktop"],
      ["home-rows.jpg", "?", "desktop", "scrollTo(0, 560)"],
      ["home-stock.jpg", "?stock", "desktop"],
      ["details.jpg", "?" + details.replace("LAYOUT", "desktop"), "desktop"],
      ["details-stock.jpg", "?stock" + details.replace("LAYOUT", "desktop"), "desktop"],
      ["login.jpg", "?#/login", "desktop"],
      ["login-form.jpg", "?manual&splash#/login", "desktop"],
      ["loading.jpg", "?slow", "desktop"],
      ["curtain.jpg", "?", "desktop", "document.querySelectorAll('.rideau-curtain').forEach((c) => { c.style.transition = 'none'; c.style.transform = 'scaleX(.45)'; })"],
      ["tv.jpg", "?layout=tv", "tv", "document.querySelector('.rideau-hero-play').focus()"],
      ["tv-rows.jpg", "?layout=tv", "tv", "document.querySelectorAll('.section1 .card')[2].focus(); scrollTo(0, 900)"],
      ["tv-details.jpg", "?" + details.replace("LAYOUT", "tv"), "tv", "document.querySelector('.btnPlay').focus()"],
      ["mobile.jpg", "?layout=mobile", "mobile"],
      ["mobile-details.jpg", "?" + details.replace("LAYOUT", "mobile"), "mobile"],
      ["mobile-login.jpg", "?layout=mobile#/login", "mobile"],
      ["home-4k.jpg", "?", "uhd"]
    ]) {
      const page = await open(query, size);
      await wait(file === "curtain.jpg" ? 520 : file === "loading.jpg" ? 1300 : 2600);
      if (script) { await page.run(script); await wait(file === "curtain.jpg" ? 30 : 700); }
      await page.shot(file, size === "uhd" ? 70 : 86);
      await page.close();
    }
  }
} finally {
  chrome.kill();
  server.close();
}
console.log(failed ? `\n${failed} failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
