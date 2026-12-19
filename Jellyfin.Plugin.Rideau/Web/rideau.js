// Rideau. Marks the current page for the stylesheet and fills the hero of the home page.
// While a film plays nothing here runs: no observer, no repeating timer, and the scroll listener is off.
(function () {
  "use strict";
  if (window.rideauLoaded) return;
  window.rideauLoaded = true;

  const config = window.RideauConfig || {};
  const root = document.documentElement;
  const COUNT = 5;
  const YOUTUBE = "https://www.youtube-nocookie.com";
  const STILL_TIME = 12000;
  // YouTube shows its title and a pause sign for this long after every start and jump. The picture covers them.
  const YOUTUBE_CHROME = 5000;
  const QUERY = { Recursive: true, IncludeItemTypes: "Movie,Series", Fields: "Overview,Genres,RemoteTrailers,LocalTrailerCount", EnableImageTypes: "Primary,Backdrop,Logo", ImageTypeLimit: 1, EnableTotalRecordCount: false };
  const TEXT = {
    en: ["Play", "Resume", "More info", "Now showing", "Sound", "Pause", "Play trailer"],
    fr: ["Lecture", "Reprendre", "Plus d’infos", "À l’affiche", "Son", "Pause", "Lancer la bande-annonce"],
    de: ["Abspielen", "Fortsetzen", "Mehr Infos", "Jetzt im Programm", "Ton", "Pause", "Trailer abspielen"],
    es: ["Reproducir", "Reanudar", "Más información", "En cartelera", "Sonido", "Pausa", "Ver el tráiler"],
    it: ["Riproduci", "Riprendi", "Altre info", "In programma", "Audio", "Pausa", "Guarda il trailer"],
    pt: ["Reproduzir", "Retomar", "Mais informações", "Em cartaz", "Som", "Pausa", "Ver o trailer"],
    nl: ["Afspelen", "Hervatten", "Meer info", "Nu te zien", "Geluid", "Pauze", "Trailer afspelen"]
  };

  let page = null;
  let curtainSeen = false;

  const text = () => TEXT[(root.lang || navigator.language || "en").slice(0, 2).toLowerCase()] || TEXT.en;
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = () => window.devicePixelRatio || 1;

  function make(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  }

  function fill(el, children) {
    el.textContent = "";
    children.forEach((child) => el.appendChild(child));
  }

  // MARK: Current page

  function onScroll() {
    const top = window.pageYOffset < 24;
    if (top !== root.classList.contains("rideau-top")) root.classList.toggle("rideau-top", top);
  }

  function kindOf(view) {
    if (view.id === "videoOsdPage") return "film";
    if (view.id === "itemDetailPage") return "details";
    if (view.id === "loginPage") return "login";
    return view.classList.contains("homePage") ? "home" : "other";
  }

  function onPage(view) {
    if (!view || !view.classList || !view.classList.contains("page")) return;
    const before = page;
    page = kindOf(view);
    if (page !== "home") stopTrailer();
    root.setAttribute("data-rideau-page", page);
    window.removeEventListener("scroll", onScroll);
    if (page === "film") {
      root.classList.remove("rideau-top");
      return;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    if (page === "home" && config.hero) showHero(view, before === "film");
  }

  // MARK: Hero

  async function pickItems(api, user) {
    // A few more than needed, so that titles with a trailer can go first
    const query = Object.assign({ SortBy: "Random", Limit: config.trailers ? COUNT * 4 : COUNT, ImageTypes: "Backdrop" }, QUERY);
    let items = (await api.getItems(user, Object.assign({ IsPlayed: false }, query))).Items;
    if (!items.length) items = (await api.getItems(user, query)).Items;
    items = items.filter((item) => item.BackdropImageTags && item.BackdropImageTags.length);
    if (config.trailers) items = items.filter(hasTrailer).concat(items.filter((item) => !hasTrailer(item)));
    return items.slice(0, COUNT);
  }

  /**
   * Puts the hero on a home page, or brings the one it has up to date after a film.
   * @param {HTMLElement} view - The home page.
   * @param {boolean} afterFilm - Whether the user comes back from the player.
   */
  async function showHero(view, afterFilm) {
    const tab = view.querySelector("#homeTab");
    const api = window.ApiClient;
    const user = api && api.getCurrentUserId();
    if (!tab || !user) return;

    let hero = tab.querySelector(".rideau-hero");
    if (hero && hero.rideauUser === user && !afterFilm) {
      if (hero.rideauItems) startTrailer(hero, api);
      return;
    }
    if (!hero) {
      hero = buildHero();
      tab.insertBefore(hero, tab.firstChild);
      view.classList.add("rideau-has-hero");
    }

    const known = hero.rideauUser === user && hero.rideauItems;
    hero.rideauUser = user;
    try {
      let items = [];
      if (known) {
        const now = (await api.getItems(user, Object.assign({ Ids: known.map((i) => i.Id).join() }, QUERY))).Items;
        items = known.map((i) => now.find((n) => n.Id === i.Id)).filter((i) => i && !(i.UserData && i.UserData.Played));
      }
      if (!items.length) items = await pickItems(api, user);
      if (!items.length) throw new Error("no film or series with a backdrop");

      const current = items.findIndex((i) => i.Id === hero.getAttribute("data-current"));
      hero.rideauItems = items;
      renderPicks(hero, api);
      renderItem(hero, Math.max(0, current), api);
    } catch (error) {
      // Offline, or an empty library: the home page looks the way Jellyfin made it
      console.info("[Rideau] No hero:", error);
      stopTrailer();
      hero.parentNode.removeChild(hero);
      view.classList.remove("rideau-has-hero");
    }
  }

  function buildHero() {
    const hero = make("section", "rideau-hero is-waiting");
    hero.setAttribute("aria-label", text()[3]);
    const curtain = curtainSeen ? "" : '<div class="rideau-curtain rideau-curtain-left"></div><div class="rideau-curtain rideau-curtain-right"></div>';
    // emby-itemscontainer is Jellyfin's own element: it plays the item and opens its menu
    hero.innerHTML = `<div class="rideau-hero-media">${curtain}</div>
      <div is="emby-itemscontainer" class="rideau-hero-body" data-multiselect="false">
        <div class="rideau-hero-text">
          <h2 class="rideau-hero-title"></h2>
          <p class="rideau-hero-facts"></p>
          <p class="rideau-hero-overview"></p>
          <div class="rideau-hero-actions focuscontainer-x">
            <button type="button" class="rideau-hero-button rideau-hero-play itemAction" data-action="resume"><span class="material-icons play_arrow" aria-hidden="true"></span><span></span></button>
            <a class="rideau-hero-button rideau-hero-more"></a>
            <button type="button" class="rideau-hero-button rideau-hero-round rideau-hero-sound"><span class="material-icons" aria-hidden="true"></span></button>
            <button type="button" class="rideau-hero-button rideau-hero-round rideau-hero-pause"><span class="material-icons" aria-hidden="true"></span></button>
          </div>
        </div>
        <div class="rideau-hero-picks focuscontainer-x"></div>
      </div>`;
    // Jellyfin stops this click once it has handled it. Should it ever not, the button still leads to the film.
    hero.addEventListener("click", (e) => {
      if (e.target.closest(".rideau-hero-play")) location.hash = hero.querySelector(".rideau-hero-more").hash;
    });
    // Before Jellyfin sees the click: the trailer must not be heard while the film loads
    hero.addEventListener("click", (e) => { if (e.target.closest(".rideau-hero-play")) stopTrailer(); }, true);
    hero.querySelector(".rideau-hero-sound").addEventListener("click", () => setSound(!trailer || trailer.muted));
    hero.querySelector(".rideau-hero-pause").addEventListener("click", () => {
      paused = !paused;
      syncTrailer();
    });
    return hero;
  }

  function renderPicks(hero, api) {
    const picks = hero.querySelector(".rideau-hero-picks");
    const focused = Array.from(picks.children).indexOf(document.activeElement);
    const height = Math.round(parseFloat(getComputedStyle(root).fontSize) * 7.8 * dpr());
    fill(picks, hero.rideauItems.length < 2 ? [] : hero.rideauItems.map((item, index) => {
      const button = make("button", "rideau-hero-pick");
      button.type = "button";
      button.title = item.Name;
      button.setAttribute("aria-label", item.Name);
      if (item.ImageTags && item.ImageTags.Primary) {
        const img = make("img");
        img.alt = "";
        img.src = api.getScaledImageUrl(item.Id, { type: "Primary", tag: item.ImageTags.Primary, maxHeight: height, quality: 90 });
        button.appendChild(img);
      }
      button.addEventListener("click", () => renderItem(hero, index, api));
      return button;
    }));
    if (focused >= 0 && picks.children.length) picks.children[Math.min(focused, picks.children.length - 1)].focus();
  }

  // A few fixed widths, so the server reuses the pictures it has already resized
  function backdropWidth() {
    const needed = Math.max(window.innerWidth, window.innerHeight * 0.84 * 16 / 9) * dpr();
    return [1280, 1920, 2560].find((width) => width >= needed) || 3840;
  }

  function factsOf(item) {
    const facts = [];
    if (item.CommunityRating) facts.push(make("span", "is-rating", `★ ${item.CommunityRating.toFixed(1)}`));
    if (item.ProductionYear) facts.push(make("span", "", String(item.ProductionYear)));
    if (item.Type === "Movie" && item.RunTimeTicks) {
      const minutes = Math.round(item.RunTimeTicks / 6e8);
      facts.push(make("span", "", minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`));
    }
    if (item.OfficialRating) facts.push(make("span", "", item.OfficialRating));
    if (item.Genres && item.Genres.length) facts.push(make("span", "", item.Genres.slice(0, 2).join(", ")));
    return facts;
  }

  function renderItem(hero, index, api) {
    const item = hero.rideauItems[index];
    const find = (name) => hero.querySelector(".rideau-hero-" + name);
    const ticks = (item.UserData && item.UserData.PlaybackPositionTicks) || 0;
    const [play, resume, more] = text();
    hero.setAttribute("data-current", item.Id);

    const title = find("title");
    title.textContent = item.Name;
    if (item.ImageTags && item.ImageTags.Logo) {
      const logo = make("img");
      logo.alt = item.Name;
      logo.onload = () => { if (hero.getAttribute("data-current") === item.Id) fill(title, [logo]); };
      logo.src = api.getScaledImageUrl(item.Id, { type: "Logo", tag: item.ImageTags.Logo, maxWidth: Math.round(480 * dpr()), quality: 90 });
    }
    fill(find("facts"), factsOf(item));
    // Some overviews contain HTML. A parsed document that is never shown runs none of it.
    find("overview").textContent = new DOMParser().parseFromString(item.Overview || "", "text/html").body.textContent;

    const button = find("play");
    const data = { id: item.Id, serverid: item.ServerId, type: item.Type, mediatype: item.MediaType || "", isfolder: !!item.IsFolder, positionticks: ticks };
    Object.keys(data).forEach((key) => button.setAttribute("data-" + key, data[key]));
    button.lastElementChild.textContent = ticks ? resume : play;
    find("more").textContent = more;
    find("more").setAttribute("href", `#/details?id=${item.Id}&serverId=${item.ServerId}`);
    Array.from(find("picks").children).forEach((pick, i) => pick.setAttribute("aria-pressed", String(i === index)));
    hero.classList.remove("is-waiting");
    showPicture(find("media"), api.getScaledImageUrl(item.Id, { type: "Backdrop", tag: item.BackdropImageTags[0], maxWidth: backdropWidth(), quality: 90 }));
    if (!calm() && hero.animate) find("text").animate([{ opacity: 0, transform: "translateY(1em)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: "cubic-bezier(.2, .7, .2, 1)" });
    startTrailer(hero, api);
  }

  function showPicture(media, src) {
    const old = Array.from(media.querySelectorAll("img"));
    const last = old[old.length - 1];
    if (last && last.getAttribute("src") === src) return;
    const picture = make("img", "rideau-hero-picture");
    picture.alt = "";
    picture.onload = picture.onerror = () => requestAnimationFrame(() => {
      picture.classList.add("is-shown");
      media.classList.add("is-raised");
      curtainSeen = true;
      setTimeout(() => {
        old.concat(Array.from(media.querySelectorAll(".rideau-curtain"))).forEach((el) => el.parentNode && el.parentNode.removeChild(el));
      }, 1200);
    });
    picture.src = src;
    media.insertBefore(picture, media.querySelector(".rideau-curtain"));
  }

  // MARK: Trailer. It exists only while the home page is open; stopTrailer() takes everything away with it.

  let trailer = null;
  let paused = calm() || !!(navigator.connection && navigator.connection.saveData);

  const youtubeIds = (item) => (item.RemoteTrailers || []).map((t) => /(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/.exec(t.Url || "")).filter(Boolean).map((m) => m[1]);
  const hasTrailer = (item) => item.LocalTrailerCount > 0 || youtubeIds(item).length > 0;

  function wantsSound() {
    try { return localStorage.getItem("rideau-sound") === "on"; } catch (e) { return false; }
  }

  function stopTrailer() {
    if (!trailer) return;
    const t = trailer;
    trailer = null;
    clearTimeout(t.timer);
    t.cleanup.forEach((undo) => undo());
    removePlayer(t);
    t.hero.classList.remove("has-sound");
  }

  function removePlayer(t) {
    if (t.player) t.player.remove();
    t.player = null;
    t.shown = false;
    t.clearAt = 0;
    t.hero.classList.remove("is-playing");
  }

  async function startTrailer(hero, api) {
    stopTrailer();
    if (!config.trailers || page !== "home") return;
    const item = hero.rideauItems.find((i) => i.Id === hero.getAttribute("data-current"));
    hero.classList.add("can-move");
    hero.querySelectorAll(".rideau-hero-pick").forEach((pick) => pick.style.removeProperty("--rideau-progress"));
    const t = trailer = { hero, api, visible: true, muted: true, segments: [], sources: [], cleanup: [] };

    const onVisibility = () => syncTrailer();
    document.addEventListener("visibilitychange", onVisibility);
    t.cleanup.push(() => document.removeEventListener("visibilitychange", onVisibility));
    const observer = new IntersectionObserver((entries) => {
      t.visible = entries[entries.length - 1].intersectionRatio >= 0.35;
      syncTrailer();
    }, { threshold: [0, 0.35] });
    observer.observe(hero);
    t.cleanup.push(() => observer.disconnect());

    // A file on the server comes first: its quality is sure, YouTube chooses its own
    if (item.LocalTrailerCount > 0) {
      try {
        (await api.getLocalTrailers(api.getCurrentUserId(), item.Id)).forEach((file) => t.sources.push({ file: api.getUrl(`Videos/${file.Id}/stream`, { Static: true, ApiKey: api.accessToken() }) }));
      } catch (e) { /* YouTube is next */ }
      if (trailer !== t) return;
    }
    youtubeIds(item).forEach((id) => t.sources.push({ youtube: id }));
    syncTrailer();
  }

  /** Brings player and buttons in line with what the user wants and can see. */
  function syncTrailer() {
    const t = trailer;
    if (!t) return;
    const [, , , , sound, pause, start] = text();
    const set = (name, icon, label, pressed) => {
      const button = t.hero.querySelector(".rideau-hero-" + name);
      button.firstElementChild.className = "material-icons " + icon;
      button.title = label;
      button.setAttribute("aria-label", label);
      if (pressed !== undefined) button.setAttribute("aria-pressed", String(pressed));
    };
    set("sound", t.muted ? "volume_off" : "volume_up", sound, !t.muted);
    set("pause", paused ? "play_arrow" : "pause", paused ? start : pause);

    t.running = !paused && t.visible && !document.hidden;
    t.hero.classList.toggle("is-still", !t.running);
    clearTimeout(t.timer);
    if (t.player) {
      if (t.running) t.player.play(); else t.player.pause();
      t.hero.classList.toggle("is-playing", t.shown && !paused && Date.now() >= t.clearAt);
      // Blocked network, refused video: no word from the player means the next source
      if (t.running && !t.shown) t.timer = setTimeout(() => nextSource(t), 10000);
    } else if (t.running) {
      if (t.sources.length) nextSource(t);
      else t.timer = setTimeout(() => nextTitle(t), STILL_TIME);
    }
  }

  function nextSource(t) {
    if (trailer !== t) return;
    removePlayer(t);
    const source = t.sources.shift();
    t.segments = [];
    if (source) {
      // Browsers only allow sound once the user has clicked or pressed a key on the page
      t.muted = !(wantsSound() && navigator.userActivation && navigator.userActivation.hasBeenActive);
      t.player = source.youtube ? youtubePlayer(t, source.youtube) : filePlayer(t, source.file);
    } else {
      t.hero.classList.remove("has-sound");
    }
    syncTrailer();
  }

  function nextTitle(t) {
    if (trailer !== t) return;
    const { rideauItems: items } = t.hero;
    const index = items.findIndex((i) => i.Id === t.hero.getAttribute("data-current"));
    // Never change the film under a finger that is about to press Play
    if (items.length > 1 && !t.hero.querySelector(".rideau-hero-actions:hover")) renderItem(t.hero, (index + 1) % items.length, t.api);
    else if (t.player) t.player.seek(0);
    else syncTrailer();
  }

  function setSound(on) {
    try { localStorage.setItem("rideau-sound", on ? "on" : "off"); } catch (e) { /* private window */ }
    if (!trailer || !trailer.player) return;
    trailer.muted = !on;
    trailer.player.mute(!on);
    syncTrailer();
  }

  /** Both players report here, about four times a second. */
  function onTime(t, time, duration) {
    if (trailer !== t || !t.player || !duration) return;
    if (!t.shown && time > 0) {
      t.shown = true;
      t.hero.classList.add("has-sound");
      syncTrailer();
    }
    t.hero.classList.toggle("is-playing", t.shown && !paused && Date.now() >= t.clearAt);
    const pick = t.hero.querySelector('.rideau-hero-pick[aria-pressed="true"]');
    if (pick) pick.style.setProperty("--rideau-progress", Math.min(1, time / duration).toFixed(3));

    if (Date.now() < (t.quietUntil || 0)) return;
    const segment = t.segments.find(([from, to]) => time >= from && time < to - 0.3);
    const end = segment ? segment[1] : time;
    if (!segment && time < duration - 0.8) return;
    // The player still reports old times just after a jump
    t.quietUntil = Date.now() + 1000;
    if (end >= duration - 1) nextTitle(t);
    else t.player.seek(end);
  }

  function place(t, el) {
    el.setAttribute("aria-hidden", "true");
    el.tabIndex = -1;
    const media = t.hero.querySelector(".rideau-hero-media");
    media.insertBefore(el, media.querySelector(".rideau-curtain"));
  }

  function filePlayer(t, url) {
    const video = make("video", "rideau-hero-trailer");
    video.muted = t.muted;
    video.playsInline = true;
    video.ontimeupdate = () => onTime(t, video.currentTime, video.duration);
    video.onended = () => nextTitle(t);
    video.onerror = () => { if (t.player && t.player.el === video) nextSource(t); };
    video.src = url;
    place(t, video);
    return {
      el: video,
      play: () => { const started = video.play(); if (started) started.catch(() => {}); },
      pause: () => video.pause(),
      seek: (time) => { video.currentTime = time; video.play().catch(() => {}); },
      mute: (on) => { video.muted = on; },
      remove: () => { video.onerror = null; video.removeAttribute("src"); video.load(); video.remove(); }
    };
  }

  // The player is steered with the messages YouTube's own iframe_api script sends, so none of its code runs inside Jellyfin.
  function youtubePlayer(t, id) {
    const frame = make("iframe", "rideau-hero-trailer");
    // YouTube picks its quality from the size of the player: a 4K frame, scaled down to the hero, gets 4K
    const width = config.trailers4k && !root.classList.contains("layout-mobile") ? 3840 : 1920;
    frame.width = width;
    frame.height = width * 9 / 16;
    frame.allow = "autoplay; encrypted-media";
    // Jellyfin sends no referrer, and YouTube refuses players without one
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    const options = { autoplay: 1, mute: t.muted ? 1 : 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, enablejsapi: 1, origin: location.origin };
    frame.src = `${YOUTUBE}/embed/${id}?` + Object.keys(options).map((key) => `${key}=${encodeURIComponent(options[key])}`).join("&");

    const post = (message) => { if (frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(message), YOUTUBE); };
    const cover = () => { t.clearAt = Date.now() + YOUTUBE_CHROME; };
    const command = (func, ...args) => post({ event: "command", func, args });
    let ready = false, playing = false, time = 0, duration = 0;
    frame.onload = () => post({ event: "listening", id: 1, channel: "widget" });

    const onMessage = (e) => {
      if (e.source !== frame.contentWindow || e.origin !== YOUTUBE) return;
      let message;
      try { message = JSON.parse(e.data); } catch (error) { return; }
      if (message.event === "onReady") {
        ready = true;
        if (!t.running) command("pauseVideo");
      } else if (message.event === "onError") {
        nextSource(t);
      } else if (message.info && typeof message.info === "object") {
        if (message.info.duration) duration = message.info.duration;
        if (message.info.currentTime !== undefined) time = message.info.currentTime;
        if (message.info.playerState !== undefined) {
          if (message.info.playerState === 1 && !playing) cover();
          playing = message.info.playerState === 1;
        }
        if (message.info.playerState === 0) nextTitle(t);
        else onTime(t, time, duration);
      }
    };
    window.addEventListener("message", onMessage);

    const fit = () => {
      const box = frame.parentNode.getBoundingClientRect();
      // A little larger than needed, which keeps YouTube's title and logo outside
      frame.style.transform = `translate(-50%, -50%) scale(${Math.max(box.width / width, box.height / (width * 9 / 16)) * 1.12})`;
    };
    place(t, frame);
    fit();
    window.addEventListener("resize", fit);

    if (config.sponsorBlock) {
      fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${id}&categories=${encodeURIComponent('["sponsor","selfpromo","interaction","intro","outro"]')}`)
        .then((answer) => answer.ok ? answer.json() : [])
        .then((list) => { if (t.player && t.player.el === frame) t.segments = list.filter((s) => s.actionType === "skip").map((s) => s.segment); })
        .catch(() => { /* Unknown video or no network: the trailer plays in full */ });
    }
    return {
      el: frame,
      play: () => ready && !playing && command("playVideo"),
      pause: () => {
        playing = false;
        if (ready) command("pauseVideo");
      },
      seek: (to) => { cover(); command("seekTo", to, true); command("playVideo"); },
      mute: (on) => command(on ? "mute" : "unMute"),
      remove: () => {
        window.removeEventListener("message", onMessage);
        window.removeEventListener("resize", fit);
        frame.remove();
      }
    };
  }

  // Both kinds of Jellyfin pages, old and React, announce themselves with this event
  document.addEventListener("viewbeforeshow", (e) => onPage(e.target));
  onPage(document.querySelector(".page:not(.hide)"));
})();
