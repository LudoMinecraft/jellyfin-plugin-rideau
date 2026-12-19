// A stand-in for the parts of jellyfin-web the plugin meets. Markup and behaviour follow the files named in the comments,
// branch release-10.11.z. Library, pictures and titles are invented.
const params = new URLSearchParams(location.search);
const layout = params.get("layout") || "desktop";
document.documentElement.classList.add("layout-" + layout);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const $ = (selector, from = document) => from.querySelector(selector);

// MARK: Icons
const ICONS = {
  play_arrow: "M8 5v14l11-7z", check: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z", search: "M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zM9.5 14a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z",
  favorite: "M12 21.3 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1A6 6 0 0 1 16.500 3C19.600 3 22 5.400 22 8.500c0 3.800-3.400 6.900-8.600 11.500z",
  more_vert: "M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", menu: "M3 18h18v-2H3zm0-5h18v-2H3zm0-7v2h18V6z",
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z", arrow_back: "M20 11H7.800l5.600-5.600L12 4l-8 8 8 8 1.400-1.400L7.800 13H20z", chevron_right: "M10 6 8.600 7.400 13.200 12l-4.600 4.600L10 18l6-6z", chevron_left: "M15.400 7.400 14 6l-6 6 6 6 1.400-1.400L10.800 12z",
  volume_up: "M3 9v6h4l5 5V4L7 9zm13.500 3A4.500 4.500 0 0 0 14 8v8a4.500 4.500 0 0 0 2.500-4zM14 3.200v2.100a7 7 0 0 1 0 13.400v2.100a9 9 0 0 0 0-17.600z", volume_off: "M3 9v6h4l5 5V4L7 9zm18 .400L19.600 8 17.500 10.100 15.400 8 14 9.400l2.100 2.100L14 13.600 15.400 15l2.100-2.100L19.600 15l1.400-1.400-2.100-2.100z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-2.700 0-8 1.300-8 4v2h16v-2c0-2.700-5.300-4-8-4z", theaters: "M18 3v2h-2V3H8v2H6V3H4v18h2v-2h2v2h8v-2h2v2h2V3zM8 17H6v-2h2zm0-4H6v-2h2zm0-4H6V7h2zm10 8h-2v-2h2zm0-4h-2v-2h2zm0-4h-2V7h2z",
  replay: "M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z", pause: "M6 19h4V5H6zm8-14v14h4V5z", fullscreen: "M7 14H5v5h5v-2H7zm-2-4h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z"
};
document.head.insertAdjacentHTML("beforeend", "<style>" + Object.entries(ICONS).map(([name, d]) => `.material-icons.${name}{--icon:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}"/></svg>`)}")}`).join("") + "</style>");

// MARK: Library
const OVERVIEW = [
  "Une cartographe revient dans la vallée où son frère a disparu. Les sentiers ne mènent plus aux mêmes endroits, et le village jure que rien n’a changé.",
  "Dans une ville où l’électricité est coupée chaque nuit, une réparatrice de néons découvre qu’une seule enseigne ne s’éteint jamais.",
  "Le dernier gardien d’un phare automatisé reçoit un appel de détresse daté d’il y a quarante ans. <br><br><b>Il répond.</b>",
  "Deux chauffeurs rivaux doivent traverser le désert avec un seul camion, une seule gourde et aucune raison de se faire confiance."
];
const NAMES = ["La Vallée sans carte", "Néon Minuit", "Le Phare des absents", "Sel et Poussière", "Marée basse", "Les Hautes Brumes", "Quartier des lampes", "Deux lunes", "Route 44", "Un hiver au port", "La Dernière Crête", "Vitrine", "Au large", "Dunes noires", "Cime", "Toits de pluie"];
const KINDS = ["peaks", "city", "sea", "dunes"];
const ITEMS = NAMES.map((Name, i) => ({
  Id: "film" + i, ServerId: "server", Name, Type: i % 4 === 3 ? "Series" : "Movie", MediaType: i % 4 === 3 ? undefined : "Video", IsFolder: i % 4 === 3,
  ProductionYear: 2026 - i, CommunityRating: 8.4 - i * 0.17, RunTimeTicks: (94 + i * 7) * 6e8, OfficialRating: "12", Genres: [["Mystère", "Drame"], ["Policier"], ["Fantastique", "Drame"], ["Aventure"]][i % 4],
  Overview: OVERVIEW[i % 4], ImageTags: { Primary: "p", ...(i === 2 && { Logo: "l" }) }, BackdropImageTags: ["b"],
  // Big Buck Bunny (Blender Foundation, CC BY), which exists in 4K. run.mjs answers for YouTube during the checks.
  RemoteTrailers: i % 5 === 3 ? [] : [...(i === 1 ? [{ Url: "https://youtu.be/refused0000" }] : []), { Url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" }],
  LocalTrailerCount: params.has("file") && i === 0 ? 1 : 0,

  UserData: { Played: i > 11, PlaybackPositionTicks: [1, 5, 8, 10].includes(i) ? 4e10 : 0 }
}));

// Landscapes drawn from the item's number, so the test needs no film artwork
function picture(id, w, h) {
  const n = parseInt(id.replace(/\D/g, ""), 10) || 0;
  let seed = n * 7919 + 13;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) rnd();
  const sky = [["#1d2b3f", "#d98f6b", "#0f1a28"], ["#150f2b", "#b23a6c", "#0b0a1a"], ["#0f2d3a", "#e3c08d", "#071b24"], ["#3b1f2c", "#e8a15a", "#25121a"], ["#1b3a44", "#b9c9b8", "#0c2026"], ["#221a3a", "#8d7bc4", "#120d22"], ["#33211b", "#f0b676", "#1d110e"]][n % 7];
  const kind = KINDS[n % 4], horizon = h * (kind === "sea" ? 0.62 : 0.6), sun = [w * (0.56 + rnd() * 0.28), horizon - h * (0.12 + rnd() * 0.14)];
  let shapes = "";
  if (kind === "city") {
    for (let k = 0; k < 3; k++) {
      for (let x = -w * 0.02; x < w;) {
        const bw = w * (0.035 + rnd() * 0.05), top = h * (0.28 + k * 0.17 + rnd() * 0.2);
        shapes += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" fill="${sky[2]}" opacity="${0.45 + k * 0.27}"/>`;
        for (let y = top + h * 0.02; y < h * 0.95 && k; y += h * 0.028) for (let c = x + bw * 0.15; c < x + bw * 0.85; c += bw * 0.24) if (rnd() > 0.72) shapes += `<rect x="${c}" y="${y}" width="${bw * 0.12}" height="${h * 0.012}" fill="${rnd() > 0.3 ? "#ffd79a" : sky[1]}" opacity=".85"/>`;
        x += bw * 1.06;
      }
    }
  } else if (kind === "sea") {
    shapes += `<rect y="${horizon}" width="${w}" height="${h}" fill="${sky[2]}"/><rect y="${horizon}" width="${w}" height="${h * 0.4}" fill="url(#m)"/>`;
    for (let i = 0; i < 46; i++) { const t = rnd(), rw = w * (0.015 + t * 0.1); shapes += `<rect x="${sun[0] - rw / 2 + (rnd() - 0.5) * w * 0.14 * t}" y="${horizon + t * h * 0.36}" width="${rw}" height="${h * 0.004}" fill="#fff" opacity="${0.5 - t * 0.35}"/>`; }
    shapes += `<path d="M0 ${h}L0 ${h * 0.7}L${w * 0.12} ${h * 0.66}L${w * 0.22} ${h * 0.75}L${w * 0.34} ${h}Z" fill="#05090c"/><path d="M${w * 0.1} ${h * 0.67}L${w * 0.107} ${h * 0.42}h${w * 0.016}L${w * 0.13} ${h * 0.67}Z" fill="#0a1216"/><circle cx="${w * 0.115}" cy="${h * 0.41}" r="${h * 0.012}" fill="#ffe9b8"/>`;
  } else {
    for (let k = 0; k < 5; k++) {
      const base = h * (0.5 + k * 0.11), jag = kind === "peaks" ? 0.13 - k * 0.012 : 0.05, a = rnd() * 9, b = rnd() * 9;
      let d = `M0 ${h}`;
      for (let x = 0; x <= w; x += w / 90) d += `L${x} ${base - (Math.sin(x / w * (4 + k) + a) + Math.sin(x / w * (9 + k * 3) + b) * 0.45) * h * jag - (kind === "peaks" ? rnd() * h * 0.018 : 0)}`;
      shapes += `<path d="${d}L${w} ${h}Z" fill="${sky[2]}" opacity="${0.35 + k * 0.16}"/><rect y="${base}" width="${w}" height="${h * 0.16}" fill="url(#m)" opacity="${0.5 - k * 0.1}"/>`;
    }
  }
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".62" stop-color="${sky[1]}"/></linearGradient><linearGradient id="m" x2="0" y2="1"><stop stop-color="${sky[1]}" stop-opacity=".55"/><stop offset="1" stop-color="${sky[1]}" stop-opacity="0"/></linearGradient><radialGradient id="g"><stop stop-color="#fff6e0"/><stop offset=".1" stop-color="#fff6e0" stop-opacity=".85"/><stop offset=".14" stop-color="#fff1d0" stop-opacity=".32"/><stop offset="1" stop-color="#fff1d0" stop-opacity="0"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/><circle cx="${sun[0]}" cy="${sun[1]}" r="${h * 0.42}" fill="url(#g)"/>${shapes}</svg>`);
}
const logo = (name) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 190" width="760" height="190"><g font-family="Georgia,serif" fill="#f6e7c8"><text y="66" font-size="62" font-style="italic">Le Phare</text><text y="168" font-size="106" textLength="750">des absents</text></g></svg>`);

// MARK: ApiClient
const calls = [];
window.ApiClient = {
  getCurrentUserId: () => "user",
  getScaledImageUrl: (id, o) => { calls.push({ image: o.type, id, ...o }); return o.type === "Logo" ? logo() : o.type === "Backdrop" ? picture(id, 1920, 1080) : picture(id, 400, 600); },
  async getItems(user, q) {
    calls.push({ items: true, ...q });
    await wait(params.has("slow") ? 4000 : 60);
    if (params.has("offline")) throw new Error("offline");
    if (params.has("empty")) return { Items: [] };
    let items = ITEMS.filter((i) => q.IncludeItemTypes.split(",").includes(i.Type));
    if (q.Ids) items = items.filter((i) => q.Ids.split(",").includes(i.Id));
    if (q.IsPlayed === false) items = items.filter((i) => !i.UserData.Played);
    return { Items: JSON.parse(JSON.stringify(items.slice(0, q.Limit))) };
  },
  accessToken: () => "token",
  getUrl: (path, q) => "/" + path + "?" + new URLSearchParams(q),
  getLocalTrailers: async () => [{ Id: params.get("file") }],
  getPluginConfiguration: async () => ({ Hero: true, Palette: true, Cards: true, Header: false, Details: true, Login: true, Skeletons: true, Transitions: true, AccentColor: "#d9b36c", ...window.savedConfig }),
  updatePluginConfiguration: async (id, config) => { window.savedConfig = config; window.savedId = id; }
};

// MARK: Cards (components/cardbuilder/cardBuilder.js, buildCard)
const icon = (name, extra = "") => `<span class="material-icons ${extra} ${name}" aria-hidden="true"></span>`;
function card(item, shape, { person, progress } = {}) {
  const wide = shape === "overflowBackdrop", tv = layout === "tv", tag = tv ? "button" : "div";
  const art = picture(item.Id, ...(wide ? [640, 360] : [400, 600]));
  const done = item.UserData?.Played, ticks = item.UserData?.PlaybackPositionTicks;
  const open = tv ? `<div class="cardImageContainer coveredImage cardContent lazy" style="background-image:url('${art}')">` : `<a href="#/details?id=${item.Id}&serverId=server" data-action="link" class="cardImageContainer coveredImage cardContent itemAction lazy" aria-label="${item.Name}" role="img" style="background-image:url('${art}')">`;
  const bar = progress && ticks ? `<div class="innerCardFooter fullInnerCardFooter innerCardFooterClear"><div class="itemProgressBar"><div class="itemProgressBarForeground" style="width:${20 + item.Id.length * 7}%"></div></div></div>` : "";
  const hover = layout === "desktop" ? `<div class="cardOverlayContainer itemAction" data-action="link"><button class="cardOverlayButton cardOverlayButton-hover itemAction paper-icon-button-light cardOverlayFab-primary" data-action="resume" title="Lire">${icon("play_arrow", "cardOverlayButtonIcon cardOverlayButtonIcon-hover")}</button><div class="cardOverlayButton-br flex">${["check", "favorite", "more_vert"].map((n) => `<button class="cardOverlayButton cardOverlayButton-hover itemAction paper-icon-button-light" data-action="none">${icon(n, "cardOverlayButtonIcon cardOverlayButtonIcon-hover")}</button>`).join("")}</div></div>` : "";
  const lines = person ? [item.Name, item.Role] : [item.Name, item.ProductionYear];
  return `<${tag} class="card ${shape}Card ${tv ? "show-focus" : "card-hoverable"} card-withuserdata" data-id="${item.Id}" data-serverid="server" data-type="${item.Type}"><div class="cardBox cardBox-bottompadded"><div class="cardScalable"><div class="cardPadder cardPadder-${shape}"></div>${open}${done ? `<div class="cardIndicators"><div class="playedIndicator indicator">${icon("check", "indicatorIcon")}</div></div>` : ""}${bar}${tv ? "</div>" : "</a>"}${hover}</div>${lines.map((l, i) => `<div class="cardText cardTextCentered ${i ? "cardText-secondary" : "cardText-first"}"><bdi>${l}</bdi></div>`).join("")}</div></${tag}>`;
}
const row = (title, cards, latest) => `${latest ? `<div class="sectionTitleContainer sectionTitleContainer-cards padded-left"><h2 class="sectionTitle sectionTitle-cards">${title}</h2></div>` : `<h2 class="sectionTitle sectionTitle-cards padded-left">${title}</h2>`}<div is="emby-scroller" class="emby-scroller padded-top-focusscale padded-bottom-focusscale" data-centerfocus="true" style="overflow:hidden"><div is="emby-itemscontainer" class="itemsContainer scrollSlider focuscontainer-x" style="white-space:nowrap">${cards}</div></div>`;

// MARK: Frame (components/Backdrop.tsx, AppHeader.tsx, AppBody.tsx, scripts/libraryMenu.js)
$("#reactRoot").innerHTML = `<div class="backdropContainer"></div><div class="backgroundContainer"></div><div><div class="mainDrawer hide"></div><div class="skinHeader focuscontainer-x skinHeader-withBackground skinHeader-blurred">
  <div class="flex align-items-center flex-grow headerTop"><div class="headerLeft"><button class="paper-icon-button-light headerButton headerButtonLeft headerBackButton hide">${icon("arrow_back")}</button><button class="paper-icon-button-light headerButton mainDrawerButton barsMenuButton headerButtonLeft">${icon("menu")}</button><h3 class="pageTitle" aria-hidden="true"></h3></div>
  <div class="headerRight"><button class="paper-icon-button-light headerButton headerButtonRight headerSearchButton">${icon("search")}</button><button class="paper-icon-button-light headerButton headerButtonRight headerUserButton">${icon("person")}</button></div></div>
  <div class="headerTabs sectionTabs hide"><div is="emby-tabs" class="tabs-viewmenubar"><div class="emby-tabs-slider" style="white-space:nowrap"><button class="emby-button emby-tab-button emby-tab-button-active" data-index="0"><div class="emby-button-foreground">Accueil</div></button><button class="emby-button emby-tab-button" data-index="1"><div class="emby-button-foreground">Favoris</div></button></div></div></div></div></div>
  <div class="mainAnimatedPages skinBody"></div><div class="skinBody"></div>`;
// The theme comes after the app's styles and after the plugin, inside the page (components/ThemeCss.tsx)
$("#reactRoot").insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="jellyfin/theme.css">');
const header = $(".skinHeader");

// components/backdrop/backdrop.js
function setBackdrop(url) {
  $(".backdropContainer").innerHTML = url ? `<div class="backdropImage displayingBackdropImage backdropImageFadeIn" style="background-image:url('${url}')"></div>` : "";
  $(".backgroundContainer").classList.toggle("withBackdrop", !!url);
}

// What Jellyfin's emby-itemscontainer does with a click (components/shortcuts.js). Attached late, as by its custom element polyfill.
const played = [];
new MutationObserver((changes) => changes.forEach((c) => c.addedNodes.forEach((node) => {
  if (node.nodeType !== 1) return;
  [node, ...node.querySelectorAll("*")].filter((el) => el.getAttribute("is") === "emby-itemscontainer" && !el.ready).forEach((el) => {
    el.ready = true;
    el.classList.add("itemsContainer");
    if (params.has("noshortcuts")) return;
    el.addEventListener("click", (e) => {
      const target = e.target.closest(".itemAction"), action = target?.dataset.action, item = target?.closest("[data-id]");
      if (!item || (action !== "play" && action !== "resume")) return;
      e.preventDefault();
      e.stopPropagation();
      // playbackManager.canPlay: a film without its media type cannot be played
      const { id, serverid, type, mediatype, positionticks } = item.dataset;
      if (serverid !== "server" || (type !== "Series" && mediatype !== "Video")) return;
      played.push({ id, ticks: +positionticks });
      location.hash = "#/video";
    });
  });
}))).observe(document.body, { childList: true, subtree: true });

// MARK: Pages (components/viewContainer.js, viewManager/viewManager.js)
const pages = {};
let current = null;
function newPage(name) {
  const holder = document.createElement("div");
  holder.innerHTML = window.JELLYFIN_VIEWS[name].replace(/^\/\*.*?\*\//, "");
  const view = $('[data-role="page"]', holder);
  view.classList.add("mainAnimatedPage");
  view.querySelectorAll('[is="emby-button"],[is="emby-linkbutton"],[is="emby-playstatebutton"],[is="emby-ratingbutton"]').forEach((b) => b.classList.add("emby-button", ...(layout === "tv" ? ["show-focus"] : [])));
  view.querySelectorAll('[is="paper-icon-button-light"]').forEach((b) => b.classList.add("paper-icon-button-light"));
  view.querySelectorAll('[is="emby-scroller"]').forEach((s) => { s.classList.add("emby-scroller"); s.style.overflow = "hidden"; });
  view.querySelectorAll('[is="emby-input"]').forEach((i) => { i.classList.add("emby-input"); i.insertAdjacentHTML("beforebegin", `<label class="inputLabel">${i.getAttribute("label")}</label>`); });
  view.querySelectorAll('[is="emby-checkbox"]').forEach((c) => { c.classList.add("emby-checkbox"); c.parentNode.classList.add("emby-checkbox-label"); c.nextElementSibling.classList.add("checkboxLabel"); c.nextElementSibling.insertAdjacentHTML("afterend", `<span class="checkboxOutline">${icon("check", "checkboxIcon checkboxIcon-checked")}</span>`); });
  $(".mainAnimatedPages").append(view);
  return view;
}

async function loadHome(view) {
  const sections = $("#homeTab .sections", view);
  $("#homeTab", view).classList.add("is-active");
  await wait(params.has("slow") ? 2500 : 120);
  sections.innerHTML = '<div class="verticalSection section0 hide"></div><div class="verticalSection section1 hide"></div><div class="verticalSection section2 hide"></div>';
  sections.classList.add("homeSectionsContainer");
  await wait(params.has("slow") ? 2500 : 60);
  if (params.has("empty")) return;
  const rows = [row("Reprendre", ITEMS.filter((i) => i.UserData.PlaybackPositionTicks).concat(ITEMS.slice(2, 5)).map((i) => card(i, "overflowBackdrop", { progress: true })).join("")), row("Films récemment ajoutés", ITEMS.slice(6).concat(ITEMS.slice(0, 5)).map((i) => card(i, "overflowPortrait")).join(""), true), row("Séries récemment ajoutées", ITEMS.filter((i) => i.Type === "Series").concat(ITEMS).map((i) => card(i, "overflowPortrait")).join(""), true)];
  rows.forEach((html, i) => { const s = $(".section" + i, sections); s.innerHTML = html; s.classList.remove("hide"); });
}

// controllers/itemDetails/index.js
function loadDetails(view, id) {
  const item = ITEMS.find((i) => i.Id === id) || ITEMS[0], art = picture(item.Id, 1920, 1080);
  const isBanner = layout !== "tv";
  view.classList.toggle("noBackdropTransparency", layout === "desktop");
  if (layout === "mobile") $("#itemBackdrop", view).style.backgroundImage = `url('${art}')`;
  setBackdrop(layout === "mobile" || (!isBanner && params.has("nobackdrop")) ? null : art);
  view.querySelectorAll(".detailImageContainer").forEach((c) => { c.innerHTML = `<div class="card portraitCard"><div class="cardBox"><div class="cardScalable"><div class="cardPadder cardPadder-portrait"></div><div class="cardImageContainer coveredImage cardContent itemDetailImage" style="background-image:url('${picture(item.Id, 400, 600)}')"></div></div></div></div>`; });
  $(".detailLogo", view).classList.toggle("hide", !item.ImageTags.Logo);
  if (item.ImageTags.Logo) $(".detailLogo", view).style.backgroundImage = `url("${logo()}")`;
  $(".nameContainer", view).innerHTML = `<h1 class="itemName infoText parentNameLast"><bdi>${item.Name}</bdi></h1>`;
  $(".itemMiscInfo-primary", view).innerHTML = ["2 h 14 min", item.ProductionYear, "12", "★ " + item.CommunityRating.toFixed(1), "Se termine à 23:12"].map((t) => `<div class="mediaInfoItem" style="margin-right:1em">${t}</div>`).join("");
  $(".itemMiscInfo-secondary", view).classList.add("hide");
  [".btnPlay", ".btnReplay", ".btnPlayTrailer", ".btnPlaystate", ".btnUserRating", ".btnMoreCommands"].forEach((s) => $(s, view).classList.remove("hide"));
  $(".tagline", view).textContent = "Personne ne ferme la carte.";
  $(".overview", view).innerHTML = item.Overview;
  $(".genresGroup", view).classList.remove("hide");
  $(".genresLabel", view).textContent = "Genres";
  $(".genres", view).textContent = item.Genres.join(", ");
  const people = ["Inès Morel", "Tomas Reyl", "Aya Lind", "Paul Estève", "Nora Vidal", "Hugo Brandt", "Lise Amar", "Karl Osk"].map((Name, i) => ({ Id: "acteur" + (i + 3), Name, Role: ["Maud", "Élias", "La maire", "Le passeur", "Judith", "Anders", "Rose", "Le gardien"][i], Type: "Person" }));
  $("#castCollapsible", view).classList.remove("hide");
  $("#castContent", view).innerHTML = people.map((p) => card(p, "overflowPortrait", { person: true })).join("");
  $("#similarCollapsible", view).classList.remove("hide");
  $(".similarContent", view).innerHTML = ITEMS.slice(3, 13).map((i) => card(i, "overflowPortrait")).join("");
}

// controllers/session/login/index.js
function loadLogin(view) {
  $("#divUsers", view).innerHTML = ["Ludo", "Camille", "Invité"].map((name, i) => `<button type="button" class="card squareCard scalableCard squareCard-scalable ${layout === "tv" ? "show-focus" : ""}"><div class="cardBox cardBox-bottompadded"><div class="cardScalable"><div class="cardPadder cardPadder-square"></div><div class="cardContent"><div class="cardImage flex align-items-center justify-content-center defaultCardBackground defaultCardBackground${i + 1}">${icon("person", "cardImageIcon")}</div></div></div><div class="cardFooter visualCardBox-cardFooter"><div class="cardText singleCardText cardTextCentered">${name}</div></div></div></button>`).join("");
  if (params.has("manual")) { $(".visualLoginForm", view).classList.add("hide"); $(".manualLoginForm", view).classList.remove("hide"); }
  setBackdrop(params.has("splash") ? picture("film5", 1920, 1080) : null);
}

function loadVideo(view) {
  $(".osdTitle", view).textContent = "La Vallée sans carte";
  setBackdrop(null);
  document.body.insertAdjacentHTML("afterbegin", '<div class="videoPlayerContainer"></div>');
}

async function navigate() {
  const [, route = "home", query] = /^#\/(\w+)\??(.*)/.exec(location.hash) || [];
  const isNew = route !== "home" || !pages.home;
  const view = isNew ? newPage(route) : pages.home;
  if (route === "home") pages.home = view;
  const old = current;
  if (!isNew) view.classList.remove("hide");
  const detail = { bubbles: true, detail: { params: Object.fromEntries(new URLSearchParams(query)), isRestored: !isNew } };
  if (route !== "video") document.querySelectorAll(".videoPlayerContainer").forEach((el) => el.remove());
  header.classList.toggle("osdHeader", route === "video");
  header.classList.toggle("semiTransparent", (route === "details" && layout !== "mobile") || route === "login");

  $(".headerTabs").classList.toggle("hide", route !== "home");
  $(".headerBackButton").classList.toggle("hide", route !== "details");
  $(".pageTitle").textContent = "";
  view.dispatchEvent(new CustomEvent("viewbeforeshow", detail));
  if (old && old !== view) old === pages.home ? old.classList.add("hide") : old.remove();
  current = view;
  if (route === "home") { setBackdrop(null); if (isNew) loadHome(view); }
  if (route === "details") loadDetails(view, detail.detail.params.id);
  if (route === "login") loadLogin(view);
  if (route === "video") loadVideo(view);
  view.dispatchEvent(new CustomEvent("viewshow", detail));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", navigate);
navigate();
