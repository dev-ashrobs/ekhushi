// Scene routing, the countdown and the wishes.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.DUSSEHRA_CONFIG;

  var SCENES = [
    { key: "dussehra", word: "Shubhkamnayein" },
    { key: "wishes",   word: "Sandesh" },
    { key: "katha",    word: "Katha" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { dussehra: true };

  /* No {to} here, unlike the other designs: this greeting is not addressed
     to anybody. The catch-all on the end means a {to} left in a config by
     mistake comes out as nothing rather than as the literal braces. */
  function fill(s) {
    return String(s || "")
      .replace(/\{from\}/g, CONFIG.fromName || "")
      .replace(/\{\w+\}/g, "");
  }

  function put(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(v);
  }

  /* ---------- pictures, and what happens when one does not load ----------
     Every picture in this design has a drawing behind it. `imgId` is the
     picture the design ships, `svgSel` the drawing that stands in for it,
     and `override` an optional licensed picture supplied by one gift.

     The already-broken case matters as much as the error event: a file that
     failed earlier in the session is `complete` with a zero naturalWidth and
     will never fire `error` again, so that is checked directly. */
  function swapArt(imgId, svgSel, override, altText) {
    var img = document.getElementById(imgId);
    var svg = document.querySelector(svgSel);

    /* setAttribute, not `.hidden`. The drawings are <svg>, and an SVGElement
       has no `hidden` IDL property — assigning to it sets a meaningless
       expando and leaves the attribute exactly where it was, so the drawing
       stays invisible and the page shows nothing at all. */
    function draw(on) {
      if (!svg) return;
      if (on) svg.removeAttribute("hidden");
      else svg.setAttribute("hidden", "");
    }

    if (!img) {
      draw(true);
      return;
    }

    var url = typeof override === "string" ? override.trim() : "";
    if (url) img.src = url;
    if (altText) img.alt = altText;

    function toDrawing() {
      if (img.parentNode) img.parentNode.removeChild(img);
      draw(true);
    }

    img.addEventListener("error", toDrawing);
    if (img.complete && img.naturalWidth === 0) toDrawing();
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

  /* ---------- the toran across the top ---------- */
  (function buildToran() {
    var host = document.getElementById("torans");
    if (!host) return;
    // Enough swags to cross any screen; the row is centred and clipped.
    for (var s = 0; s < 14; s++) {
      var swag = document.createElement("span");
      swag.className = "swag";
      for (var i = 0; i < 9; i++) {
        var t = i / 8;                       // 0 → 1 across the swag
        var dip = Math.sin(t * Math.PI) * 13; // the curve of a hanging string
        var f = document.createElement("i");
        f.style.left = (t * 66) + "px";
        f.style.top = (2 + dip) + "px";
        swag.appendChild(f);
        if (i % 2 === 1) {
          var leaf = document.createElement("b");
          leaf.style.left = (t * 66) + "px";
          leaf.style.top = (10 + dip) + "px";
          leaf.style.transform = "rotate(" + ((t - 0.5) * 36) + "deg)";
          swag.appendChild(leaf);
        }
      }
      host.appendChild(swag);
    }
  })();

  /* ---------- page 1: the greeting ---------- */
  put("dKicker", CONFIG.cover.kicker);
  put("dTitle", CONFIG.cover.title);
  put("dLede", CONFIG.cover.lede);
  put("dSigned", CONFIG.cover.signed);
  put("dCta", CONFIG.cover.cta);
  put("countFor", CONFIG.cover.countFor);
  put("countDone", CONFIG.cover.countDone);

  /* The picture on the opening screen.
     The design ships one in the markup. A gift may override it with a
     licensed picture of its own by setting heroImage in config.js. Either
     way, if the file does not arrive the drawn bow takes its place, so a
     dead image never leaves a hole where the greeting was. */
  swapArt("dHero", ".bow", CONFIG.heroImage, fill(CONFIG.cover.title));

  /* ---------- the countdown ----------
     Rebuilt every second from the date in config.js. Once the day itself
     arrives it stops counting and says so, rather than running negative. */
  (function countdown() {
    var box = document.getElementById("count");
    var done = document.getElementById("countDone");
    var when = Date.parse(CONFIG.cover.festivalAt);
    if (!box || !done || isNaN(when)) return;

    var cells = { d: document.getElementById("cD"), h: document.getElementById("cH"),
                  m: document.getElementById("cM"), s: document.getElementById("cS") };
    var labels = CONFIG.cover.countLabels || {};
    ["d", "h", "m", "s"].forEach(function (k) {
      var el = document.getElementById("c" + k.toUpperCase() + "L");
      if (el && labels[k]) el.textContent = labels[k];
    });

    function tick() {
      var left = when - Date.now();
      if (left <= 0) {
        box.hidden = true;
        done.hidden = false;
        return; // nothing more to count
      }
      var sec = Math.floor(left / 1000);
      cells.d.textContent = String(Math.floor(sec / 86400));
      cells.h.textContent = String(Math.floor(sec / 3600) % 24);
      cells.m.textContent = String(Math.floor(sec / 60) % 60);
      cells.s.textContent = String(sec % 60);
      window.setTimeout(tick, 1000);
    }
    tick();
  })();

  /* ---------- page 2: the wishes ---------- */
  put("wKicker", CONFIG.wishes.kicker);
  put("wTitle", CONFIG.wishes.title);
  put("wIntro", CONFIG.wishes.intro);
  put("wCta", CONFIG.wishes.cta);
  put("wFromLabel", CONFIG.wishes.fromLabel);
  put("wFromName", CONFIG.fromName);

  (function buildWishes() {
    var host = document.getElementById("wishes");
    if (!host) return;
    (CONFIG.wishes.items || []).forEach(function (item) {
      var p = document.createElement("p");
      p.className = "wish";
      p.textContent = fill(item.text);
      host.appendChild(p);
    });
  })();

  /* ---------- page 3: why the day is kept ---------- */
  put("kKicker", CONFIG.katha.kicker);
  put("kTitle", CONFIG.katha.title);
  put("kBody1", CONFIG.katha.body1);
  put("kBody2", CONFIG.katha.body2);
  put("kDarshanNote", CONFIG.katha.darshanNote);

  (function darshan() {
    var link = document.getElementById("kDarshan");
    if (!link) return;
    var url = typeof CONFIG.katha.darshanUrl === "string" ? CONFIG.katha.darshanUrl.trim() : "";
    /* A link to the real darshan rather than a picture of it: the stream
       belongs to whoever runs it, and a link is always current. Only
       http(s) is accepted, so a hand-edited config cannot smuggle in a
       javascript: URL. */
    if (!/^https?:\/\//i.test(url)) { link.hidden = true; return; }
    link.href = url;
    link.textContent = fill(CONFIG.katha.darshanCta);
  })();

  /* The temple picture, same arrangement as the opening screen. */
  swapArt("kMandir", ".mandir", CONFIG.darshanImage, fill(CONFIG.katha.title));

  /* ---------- routing ---------- */
  function show(key) {
    var known = SCENES.some(function (s) { return s.key === key; });
    if (!known) key = "dussehra";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintTrail(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#dussehra").slice(1)); }

  buildTrail();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   On this design the photograph is the sender's own, and it sits under the
   wishes rather than on the opening screen — so the person reading knows
   who the greeting came from.                                            */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.DUSSEHRA_CONFIG || {};
  var who = C.fromName ? "A photo of " + C.fromName : "";
  window.ekPhotoAfter("wFromLabel", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
