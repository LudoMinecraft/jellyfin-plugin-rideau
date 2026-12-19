// Checks run inside the fake Jellyfin page, started by run.mjs. Results land in window.checkLines.
(async () => {
  const lines = [];
  const check = (name, ok, info = "") => lines.push(`${ok ? "PASS" : "FAIL"}  ${name}${ok || info === "" ? "" : ` (${info})`}`);
  const until = async (test) => { for (let i = 0; i < 90 && !test(); i++) await wait(100); return !!test(); };
  const style = (selector, pseudo) => getComputedStyle($(selector), pseudo);
  const box = (selector) => $(selector).getBoundingClientRect();
  const go = async (hash) => { location.hash = hash; await wait(500); };
  const hero = () => $(".rideau-hero");
  const images = () => calls.filter((c) => c.image === "Backdrop");
  const root = document.documentElement;
  const ready = () => until(() => hero() && !hero().classList.contains("is-waiting") && $(".rideau-hero-picture.is-shown"));
  const sideways = () => root.scrollWidth <= innerWidth;
  const luminance = (rgb) => rgb.match(/\d+/g).slice(0, 3).map((v) => v / 255).map((v) => v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (selector) => { const s = style(selector), [a, b] = [luminance(s.color), luminance(s.backgroundColor)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };

  const suites = {
    async all() {
      // Home
      check("the hero opens on an unseen title", await ready());
      const first = hero().dataset.current;
      check("asks for unseen films and series with a backdrop", calls.some((c) => c.items && c.Limit === 20 && c.IsPlayed === false && c.ImageTypes === "Backdrop" && c.SortBy === "Random"));
      check("only the picture on show is loaded", images().length === 1, images().length);
      check("the hero starts at the top, under the header", Math.abs(box(".rideau-hero").top + scrollY) < 1, box(".rideau-hero").top);
      check("text and buttons are on screen", box(".rideau-hero-body").top >= 0 && box(".rideau-hero-body").bottom <= innerHeight, JSON.stringify(box(".rideau-hero-body")));
      check("text stays clear of the header", box(".rideau-hero-title").top >= box(".headerTop").bottom, box(".rideau-hero-title").top);
      check("the page does not scroll sideways", sideways(), root.scrollWidth);
      check("every button fits the screen", [...hero().querySelectorAll("button, a")].every((b) => !b.offsetParent || (b.getBoundingClientRect().left >= 0 && b.getBoundingClientRect().right <= innerWidth)));
      check("French texts", $(".rideau-hero-play").textContent.trim() === "Lecture" && $(".rideau-hero-more").textContent === "Plus d’infos");
      check("the curtain is gone", await until(() => !$(".rideau-curtain")));
      check("play button is readable", contrast(".rideau-hero-play") > 7);
      await until(() => $(".section1 .card"));
      check("the first row follows the hero", box(".section0").top >= box(".rideau-hero").bottom - 1);

      // Other titles
      const picks = [...document.querySelectorAll(".rideau-hero-pick")];
      check("five titles to choose from", picks.length === 5 && picks[0].getAttribute("aria-pressed") === "true");
      picks[1].click();
      check("choosing one changes title, button and state", $(".rideau-hero-title").textContent === ITEMS[1].Name && $(".rideau-hero-play").textContent.trim() === "Reprendre" && picks[1].getAttribute("aria-pressed") === "true" && picks[0].getAttribute("aria-pressed") === "false");
      picks[2].click();
      check("a logo replaces the title and keeps its name", await until(() => $(".rideau-hero-title img")?.alt === ITEMS[2].Name));
      check("HTML in an overview is shown as text", $(".rideau-hero-overview").textContent.includes("Il répond.") && !$(".rideau-hero-overview").children.length);
      picks[1].click();
      check("the logo leaves with its film", await until(() => $(".rideau-hero-title").textContent === ITEMS[1].Name && !$(".rideau-hero-title img")));
      check("old pictures are removed", await until(() => document.querySelectorAll(".rideau-hero-picture").length === 1));

      // Cards
      const cardImage = ".section1 .card .cardImageContainer";
      check("captions line up with the picture", Math.abs(box(".section1 .card .cardText-first bdi").left - box(".section1 .card .cardImageContainer").left) < 4);
      if (layout === "tv") {
        const before = box(".section1 .card .cardScalable");
        $(".section1 .card").focus();
        const after = box(".section1 .card .cardScalable");
        check("the focused card is framed in the accent colour and does not move", style(".section1 .card .cardScalable").borderTopColor === "rgb(217, 179, 108)" && before.left === after.left && before.width === after.width);
        $(".rideau-hero-play").focus();
        check("the focused hero button is framed", style(".rideau-hero-play").boxShadow.includes("217, 179, 108"));
        check("hero controls can be reached by remote", [...hero().querySelectorAll("button, a")].every((b) => b.offsetParent && b.tabIndex >= 0));
        check("remote rows are marked for Jellyfin's navigation", !!$(".rideau-hero-actions.focuscontainer-x") && !!$(".rideau-hero-picks.focuscontainer-x"));
      } else {
        check("cards have round corners that clip", style(".section1 .card .cardScalable").overflow === "hidden" && parseFloat(style(".section1 .card .cardScalable").borderTopLeftRadius) > 4);
        check("the hover zoom moves only a transform", style(cardImage).transitionProperty === "transform");
      }
      check("resume bar uses the accent colour", style(".section0 .itemProgressBarForeground").backgroundColor === "rgb(217, 179, 108)");

      // Header
      check("header is transparent at the top", root.classList.contains("rideau-top") && await until(() => style(".skinHeader").backgroundColor === "rgba(0, 0, 0, 0)"));
      scrollTo(0, 400); await wait(600);
      check("header fills in when the page scrolls", !root.classList.contains("rideau-top") && style(".skinHeader").backgroundColor === "rgb(27, 20, 24)", style(".skinHeader").backgroundColor);
      scrollTo(0, 0);

      // Film
      $(".rideau-hero-play").click(); await wait(500);
      check("Jellyfin plays the film from where it stopped", played.length === 1 && played[0].id === "film1" && played[0].ticks === 4e10, JSON.stringify(played));
      check("page is marked as the player", root.dataset.rideauPage === "film" && !root.classList.contains("rideau-top"));
      let scrolled = 0;
      const contains = DOMTokenList.prototype.contains, frame = window.requestAnimationFrame, callsBefore = calls.length;
      let frames = 0;
      DOMTokenList.prototype.contains = function (name) { if (name === "rideau-top") scrolled++; return contains.call(this, name); };
      window.requestAnimationFrame = (f) => { frames++; return frame(f); };
      window.dispatchEvent(new Event("scroll")); window.dispatchEvent(new Event("resize")); await wait(1500);
      DOMTokenList.prototype.contains = contains; window.requestAnimationFrame = frame;
      check("nothing of the plugin runs during a film", scrolled === 0 && frames === 0 && calls.length === callsBefore, `${scrolled} ${frames} ${calls.length - callsBefore}`);
      check("no plugin animation during a film", !document.getAnimations().some((a) => String(a.animationName).startsWith("rideau")));
      $(".osdPositionSlider").classList.add("mdl-slider"); // as emby-slider does
      check("the player's bar uses the accent colour", style(".osdPositionSlider").color === "rgb(217, 179, 108)");
      check("the player keeps its own header", style(".skinHeader").backgroundImage.includes("rgba(16, 16, 16, 0.75)") && style(".skinHeader", "::before").content === "none");

      check("the trailer is gone during a film", !$(".rideau-hero-trailer"));

      // Back home: a finished film leaves the hero
      ITEMS[1].UserData.Played = true;
      await go("#/home"); await until(() => document.querySelectorAll(".rideau-hero-pick").length === 4);
      check("a film just finished leaves the hero", document.querySelectorAll(".rideau-hero-pick").length === 4 && hero().dataset.current !== "film1");
      check("one hero, one page", document.querySelectorAll(".rideau-hero").length === 1);
      check("no second curtain", !$(".rideau-curtain"));
      const asked = calls.length;
      await go("#/details?id=film0"); await go("#/home");
      check("coming back from another page asks the server nothing", calls.length === asked, calls.length - asked);
      check("first title was the first answer", first === "film0");

      // Favorites
      $("#homeTab").classList.remove("is-active"); $("#favoritesTab").classList.add("is-active");
      if (layout !== "tv") check("Favorites stays below the header", parseFloat(style("#favoritesTab").paddingTop) >= box(".headerTop").height);
      $("#favoritesTab").classList.remove("is-active"); $("#homeTab").classList.add("is-active");

      // Detail page
      $(".rideau-hero-more").click(); await wait(900);
      check("More info opens the film", location.hash.startsWith("#/details?id=" + hero().dataset.current) && root.dataset.rideauPage === "details");
      check("Play is labelled", style(".btnPlay", "::after").content === '"Reprendre"', style(".btnPlay", "::after").content);
      check("Play is readable", contrast(".btnPlay") > 7);
      check("title and buttons fit", box(".itemDetailPage h1.itemName").right <= innerWidth && box(".itemDetailPage .mainDetailButtons").right <= innerWidth + 1);
      check("buttons do not cover the title", box(".itemDetailPage .mainDetailButtons").top >= box(".itemDetailPage h1.itemName").bottom - 1);
      check("detail page does not scroll sideways", sideways(), root.scrollWidth);
      if (layout === "desktop") {
        check("the backdrop is unveiled", style(".backgroundContainer").backgroundImage.includes("gradient") && style(".backgroundContainer", "::before").opacity === "0");
        scrollTo(0, 500); await wait(700);
        check("and veiled again when scrolling", +style(".backgroundContainer", "::before").opacity > 0.8, style(".backgroundContainer", "::before").opacity);
        scrollTo(0, 0);
      }

      // Sign-in
      await go("#/login");
      check("sign-in panel is centred and fits", Math.abs((box("#loginPage > div").left + box("#loginPage > div").right) / 2 - innerWidth / 2) < 2 && box("#loginPage > div").width <= innerWidth);
      check("three users side by side", new Set([...document.querySelectorAll("#divUsers .card")].map((c) => Math.round(c.getBoundingClientRect().top))).size === 1);
      check("a curtain hangs behind", style(".backgroundContainer").backgroundImage.includes("repeating-linear-gradient"));

      // Side by side with the two other plugins
      check("every name of the plugin carries its prefix", [...hero()?.querySelectorAll("[class]") || []].every((el) => /rideau|material-icons|is-rating/.test(el.className.baseVal ?? el.className)));
    },
    async trailer() {
      const told = [];
      let time = 0;
      addEventListener("message", ({ data }) => { const m = JSON.parse(data); if (m.event === "told") told.push(m); if (m.info?.currentTime) time = m.info.currentTime; });
      const frame = () => $("iframe.rideau-hero-trailer");
      const jump = (to) => frame().contentWindow.postMessage(JSON.stringify({ event: "x", func: "seekTo", args: [to] }), "*");
      const said = (func, arg) => told.some((m) => m.func === func && (arg === undefined || m.args[0] === arg));
      await ready();
      check("the trailer starts by itself, muted", await until(() => hero().classList.contains("is-playing")) && frame().src.includes("mute=1") && frame().src.includes("autoplay=1"));
      const covered = () => !hero().classList.contains("is-playing");
      check("the player is 4K and fills the hero", frame().width === "3840" && frame().getBoundingClientRect().width >= innerWidth && frame().getBoundingClientRect().height >= box(".rideau-hero").height);
      check("YouTube gets the referrer it needs", frame().referrerPolicy === "strict-origin-when-cross-origin");
      check("the intro is skipped", await until(() => said("seekTo", 5)));
      await wait(1100); jump(19.8);
      check("a sponsor is skipped", await until(() => said("seekTo", 25)));
      check("the picture covers YouTube's own signs after a jump", await until(covered) && await until(() => !covered()));
      await wait(1100); jump(30);
      await wait(700);
      check("segments that are not skips play", time > 30 && time < 32, time);
      check("the mark under the title shows the progress", Math.abs($('.rideau-hero-pick[aria-pressed="true"]').style.getPropertyValue("--rideau-progress") - 0.51) < 0.03);
      $(".rideau-hero-sound").click();
      check("sound on", await until(() => said("unMute")) && $(".rideau-hero-sound").getAttribute("aria-pressed") === "true" && localStorage.getItem("rideau-sound") === "on");
      $(".rideau-hero-sound").click();
      $(".rideau-hero-pause").click();
      check("pause shows the picture", await until(() => said("pauseVideo")) && !hero().classList.contains("is-playing"));
      told.length = 0;
      $(".rideau-hero-pause").click();
      check("and play goes on", await until(() => said("playVideo")) && await until(() => !covered()));
      told.length = 0;
      scrollTo(0, 800);
      check("it pauses out of sight", await until(() => said("pauseVideo")));
      scrollTo(0, 0);
      check("and goes on in sight", await until(() => said("playVideo")));
      jump(49.9);
      check("the ending leads to the next title", await until(() => hero().dataset.current === "film1"));
      check("a refused video gives way to the next one", await until(() => frame()?.src.includes("aqz-KE-bpKQ") && hero().classList.contains("is-playing")));
      await go("#/details?id=film1");
      check("leaving the page takes the trailer away", !$(".rideau-hero-trailer"));
      await go("#/home");
      check("coming back starts it again", await until(() => hero().classList.contains("is-playing")));
      let stopped = false;
      $(".rideau-hero-play").addEventListener("click", () => { stopped = !frame(); });
      $(".rideau-hero-play").click();
      check("Play silences the trailer at once", stopped);
    },
    async file() {
      await ready();
      check("a file on the server comes before YouTube", await until(() => hero().classList.contains("is-playing")) && $(".rideau-hero-trailer").tagName === "VIDEO" && $(".rideau-hero-trailer").muted);
      check("its end leads to the next title", await until(() => hero().dataset.current === "film1"));
    },
    async brokenfile() {
      await ready();
      check("YouTube steps in", await until(() => $("iframe.rideau-hero-trailer") && hero().classList.contains("is-playing")));
    },
    async notrailer() {
      await ready(); await wait(600);
      check("a still hero without trailer buttons", !$(".rideau-hero-trailer") && !$(".rideau-hero-pause").offsetParent && !$(".rideau-hero-sound").offsetParent && style(".rideau-hero-picture").animationName === "none");
    },
    async plaintrailer() {
      await ready();
      await until(() => hero().classList.contains("is-playing")); await wait(800);
      check("a smaller player", $("iframe.rideau-hero-trailer").width === "1920");
      check("SponsorBlock is not asked", !performance.getEntriesByType("resource").some((r) => r.name.includes("sponsor")));
    },
    async picture() {
      await ready();
      check("a 4K screen gets a 4K picture", images()[0].maxWidth === 3840, images()[0].maxWidth);
      check("text keeps a readable width", box(".rideau-hero-text").width < innerWidth / 2);
    },
    async still() {
      check("the hero opens", await ready());
      await wait(500);
      check("no trailer until the user asks", !$(".rideau-hero-trailer") && $(".rideau-hero-pause").title === "Lancer la bande-annonce");
      $(".rideau-hero-pause").click();
      check("and then it plays", await until(() => hero().classList.contains("is-playing")));
      await until(() => $(".section1 .card"));
      check("no curtain, no fade, no zoom", style(".rideau-hero-picture").transitionDuration === "0s" && (!$(".rideau-curtain") || style(".rideau-curtain").display === "none") && style(".homePage").animationName === "none" && style(".section1 .cardImageContainer").transitionDuration === "0s");
    },
    async off() {
      await until(() => $(".section1 .card"));
      check("no hero and no question to the server", !hero() && !calls.some((c) => c.items));
      check("Jellyfin's own colours", style(".backgroundContainer").backgroundColor === "rgb(16, 16, 16)" && style(".skinHeader").backgroundColor === "rgb(32, 32, 32)", style(".skinHeader").backgroundColor);
      check("Jellyfin's own cards", style(".section1 .cardScalable").overflow === "visible" && style(".homePage").animationName === "none");
      await go("#/login");
      check("Jellyfin's own sign-in", style("#loginPage > div").backgroundColor === "rgba(0, 0, 0, 0)");
    },
    async nohero() {
      await until(() => calls.length); await wait(700);
      check("the hero steps aside", !hero() && !$(".rideau-has-hero"));
      check("the page keeps its room under the header", parseFloat(style(".homePage").paddingTop) > 40);
    },
    async slow() {
      await wait(1200);
      check("the hero holds its place while loading", hero() && box(".rideau-hero").height > 300);
      const height = box(".rideau-hero").height;
      check("empty cards are shown", style("#homeTab .sections", "::before").animationName === "rideau-breathe");
      await until(() => $(".section1 .card"));
      check("they leave with the first card", style("#homeTab .sections", "::before").content === "none");
      await ready();
      check("nothing jumps when the title arrives", box(".rideau-hero").height === height);
    },
    async fallback() {
      await ready();
      $(".rideau-hero-play").click(); await wait(400);
      check("Play leads to the film's page instead", location.hash.startsWith("#/details?id=film0"), location.hash);
    }
  };
  try {
    await suites[params.get("check")]();
  } catch (error) {
    lines.push("FAIL  checks stopped: " + error.stack);
  }
  window.checkLines = lines;
})();
