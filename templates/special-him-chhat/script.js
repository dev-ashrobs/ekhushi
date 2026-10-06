// Scene routing and the one interaction this design has.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.CHHAT_CONFIG;

  var SCENES = [
    { key: "chhat",    word: "Aaj" },
    { key: "roz",      word: "Roz" },
    { key: "shukriya", word: "Shukriya" },
    { key: "aur",      word: "Ek aur" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { chhat: true };

  function fill(s) {
    return String(s || "")
      .replace(/\{him\}/g, CONFIG.hisName)
      .replace(/\{you\}/g, CONFIG.yourName);
  }

  function put(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(v);
  }

  /* ---------- the trail ---------- */
  function buildTrail() {
    var host = document.getElementById("trail");
    var nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Pages");
    nav.style.display = "contents";

    SCENES.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "step";
      a.href = "#" + s.key;
      a.dataset.key = s.key;

      var dot = document.createElement("span");
      dot.className = "step-dot";
      dot.setAttribute("aria-hidden", "true");

      var word = document.createElement("span");
      word.className = "step-word";
      word.textContent = s.word;

      a.appendChild(dot);
      a.appendChild(word);
      nav.appendChild(a);
    });

    host.appendChild(nav);
  }

  function paintTrail(current) {
    Array.prototype.forEach.call(document.querySelectorAll(".step"), function (s) {
      var k = s.dataset.key;
      s.classList.toggle("here", k === current);
      s.classList.toggle("done", k !== current && !!seen[k]);
      if (k === current) s.setAttribute("aria-current", "page");
      else s.removeAttribute("aria-current");
    });
  }

  /* ---------- the roofs across the way ----------
     Built once, with a stable shape per building, so the skyline does not
     rearrange itself every time somebody moves between screens. */
  function buildSkyline() {
    var host = document.getElementById("skyline");
    if (!host) return;
    var widths = [7, 11, 6, 13, 9, 8, 12, 7, 10, 6, 11, 8];
    var heights = [34, 58, 26, 72, 44, 38, 64, 30, 52, 24, 60, 40];
    for (var i = 0; i < widths.length; i++) {
      var b = document.createElement("span");
      b.className = "bldg";
      b.style.width = widths[i] + "%";
      b.style.height = heights[i] + "px";
      for (var w = 0; w < 4; w++) {
        var win = document.createElement("i");
        win.className = "win";
        b.appendChild(win);
      }
      host.appendChild(b);
    }
  }

  /* ---------- scene 1 ---------- */
  put("chhatKicker", CONFIG.chhat.kicker);
  put("chhatTitle", CONFIG.chhat.title);
  put("chhatLede", CONFIG.chhat.lede);
  put("chhatSigned", CONFIG.chhat.signed);
  put("chhatCta", CONFIG.chhat.cta);

  /* ---------- scene 2: the things she does every day ----------
     Reading one lightens the sky a step. The whole design is that: an
     ordinary morning getting brighter because somebody noticed it. */
  put("rozKicker", CONFIG.roz.kicker);
  put("rozTitle", CONFIG.roz.title);
  put("rozIntro", CONFIG.roz.intro);
  put("rozCta", CONFIG.roz.cta);

  var items = CONFIG.roz.items || [];
  var litCount = 0;

  function paintTally() {
    var el = document.getElementById("tally");
    if (!el) return;
    el.textContent =
      litCount === 0
        ? fill(CONFIG.roz.tallyNone)
        : litCount < items.length
          ? litCount + " / " + items.length
          : fill(CONFIG.roz.tallyAll);
  }

  function lightSky() {
    var share = items.length ? litCount / items.length : 0;
    document.documentElement.style.setProperty("--dusk", String(share));
    // One more window on, rather than the whole street at once.
    var wins = document.querySelectorAll(".win");
    var on = Math.round(wins.length * share);
    for (var i = 0; i < wins.length; i++) wins[i].classList.toggle("lit", i < on);
  }

  (function buildThings() {
    var host = document.getElementById("things");
    if (!host) return;

    items.forEach(function (item) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "thing";
      card.setAttribute("aria-expanded", "false");

      var text = document.createElement("span");
      text.className = "thing-text";
      text.textContent = fill(item.text);

      var note = document.createElement("span");
      note.className = "thing-note";
      note.textContent = fill(item.note);

      card.appendChild(text);
      card.appendChild(note);

      card.addEventListener("click", function () {
        if (card.classList.contains("lit")) return;
        card.classList.add("lit");
        card.setAttribute("aria-expanded", "true");
        litCount++;
        paintTally();
        lightSky();
      });

      host.appendChild(card);
    });

    paintTally();
    lightSky();
  })();

  /* ---------- scene 3: the thank you ---------- */
  put("shKicker", CONFIG.shukriya.kicker);
  put("shTitle", CONFIG.shukriya.title);
  put("shBody", CONFIG.shukriya.body);
  put("shSign", CONFIG.shukriya.sign);
  put("shCta", CONFIG.shukriya.cta);

  /* ---------- scene 4: one more thing ---------- */
  put("aurKicker", CONFIG.aur.kicker);
  put("aurTitle", CONFIG.aur.title);
  put("aurLede", CONFIG.aur.lede);
  put("aurBtn", CONFIG.aur.button);
  put("aurLast", CONFIG.aur.last);

  document.getElementById("aurBtn").addEventListener("click", function () {
    var last = document.getElementById("aurLast");
    if (!last || !last.hidden) return;
    last.hidden = false;
    this.hidden = true;
    // The morning is fully up once there is nothing left to read.
    document.documentElement.style.setProperty("--dusk", "1");
    var all = document.querySelectorAll(".win");
    for (var i = 0; i < all.length; i++) all[i].classList.add("lit");
  });

  /* ---------- routing ---------- */
  function show(key) {
    var known = SCENES.some(function (s) { return s.key === key; });
    if (!known) key = "chhat";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintTrail(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#chhat").slice(1)); }

  buildTrail();
  buildSkyline();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.CHHAT_CONFIG || {};
  var who = C.hisName ? "A photo of " + C.hisName : "";
  window.ekPhotoAfter("chhatLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
