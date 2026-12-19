// Rideau. Marks the current page for the stylesheet and fills the hero of the home page.
// While a film plays nothing here runs: no observer, no repeating timer, and the scroll listener is off.
(function () {
  "use strict";
  if (window.rideauLoaded) return;
  window.rideauLoaded = true;

  const config = window.RideauConfig || {};
  const root = document.documentElement;
  const COUNT = 5;
  const QUERY = { Recursive: true, IncludeItemTypes: "Movie,Series", Fields: "Overview,Genres", EnableImageTypes: "Primary,Backdrop,Logo", ImageTypeLimit: 1, EnableTotalRecordCount: false };
  const TEXT = {
    en: ["Play", "Resume", "More info", "Now showing"],
    fr: ["Lecture", "Reprendre", "Plus d’infos", "À l’affiche"],
    de: ["Abspielen", "Fortsetzen", "Mehr Infos", "Jetzt im Programm"],
    es: ["Reproducir", "Reanudar", "Más información", "En cartelera"],
    it: ["Riproduci", "Riprendi", "Altre info", "In programma"],
    pt: ["Reproduzir", "Retomar", "Mais informações", "Em cartaz"],
    nl: ["Afspelen", "Hervatten", "Meer info", "Nu te zien"]
  };

  let page = null;
  let curtainSeen = false;

  const text = () => TEXT[(root.lang || navigator.language || "en").slice(0, 2).toLowerCase()] || TEXT.en;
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
    const query = Object.assign({ SortBy: "Random", Limit: COUNT, ImageTypes: "Backdrop" }, QUERY);
    let items = (await api.getItems(user, Object.assign({ IsPlayed: false }, query))).Items;
    if (!items.length) items = (await api.getItems(user, query)).Items;
    return items.filter((item) => item.BackdropImageTags && item.BackdropImageTags.length);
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
    if (hero && hero.rideauUser === user && !afterFilm) return;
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
          </div>
        </div>
        <div class="rideau-hero-picks focuscontainer-x"></div>
      </div>`;
    // Jellyfin stops this click once it has handled it. Should it ever not, the button still leads to the film.
    hero.addEventListener("click", (e) => {
      if (e.target.closest(".rideau-hero-play")) location.hash = hero.querySelector(".rideau-hero-more").hash;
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

  // Both kinds of Jellyfin pages, old and React, announce themselves with this event
  document.addEventListener("viewbeforeshow", (e) => onPage(e.target));
  onPage(document.querySelector(".page:not(.hide)"));
})();
