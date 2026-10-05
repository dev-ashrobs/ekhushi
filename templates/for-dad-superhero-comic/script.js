// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.DAD_CONFIG;

  var SCENES = [
    { key: "cover",  word: "The cover" },
    { key: "powers", word: "His powers" },
    { key: "card",   word: "Hero card" },
    { key: "real",   word: "Last page" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { cover: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{dad\}/g, CONFIG.dadName)
      .replace(/\{child\}/g, CONFIG.childName);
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

  /* ---------- Issue bar ---------- */
  function buildBunting(flags) {
    var host = document.getElementById("bunting");
    if (!host) return;
    for (var i = 0; i < flags; i++) host.appendChild(document.createElement("span"));
  }

  function buildBar() {
    var host = document.getElementById("issuebar");
    var nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Pages");
    nav.style.display = "contents";

    SCENES.forEach(function (s, i) {
      var a = document.createElement("a");
      a.className = "chip";
      a.href = "#" + s.key;
      a.dataset.key = s.key;

      var no = document.createElement("span");
      no.className = "chip-no";
      no.textContent = i + 1;
      no.setAttribute("aria-hidden", "true");

      var word = document.createElement("span");
      word.className = "chip-word";
      word.textContent = s.word;

      a.appendChild(no);
      a.appendChild(word);
      nav.appendChild(a);
    });

    host.appendChild(nav);
  }

  function paintBar(current) {
    Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) {
      var k = c.dataset.key;
      c.classList.toggle("here", k === current);
      c.classList.toggle("done", k !== current && !!seen[k]);
      if (k === current) c.setAttribute("aria-current", "page");
      else c.removeAttribute("aria-current");
    });
  }

  /* ---------- Star burst ---------- */
  function stars(from, count, party) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var glyphs = party ? ["🎂", "🎉", "★", "✦"] : ["★", "✦", "✷", "✸"];
    var colors = ["#C4241C", "#1D4E9B", "#F2B01E"];

    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "star";
      s.textContent = glyphs[i % glyphs.length];
      s.style.left = cx + "px";
      s.style.top = cy + "px";
      s.style.color = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 60 + Math.random() * 170;
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", (Math.sin(ang) * dist - 40) + "px");
      s.style.setProperty("--rot", (Math.random() * 540 - 270) + "deg");
      s.style.animationDelay = (Math.random() * 0.15) + "s";
      document.body.appendChild(s);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(s), 1900);
    }
  }

  /* ---------- Scene 1 ---------- */
  put("issueFlag", CONFIG.cover.flag);
  put("priceBox", CONFIG.cover.priceBox);
  put("coverTitle", CONFIG.cover.title);
  put("coverSplash", CONFIG.cover.splash);
  put("coverLede", CONFIG.cover.lede);
  put("coverSigned", CONFIG.cover.signed);
  put("coverCta", CONFIG.cover.cta);

  /* ---------- Scene 2: powers ---------- */
  put("powTitle", CONFIG.powers.title);
  put("powIntro", CONFIG.powers.intro);
  put("powCta", CONFIG.powers.cta);

  var revealed = 0;
  var totalPowers = CONFIG.powers.items.length;

  function paintTally() {
    document.getElementById("powTally").textContent =
      revealed + " of " + totalPowers + " powers revealed";
  }

  (function buildPowers() {
    var host = document.getElementById("powers");

    CONFIG.powers.items.forEach(function (item) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "power";
      b.setAttribute("aria-expanded", "false");

      var icon = document.createElement("span");
      icon.className = "power-icon";
      icon.textContent = item.icon;
      icon.setAttribute("aria-hidden", "true");

      var name = document.createElement("h3");
      name.textContent = fill(item.name);

      var tap = document.createElement("span");
      tap.className = "power-tap";
      tap.textContent = CONFIG.powers.tap;

      var say = document.createElement("span");
      say.className = "power-say";
      say.textContent = fill(item.say);

      var boom = document.createElement("span");
      boom.className = "boom";
      boom.textContent = item.boom;
      boom.setAttribute("aria-hidden", "true");

      b.appendChild(icon);
      b.appendChild(name);
      b.appendChild(tap);
      b.appendChild(say);
      b.appendChild(boom);

      b.addEventListener("click", function () {
        if (b.classList.contains("on-panel")) return;
        b.classList.add("on-panel");
        b.setAttribute("aria-expanded", "true");
        revealed++;
        paintTally();
        stars(boom, 9);
      });

      host.appendChild(b);
    });

    paintTally();
  })();

  /* ---------- Scene 3: hero card ---------- */
  put("cardTitle", CONFIG.card.title);
  put("cardIntro", CONFIG.card.intro);
  put("cardBand", CONFIG.card.band);
  put("levelBand", CONFIG.card.levelUp);
  put("cardCta", CONFIG.card.cta);

  var statsBuilt = false;

  function buildStats() {
    var host = document.getElementById("stats");
    host.innerHTML = "";

    CONFIG.card.stats.forEach(function (s) {
      var wrap = document.createElement("div");
      wrap.className = "stat";

      var top = document.createElement("div");
      top.className = "stat-top";

      var name = document.createElement("span");
      name.className = "stat-name";
      name.textContent = fill(s.name);

      var score = document.createElement("span");
      score.className = "stat-score";
      score.textContent = s.score;

      top.appendChild(name);
      top.appendChild(score);

      var meter = document.createElement("div");
      meter.className = "meter";
      meter.setAttribute("role", "img");
      meter.setAttribute("aria-label", fill(s.name) + ": " + s.score);

      var fillBar = document.createElement("div");
      fillBar.className = "meter-fill" + (s.gold ? " gold" : "");
      meter.appendChild(fillBar);

      wrap.appendChild(top);
      wrap.appendChild(meter);
      host.appendChild(wrap);

      // let the bars run up once the card is on screen
      window.setTimeout(function () {
        fillBar.style.width = Math.max(0, Math.min(100, s.pct)) + "%";
      }, REDUCED ? 0 : 120);
    });
  }

  /* ---------- Scene 4: the quiet page ---------- */
  put("realKicker", CONFIG.real.kicker);
  put("realBig", CONFIG.real.big);
  put("realBody1", CONFIG.real.body1);
  put("realBody2", CONFIG.real.body2);
  put("realSigned", CONFIG.real.signed);
  put("realCloser", CONFIG.real.closer);
  put("cheerBtn", CONFIG.real.cheerButton);

  var cheers = 0;
  document.getElementById("cheerBtn").addEventListener("click", function () {
    cheers++;
    var msg;
    if (cheers === 1) msg = CONFIG.real.cheerFirst;
    else if (cheers >= 10) msg = CONFIG.real.cheerLots;
    else msg = CONFIG.real.cheerMore;
    document.getElementById("cheerCount").textContent = fill(msg, { n: cheers });
    stars(this, 14, true);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "cover";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    if (key === "card" && !statsBuilt) { statsBuilt = true; buildStats(); }

    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#cover").slice(1)); }

  buildBar();
  buildBunting(22);
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.DAD_CONFIG || {};
  var who = C.dadName ? "A photo of " + C.dadName : "";
  window.ekPhotoAfter("coverLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
