// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.BRO_CONFIG;

  var SCENES = [
    { key: "toss",       word: "Scoreboard" },
    { key: "highlights", word: "Highlights" },
    { key: "record",     word: "Record" },
    { key: "award",      word: "Award" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { toss: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{bro\}/g, CONFIG.broName)
      .replace(/\{you\}/g, CONFIG.yourName);
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        s = s.replace(new RegExp("\\{" + k + "\\}", "g"), extra[k]);
      });
    }
    return s;
  }

  function put(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(v);
  }

  /* ---------- Bar + toran ---------- */
  function buildBar() {
    var host = document.getElementById("bar");
    var nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Innings");
    nav.style.display = "contents";

    SCENES.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "over";
      a.href = "#" + s.key;
      a.dataset.key = s.key;

      var ball = document.createElement("span");
      ball.className = "over-ball";
      ball.setAttribute("aria-hidden", "true");

      var word = document.createElement("span");
      word.className = "over-word";
      word.textContent = s.word;

      a.appendChild(ball);
      a.appendChild(word);
      nav.appendChild(a);
    });

    host.appendChild(nav);
  }

  function buildToran(n) {
    var host = document.getElementById("toran");
    for (var i = 0; i < n; i++) host.appendChild(document.createElement("i"));
  }

  function paintBar(current) {
    Array.prototype.forEach.call(document.querySelectorAll(".over"), function (o) {
      var k = o.dataset.key;
      o.classList.toggle("live", k === current);
      o.classList.toggle("done", k !== current && !!seen[k]);
      if (k === current) o.setAttribute("aria-current", "page");
      else o.removeAttribute("aria-current");
    });
  }

  /* ---------- Marigold petals ---------- */
  function petals(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#F5A524", "#FF7A3D", "#E8B4B8", "#FFD37A"];

    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "petal";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 55 + Math.random() * 170;
      p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      p.style.setProperty("--dy", (Math.sin(ang) * dist - 40) + "px");
      p.style.animationDelay = (Math.random() * 0.14) + "s";
      document.body.appendChild(p);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(p), 2000);
    }
  }

  /* ---------- Toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = fill(msg);
    t.classList.add("up");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { t.classList.remove("up"); }, 1800);
  }

  /* ---------- Scene 1 ---------- */
  put("coverTitle", CONFIG.cover.title);
  put("coverHindi", CONFIG.cover.hindi);
  put("lblStriker", CONFIG.cover.striker);
  put("valStriker", "{bro}");
  put("lblMatch", CONFIG.cover.matchLabel);
  put("valMatch", CONFIG.cover.matchValue);
  put("boardStatus", CONFIG.cover.status);
  put("boardNote", CONFIG.cover.note);
  put("coverLede", CONFIG.cover.lede);
  put("coverCta", CONFIG.cover.cta);

  /* ---------- Scene 2: highlights ---------- */
  put("hlTitle", CONFIG.highlights.title);
  put("hlIntro", CONFIG.highlights.intro);
  put("hlCta", CONFIG.highlights.cta);

  var played = 0;
  var totalHl = CONFIG.highlights.items.length;

  function paintRuns() {
    document.getElementById("hlRuns").textContent =
      played + " / " + totalHl + " " + fill(CONFIG.highlights.runsLabel);
  }

  (function buildHighlights() {
    var host = document.getElementById("highlights");

    CONFIG.highlights.items.forEach(function (item) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hl";
      b.setAttribute("aria-expanded", "false");

      var what = document.createElement("span");
      what.className = "hl-what";
      what.textContent = fill(item.what);

      var tap = document.createElement("span");
      tap.className = "hl-tap";
      tap.textContent = CONFIG.highlights.tap;

      var say = document.createElement("span");
      say.className = "hl-say";
      say.textContent = fill(item.say);

      var appeal = document.createElement("span");
      appeal.className = "appeal";
      appeal.textContent = item.appeal;
      appeal.setAttribute("aria-hidden", "true");

      b.appendChild(what);
      b.appendChild(tap);
      b.appendChild(say);
      b.appendChild(appeal);

      b.addEventListener("click", function () {
        if (b.classList.contains("played")) return;
        b.classList.add("played");
        b.setAttribute("aria-expanded", "true");
        played++;
        paintRuns();
        toast(CONFIG.highlights.toast);
        petals(appeal, 9);
      });

      host.appendChild(b);
    });

    paintRuns();
  })();

  /* ---------- Scene 3: the record ---------- */
  put("recTitle", CONFIG.record.title);
  put("recIntro", CONFIG.record.intro);
  put("teamA", CONFIG.record.teamA);
  put("teamB", CONFIG.record.teamB);
  put("playBtn", CONFIG.record.play);
  put("recCta", CONFIG.record.cta);

  (function buildOvers() {
    var host = document.getElementById("overs");

    CONFIG.record.rows.forEach(function (r) {
      var row = document.createElement("div");
      row.className = "ov";

      var what = document.createElement("div");
      what.className = "ov-what";
      what.textContent = fill(r.what);

      var line = document.createElement("div");
      line.className = "ov-line";

      var win = document.createElement("span");
      win.className = "ov-winner";
      win.textContent = fill(r.winner) + " — ";

      var txt = document.createElement("span");
      txt.textContent = fill(r.line);

      line.appendChild(win);
      line.appendChild(txt);
      row.appendChild(what);
      row.appendChild(line);
      host.appendChild(row);
    });
  })();

  document.getElementById("playBtn").addEventListener("click", function () {
    var rows = document.querySelectorAll(".ov");
    this.disabled = true;

    Array.prototype.forEach.call(rows, function (row, i) {
      window.setTimeout(function () {
        row.classList.add("called");
        if (i === rows.length - 1) petals(row, 18);
      }, REDUCED ? 0 : i * 430);
    });
  });

  /* ---------- Scene 4: the award ---------- */
  put("awardBand", CONFIG.award.band);
  put("speechHead", CONFIG.award.head);
  put("speechBody1", CONFIG.award.body1);
  put("speechBody2", CONFIG.award.body2);
  put("speechThread", CONFIG.award.thread);
  put("speechSignoff", CONFIG.award.signoff);
  put("speechHindi", CONFIG.award.hindi);
  put("clapBtn", CONFIG.award.clapButton);

  var claps = 0;
  document.getElementById("clapBtn").addEventListener("click", function () {
    claps++;
    var msg;
    if (claps === 1) msg = CONFIG.award.clapFirst;
    else if (claps >= 10) msg = CONFIG.award.clapLots;
    else msg = CONFIG.award.clapMore;
    document.getElementById("clapCount").textContent = fill(msg, { n: claps });
    petals(this, 14);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "toss";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#toss").slice(1)); }

  buildBar();
  // enough marigolds to string right across, whatever the screen
  buildToran(Math.ceil(window.innerWidth / 21) + 4);
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.BRO_CONFIG || {};
  var who = C.broName ? "A photo of " + C.broName : "";
  window.ekPhotoAfter("coverLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
