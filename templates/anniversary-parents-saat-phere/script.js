// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.ANNIV_CONFIG;

  var SCENES = [
    { key: "card",   word: "The invitation" },
    { key: "phere",  word: "Seven vows" },
    { key: "works",  word: "How it works" },
    { key: "eighth", word: "The eighth" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { card: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{ma\}/g, CONFIG.maName)
      .replace(/\{papa\}/g, CONFIG.papaName)
      .replace(/\{child\}/g, CONFIG.childName)
      .replace(/\{years\}/g, CONFIG.years);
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

  /* ---------- Bar ---------- */
  function buildBar() {
    var host = document.getElementById("bar");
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

  function paintBar(current) {
    Array.prototype.forEach.call(document.querySelectorAll(".step"), function (s) {
      var k = s.dataset.key;
      s.classList.toggle("here", k === current);
      s.classList.toggle("done", k !== current && !!seen[k]);
      if (k === current) s.setAttribute("aria-current", "page");
      else s.removeAttribute("aria-current");
    });
  }

  /* ---------- Petals ---------- */
  function petals(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#D4A73C", "#C8232C", "#F0A020", "#E8A6B0"];

    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "petal";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 55 + Math.random() * 165;
      p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      p.style.setProperty("--dy", (Math.sin(ang) * dist + 45) + "px");
      p.style.setProperty("--rot", (Math.random() * 520 - 260) + "deg");
      p.style.animationDelay = (Math.random() * 0.2) + "s";
      document.body.appendChild(p);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(p), 2400);
    }
  }

  /* ---------- Scene 1 ---------- */
  put("inviteLabel", CONFIG.invite.label);
  put("inviteYears", "{years}");
  put("inviteYearsWord", CONFIG.invite.yearsWord);
  put("inviteNames", CONFIG.parentNames);
  put("inviteHindi", CONFIG.invite.hindi);
  put("inviteLede", CONFIG.invite.lede);
  put("inviteFrom", CONFIG.invite.from);
  put("inviteCta", CONFIG.invite.cta);

  /* ---------- Scene 2: the seven pheras, laid out in a circle ---------- */
  put("phereTitle", CONFIG.phere.title);
  put("phereIntro", CONFIG.phere.intro);
  put("vowKeptLabel", CONFIG.phere.keptLabel);
  put("phereCta", CONFIG.phere.cta);

  var vows = CONFIG.phere.vows;
  var lit = {};
  var litCount = 0;
  var current = 0;

  function paintFire() {
    var ratio = litCount / vows.length;
    var flame = document.getElementById("flame");
    var fire = document.getElementById("fire");
    flame.style.opacity = (0.35 + ratio * 0.65).toFixed(2);
    flame.style.transform = "scale(" + (0.8 + ratio * 0.5).toFixed(2) + ")";
    fire.style.boxShadow = "0 0 " + (12 + ratio * 46) + "px rgba(240, 160, 32, " + (0.2 + ratio * 0.45).toFixed(2) + ")";
    document.getElementById("fireCount").textContent =
      litCount + " / " + vows.length + " " + fill(CONFIG.phere.countLabel);
  }

  function showVow(i) {
    current = i;
    var v = vows[i];
    document.getElementById("vowNo").textContent =
      fill(CONFIG.phere.vowLabel) + " " + (i + 1);
    document.getElementById("vowPromise").textContent = fill(v.promise);
    document.getElementById("vowKept").textContent = fill(v.kept);

    Array.prototype.forEach.call(document.querySelectorAll(".phera"), function (b, k) {
      b.setAttribute("aria-current", k === i ? "true" : "false");
    });
  }

  (function buildMandap() {
    var host = document.getElementById("mandap");
    var n = vows.length;

    vows.forEach(function (v, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "phera";
      b.textContent = (i + 1);
      b.setAttribute("aria-label", fill(CONFIG.phere.vowLabel) + " " + (i + 1));

      // walk them round the fire, starting at the top
      var angle = (-Math.PI / 2) + (i * 2 * Math.PI / n);
      b.style.left = (50 + 42 * Math.cos(angle)) + "%";
      b.style.top = (50 + 42 * Math.sin(angle)) + "%";

      b.addEventListener("click", function () {
        if (!lit[i]) {
          lit[i] = true;
          litCount++;
          b.classList.add("lit");
          paintFire();
          petals(b, 7);
        }
        showVow(i);
      });

      host.appendChild(b);
    });

    // start on the first vow so the panel is never empty
    showVow(0);
    paintFire();
  })();

  /* ---------- Scene 3: how it actually works ---------- */
  put("worksTitle", CONFIG.works.title);
  put("worksIntro", CONFIG.works.intro);
  put("worksClosing", CONFIG.works.closing);
  put("worksCta", CONFIG.works.cta);

  var shownPairs = 0;
  var totalPairs = CONFIG.works.pairs.length;

  function paintPairs() {
    document.getElementById("pairsCount").textContent =
      shownPairs + " / " + totalPairs + " " + fill(CONFIG.works.countLabel);
    if (shownPairs === totalPairs) {
      document.getElementById("worksClosing").classList.add("shown");
    }
  }

  (function buildPairs() {
    var host = document.getElementById("pairs");

    CONFIG.works.pairs.forEach(function (pr) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pair";
      b.setAttribute("aria-expanded", "false");

      var a = document.createElement("span");
      a.className = "pair-side a";
      var aWho = document.createElement("span");
      aWho.className = "pair-who";
      aWho.textContent = CONFIG.maName;
      var aTxt = document.createElement("span");
      aTxt.textContent = fill(pr.a);
      var tap = document.createElement("span");
      tap.className = "pair-tap";
      tap.textContent = CONFIG.works.tap;
      a.appendChild(aWho); a.appendChild(aTxt); a.appendChild(tap);

      var knot = document.createElement("span");
      knot.className = "pair-knot";
      knot.textContent = "✦";
      knot.setAttribute("aria-hidden", "true");

      var c = document.createElement("span");
      c.className = "pair-side b";
      var cWho = document.createElement("span");
      cWho.className = "pair-who";
      cWho.textContent = CONFIG.papaName;
      var cTxt = document.createElement("span");
      cTxt.textContent = fill(pr.b);
      c.appendChild(cWho); c.appendChild(cTxt);

      b.appendChild(a);
      b.appendChild(knot);
      b.appendChild(c);

      b.addEventListener("click", function () {
        if (b.classList.contains("shown")) return;
        b.classList.add("shown");
        b.setAttribute("aria-expanded", "true");
        shownPairs++;
        paintPairs();
        petals(knot, 6);
      });

      host.appendChild(b);
    });

    paintPairs();
  })();

  /* ---------- Scene 4: the eighth vow ---------- */
  put("eighthTitle", CONFIG.eighth.title);
  put("eighthIntro", CONFIG.eighth.intro);
  put("letterHead", CONFIG.eighth.head);
  put("letterBody1", CONFIG.eighth.body1);
  put("letterBody2", CONFIG.eighth.body2);
  put("eighthHint", CONFIG.eighth.hint);
  put("eighthVow", CONFIG.eighth.vow);
  put("letterSignoff", CONFIG.eighth.signoff);
  put("letterHindi", CONFIG.eighth.hindi);
  put("blessBtn", CONFIG.eighth.blessButton);

  document.getElementById("eighthBox").addEventListener("click", function () {
    if (this.classList.contains("open")) return;
    this.classList.add("open");
    this.setAttribute("aria-expanded", "true");
    petals(this, 18);
  });

  var blessings = 0;
  document.getElementById("blessBtn").addEventListener("click", function () {
    blessings++;
    var msg;
    if (blessings === 1) msg = CONFIG.eighth.blessFirst;
    else if (blessings >= 10) msg = CONFIG.eighth.blessLots;
    else msg = CONFIG.eighth.blessMore;
    document.getElementById("blessCount").textContent = fill(msg, { n: blessings });
    petals(this, 14);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "card";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#card").slice(1)); }

  buildBar();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.ANNIV_CONFIG || {};
  var who = C.parentNames ? "A photo of " + C.parentNames : "";
  window.ekPhotoAfter("inviteLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
