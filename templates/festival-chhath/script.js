// Scene routing, the four-day clock and the ritual pages.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.CHHATH_CONFIG || {};
  var SCHEDULE = CONFIG.schedule || {};
  var DAYS = SCHEDULE.days || [];

  var SCENES = [
    { key: "chhath", word: "Shubhkamnayein" },
    { key: "wishes", word: "Sandesh" },
    { key: "d1", word: "Din 1" },
    { key: "d2", word: "Din 2" },
    { key: "d3", word: "Din 3" },
    { key: "d4", word: "Din 4" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { chhath: true };

  /* No {to} here, unlike most designs in this catalogue: Chhath wishes are
     not addressed to anybody. The catch-all on the end means a {to} left in
     a config by mistake comes out as nothing rather than as literal braces. */
  function fill(s, extra) {
    var out = String(s == null ? "" : s).replace(/\{from\}/g, CONFIG.fromName || "");
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        out = out.replace(new RegExp("\\{" + k + "\\}", "g"), extra[k]);
      });
    }
    return out.replace(/\{\w+\}/g, "");
  }

  function put(id, v, extra) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(v, extra);
  }

  /* ---------- the picture, and what happens when it does not load ----------
     The greeting ships one picture and has a drawing behind it. `override`
     is an optional licensed picture supplied by one gift.

     The already-broken case matters as much as the error event: a file that
     failed earlier in the session is `complete` with a zero naturalWidth and
     will never fire `error` again, so that is checked directly. */
  function swapArt(imgId, svgSel, override, altText) {
    var img = document.getElementById(imgId);
    var svg = document.querySelector(svgSel);

    /* setAttribute, not `.hidden`. The drawing is an <svg>, and SVGElement
       has no `hidden` IDL property — assigning to it sets a meaningless
       expando and leaves the attribute exactly where it was, so the drawing
       stays invisible and the screen shows nothing at all. */
    function draw(on) {
      if (!svg) return;
      if (on) svg.removeAttribute("hidden");
      else svg.setAttribute("hidden", "");
    }

    if (!img) { draw(true); return; }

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
    if (!host) return;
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

  /* ---------- screen 1: the greeting ---------- */
  put("cKicker", CONFIG.cover && CONFIG.cover.kicker);
  put("cTitle", CONFIG.cover && CONFIG.cover.title);
  put("cLede", CONFIG.cover && CONFIG.cover.lede);
  put("cSigned", CONFIG.cover && CONFIG.cover.signed);
  put("cCta", CONFIG.cover && CONFIG.cover.cta);
  put("countDone", CONFIG.cover && CONFIG.cover.countDone);

  swapArt("cHero", ".art-hero", CONFIG.heroImage, fill(CONFIG.cover && CONFIG.cover.title));

  /* ---------- the four-day clock ----------
     Chhath is four rituals across four days, not one date, and a greeting
     sent before it starts is still being opened while it runs. So this
     counts to whichever ritual has not happened yet and says which one it
     is — "Nahay Khay tak", then "Aaj — Kharna", and so on — instead of
     counting to day one and then sitting dead for three days.

     Everything is read off `schedule` in config.js. Change the dates there
     and this follows. */
  (function clock() {
    var box = document.getElementById("count");
    var done = document.getElementById("countDone");
    var forLine = document.getElementById("clockFor");
    var rail = document.getElementById("rail");
    if (!box || !done || !forLine) return;

    var cells = {
      d: document.getElementById("cD"), h: document.getElementById("cH"),
      m: document.getElementById("cM"), s: document.getElementById("cS")
    };
    var labels = (CONFIG.cover && CONFIG.cover.countLabels) || {};
    ["d", "h", "m", "s"].forEach(function (k) {
      var el = document.getElementById("c" + k.toUpperCase() + "L");
      if (el && labels[k]) el.textContent = labels[k];
    });

    /* The milestones, in order, with anything unparseable dropped rather
       than left to produce NaN days. */
    var marks = DAYS.map(function (d) {
      return { at: Date.parse(d.at), name: d.name, key: d.key };
    }).filter(function (m) { return !isNaN(m.at); });
    var endsAt = Date.parse(SCHEDULE.endsAt);
    if (isNaN(endsAt)) endsAt = marks.length ? marks[marks.length - 1].at : NaN;

    if (!marks.length) { box.hidden = true; return; }

    /* The rail of four names under the digits. Built once; only the classes
       change as the festival moves. */
    var pills = [];
    if (rail) {
      marks.forEach(function (m) {
        var li = document.createElement("li");
        li.textContent = m.name;
        rail.appendChild(li);
        pills.push(li);
      });
    }

    /* Is this moment the same CALENDAR DAY in India as that one? The whole
       point of the festival is which day it is, and the person opening the
       link may be in another timezone — a cousin in Dubai must not be told
       Kharna is tomorrow when in Patna it is tonight. Asia/Kolkata is
       named explicitly for that reason, and 'en-CA' is used only because
       it formats as YYYY-MM-DD. */
    function istDay(ms) {
      try {
        return new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      } catch (e) {
        return null; // no Intl timezone support: fall back to never saying "Aaj"
      }
    }

    function paintRail(idx) {
      pills.forEach(function (li, i) {
        li.classList.toggle("done", idx < 0 || i < idx);
        li.classList.toggle("now", i === idx);
      });
    }

    function tick() {
      var now = Date.now();

      var idx = -1;
      for (var i = 0; i < marks.length; i++) {
        if (marks[i].at > now) { idx = i; break; }
      }

      if (idx === -1) {
        /* Every ritual has happened. Either the last morning is still
           running, or the festival is over for the year. */
        box.hidden = true;
        paintRail(now < endsAt ? marks.length - 1 : -1);
        if (now < endsAt) {
          done.hidden = true;
          forLine.textContent = fill(SCHEDULE.todayLabel, { name: marks[marks.length - 1].name });
          forLine.classList.add("today");
        } else {
          done.hidden = false;
          forLine.textContent = "";
          forLine.classList.remove("today");
        }
        return; // nothing left to count
      }

      var next = marks[idx];
      paintRail(idx);
      done.hidden = true;
      box.hidden = false;

      var today = istDay(now) && istDay(now) === istDay(next.at);
      forLine.textContent = today
        ? fill(SCHEDULE.todayLabel, { name: next.name })
        : fill(SCHEDULE.nextLabel, { name: next.name });
      forLine.classList.toggle("today", !!today);

      var sec = Math.floor((next.at - now) / 1000);
      cells.d.textContent = String(Math.floor(sec / 86400));
      cells.h.textContent = String(Math.floor(sec / 3600) % 24);
      cells.m.textContent = String(Math.floor(sec / 60) % 60);
      cells.s.textContent = String(sec % 60);
      window.setTimeout(tick, 1000);
    }

    /* Before anything has started the line reads "Chhath shuru hone mein",
       which is friendlier than naming a ritual nobody has heard of. The
       first tick replaces it the moment the first day is in sight. */
    forLine.textContent = fill(CONFIG.cover && CONFIG.cover.countBefore);
    tick();
  })();

  /* ---------- screen 2: the wishes ---------- */
  put("wKicker", CONFIG.wishes && CONFIG.wishes.kicker);
  put("wTitle", CONFIG.wishes && CONFIG.wishes.title);
  put("wIntro", CONFIG.wishes && CONFIG.wishes.intro);
  put("wCta", CONFIG.wishes && CONFIG.wishes.cta);
  put("wFromLabel", CONFIG.wishes && CONFIG.wishes.fromLabel);
  put("wFromName", CONFIG.fromName);

  (function buildWishes() {
    var host = document.getElementById("wishes");
    if (!host) return;
    ((CONFIG.wishes && CONFIG.wishes.items) || []).forEach(function (item) {
      var p = document.createElement("p");
      p.className = "wish";
      p.textContent = fill(item.text);
      host.appendChild(p);
    });
  })();

  /* ---------- screens 3-6: one per ritual day ----------
     Four screens with the same shape. The markup for each is in index.html
     with its own drawing; everything written on it comes from here, so the
     dates and the words are edited in one file. */
  (function buildDays() {
    var D = CONFIG.days || {};
    DAYS.forEach(function (day, i) {
      var k = day.key || ("d" + (i + 1));
      put(k + "Kicker", D.kicker);
      put(k + "N", day.n);
      put(k + "Title", day.title || day.name);
      put(k + "Date", day.date);
      put(k + "Sub", day.sub);
      put(k + "Body1", day.body1);
      put(k + "Body2", day.body2);

      var chips = document.getElementById(k + "Chips");
      if (chips) {
        (day.chips || []).forEach(function (c) {
          var li = document.createElement("li");
          li.textContent = fill(c);
          chips.appendChild(li);
        });
      }

      /* The first day goes back to the wishes rather than to a day before
         it, and the last one offers the start instead of a day after. */
      var prev = document.getElementById(k + "Prev");
      if (prev) prev.textContent = fill(i === 0 ? D.backToWishes : D.prev);
      var next = document.getElementById(k + "Next");
      if (next) next.textContent = fill(D.next);
    });

    var restart = document.getElementById("d4Restart");
    if (restart) restart.textContent = fill(D.restart);
    put("dCloser", D.closer);
    put("dTimeNote", D.offeringNote);
  })();

  /* ---------- routing ---------- */
  function show(key) {
    var known = SCENES.some(function (s) { return s.key === key; });
    if (!known) key = "chhath";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    var el = document.getElementById("scene-" + key);
    if (el) el.classList.add("on");

    seen[key] = true;
    paintTrail(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#chhath").slice(1)); }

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
  var C = window.CHHATH_CONFIG || {};
  var who = C.fromName ? "A photo of " + C.fromName : "";
  window.ekPhotoAfter("wFromLabel", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
