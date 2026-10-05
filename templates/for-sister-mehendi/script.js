// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.SIS_CONFIG;

  var SCENES = [
    { key: "cone",   word: "The cone" },
    { key: "palm",   word: "The design" },
    { key: "colour", word: "The colour" },
    { key: "name",   word: "The name" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { cone: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{sis\}/g, CONFIG.sisName)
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
    var colors = ["#F2A93B", "#E86A8A", "#7FB069", "#C77B4A"];

    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "petal";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 55 + Math.random() * 160;
      p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      p.style.setProperty("--dy", (Math.sin(ang) * dist + 30) + "px");
      p.style.setProperty("--rot", (Math.random() * 480 - 240) + "deg");
      p.style.animationDelay = (Math.random() * 0.18) + "s";
      document.body.appendChild(p);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(p), 2200);
    }
  }

  /* ---------- Scene 1 ---------- */
  put("coneEyebrow", CONFIG.cone.eyebrow);
  put("coneTitle", CONFIG.cone.title);
  put("coneHindi", CONFIG.cone.hindi);
  put("coneLede", CONFIG.cone.lede);
  put("coneCta", CONFIG.cone.cta);

  /* ---------- Scene 2: the palm ---------- */
  put("palmTitle", CONFIG.palm.title);
  put("palmIntro", CONFIG.palm.intro);
  put("palmCta", CONFIG.palm.cta);

  var filled = 0;
  var totalMem = CONFIG.palm.items.length;

  function paintFill() {
    document.getElementById("fillCount").textContent =
      filled + " / " + totalMem + " " + fill(CONFIG.palm.countLabel);
  }

  function stainMotif(index) {
    var g = document.getElementById("motif-" + (index + 1));
    if (!g) return;
    Array.prototype.forEach.call(g.querySelectorAll(".motif"), function (el) {
      el.classList.add("stained");
    });
    Array.prototype.forEach.call(g.querySelectorAll(".motif-line"), function (el) {
      el.classList.add("stained");
    });
  }

  (function buildMemories() {
    var host = document.getElementById("memories");

    CONFIG.palm.items.forEach(function (item, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mem";
      b.setAttribute("aria-expanded", "false");

      var dot = document.createElement("span");
      dot.className = "mem-dot";
      dot.textContent = item.dot;
      dot.setAttribute("aria-hidden", "true");

      var body = document.createElement("span");
      body.className = "mem-body";

      var what = document.createElement("span");
      what.className = "mem-what";
      what.textContent = fill(item.what);

      var tap = document.createElement("span");
      tap.className = "mem-tap";
      tap.textContent = CONFIG.palm.tap;

      var say = document.createElement("span");
      say.className = "mem-say";
      say.textContent = fill(item.say);

      body.appendChild(what);
      body.appendChild(tap);
      body.appendChild(say);

      b.appendChild(dot);
      b.appendChild(body);

      b.addEventListener("click", function () {
        if (b.classList.contains("open")) return;
        b.classList.add("open");
        b.setAttribute("aria-expanded", "true");
        filled++;
        stainMotif(i);
        paintFill();
        petals(dot, 8);
      });

      host.appendChild(b);
    });

    paintFill();
  })();

  /* ---------- Scene 3: the colour ---------- */
  put("colTitle", CONFIG.colour.title);
  put("colIntro", CONFIG.colour.intro);
  put("darkenBtn", CONFIG.colour.button);
  put("colCta", CONFIG.colour.cta);

  var stage = 0;
  var stages = CONFIG.colour.stages;

  function paintStage() {
    var s = stages[stage];
    document.getElementById("swatch").style.background = s.colour;
    document.getElementById("swatchLine").textContent = fill(s.line);
  }

  (function buildThanks() {
    var host = document.getElementById("thanksList");
    var head = document.createElement("li");
    head.textContent = fill(CONFIG.colour.thanksHead);
    head.style.fontWeight = "700";
    host.appendChild(head);
    CONFIG.colour.thanks.forEach(function (line) {
      var li = document.createElement("li");
      li.textContent = fill(line);
      host.appendChild(li);
    });
  })();

  document.getElementById("darkenBtn").addEventListener("click", function () {
    if (stage >= stages.length - 1) return;
    stage++;
    paintStage();
    petals(document.getElementById("swatch"), 8);

    if (stage === stages.length - 1) {
      this.textContent = fill(CONFIG.colour.done);
      this.disabled = true;
      document.getElementById("thanksList").classList.add("shown");
    }
  });

  paintStage();

  /* ---------- Scene 4: the hidden name ---------- */
  put("nameTitle", CONFIG.name.title);
  put("nameIntro", CONFIG.name.intro);
  put("letterHead", CONFIG.name.head);
  put("letterBody1", CONFIG.name.body1);
  put("letterBody2", CONFIG.name.body2);
  put("nameHint", CONFIG.name.hint);
  put("theName", CONFIG.name.theName);
  put("nameNote", CONFIG.name.note);
  put("letterSignoff", CONFIG.name.signoff);
  put("letterHindi", CONFIG.name.hindi);
  put("diyaBtn", CONFIG.name.diyaButton);

  document.getElementById("nameFrame").addEventListener("click", function () {
    if (this.classList.contains("found")) return;
    this.classList.add("found");
    this.setAttribute("aria-expanded", "true");
    petals(this, 18);
  });

  var diyas = 0;
  document.getElementById("diyaBtn").addEventListener("click", function () {
    diyas++;
    var row = document.getElementById("diyaRow");
    if (diyas <= 12) {
      var d = document.createElement("span");
      d.className = "diya";
      d.textContent = "🪔";
      row.appendChild(d);
    }
    var msg;
    if (diyas === 1) msg = CONFIG.name.diyaFirst;
    else if (diyas >= 10) msg = CONFIG.name.diyaLots;
    else msg = CONFIG.name.diyaMore;
    document.getElementById("diyaCount").textContent = fill(msg, { n: diyas });
    petals(this, 10);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "cone";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#cone").slice(1)); }

  buildBar();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.SIS_CONFIG || {};
  var who = C.sisName ? "A photo of " + C.sisName : "";
  window.ekPhotoAfter("coneLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
