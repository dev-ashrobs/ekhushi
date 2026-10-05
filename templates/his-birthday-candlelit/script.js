// Scene routing, the reasons deck, the cake and the gift.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.MICROSITE_CONFIG;

  var SCENES = [
    { key: "cover",   label: "Start" },
    { key: "reasons", label: "Reasons" },
    { key: "cake",    label: "Cake" },
    { key: "gift",    label: "Gift" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { cover: true };

  function fill(str) {
    return String(str || "")
      .replace(/\{him\}/g, CONFIG.hisName)
      .replace(/\{her\}/g, CONFIG.herName);
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(value);
  }

  /* ---------- Progress rail ---------- */
  function buildRail() {
    var rail = document.getElementById("rail");
    var nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Progress");
    nav.style.display = "contents";

    SCENES.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "rail-step";
      a.href = "#" + s.key;
      a.dataset.key = s.key;

      var bulb = document.createElement("span");
      bulb.className = "rail-bulb";
      bulb.setAttribute("aria-hidden", "true");

      var label = document.createElement("span");
      label.className = "rail-label";
      label.textContent = s.label;

      a.appendChild(bulb);
      a.appendChild(label);
      nav.appendChild(a);
    });

    rail.appendChild(nav);
  }

  function paintRail(current) {
    var steps = document.querySelectorAll(".rail-step");
    Array.prototype.forEach.call(steps, function (step) {
      var key = step.dataset.key;
      step.classList.toggle("here", key === current);
      step.classList.toggle("done", key !== current && !!seen[key]);
      if (key === current) {
        step.setAttribute("aria-current", "page");
      } else {
        step.removeAttribute("aria-current");
      }
    });
  }

  /* ---------- Ambient embers ---------- */
  function seedEmbers() {
    if (REDUCED) return;
    var box = document.getElementById("embers");
    for (var i = 0; i < 16; i++) {
      var m = document.createElement("span");
      m.className = "mote";
      m.style.left = (Math.random() * 100) + "vw";
      m.style.animationDuration = (14 + Math.random() * 16) + "s";
      m.style.animationDelay = (-Math.random() * 20) + "s";
      m.style.opacity = 0.25 + Math.random() * 0.4;
      box.appendChild(m);
    }
  }

  /* ---------- Spark burst ---------- */
  function sparks(originEl, count) {
    if (REDUCED || !originEl) return;
    var box = originEl.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#FFB454", "#F08A3C", "#C9A227", "#F4EDE2"];

    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "spark";
      s.style.left = cx + "px";
      s.style.top = cy + "px";
      s.style.background = colors[i % colors.length];
      var angle = Math.random() * Math.PI * 2;
      var dist = 70 + Math.random() * 190;
      s.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      s.style.setProperty("--dy", (Math.sin(angle) * dist - 60) + "px");
      s.style.animationDelay = (Math.random() * 0.18) + "s";
      document.body.appendChild(s);
      window.setTimeout(function (node) {
        return function () { node.remove(); };
      }(s), 1900);
    }
  }

  /* ---------- Scene 1 ---------- */
  setText("coverEyebrow", CONFIG.cover.eyebrow);
  setText("coverTitle", CONFIG.cover.title);
  setText("coverLede", CONFIG.cover.lede);
  setText("coverSign", CONFIG.cover.signature);
  setText("coverCta", CONFIG.cover.cta);

  /* ---------- Scene 2: reasons ---------- */
  setText("reasonsTitle", CONFIG.reasons.title);
  setText("reasonsIntro", CONFIG.reasons.intro);
  setText("reasonsCta", CONFIG.reasons.cta);

  var litCount = 0;
  var totalReasons = CONFIG.reasons.items.length;

  function paintTally() {
    document.getElementById("tally").textContent =
      litCount + " / " + totalReasons + " lit";
  }

  (function buildDeck() {
    var deck = document.getElementById("deck");

    CONFIG.reasons.items.forEach(function (item, i) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "reason";
      card.setAttribute("aria-expanded", "false");

      var bulb = document.createElement("span");
      bulb.className = "reason-bulb";
      bulb.setAttribute("aria-hidden", "true");

      var no = document.createElement("span");
      no.className = "reason-no";
      no.textContent = "REASON " + String(i + 1).padStart(2, "0");

      var teaser = document.createElement("span");
      teaser.className = "reason-teaser";
      teaser.textContent = fill(item.teaser);

      var text = document.createElement("span");
      text.className = "reason-text";
      text.textContent = fill(item.text);

      card.appendChild(bulb);
      card.appendChild(no);
      card.appendChild(teaser);
      card.appendChild(text);

      card.addEventListener("click", function () {
        if (card.classList.contains("lit")) return;
        card.classList.add("lit");
        card.setAttribute("aria-expanded", "true");
        litCount++;
        paintTally();
        sparks(bulb, 8);
      });

      deck.appendChild(card);
    });

    paintTally();
  })();

  /* ---------- Scene 3: cake ---------- */
  setText("cakeTitle", CONFIG.cake.title);
  setText("cakeIntro", CONFIG.cake.intro);
  setText("wishText", CONFIG.cake.wish);
  setText("cakeCta", CONFIG.cake.cta);

  (function buildCake() {
    var row = document.getElementById("candleRow");
    var counter = document.getElementById("counter");
    var total = Math.min(Math.max(parseInt(CONFIG.cake.candles, 10) || 5, 1), 8);
    var out = 0;

    function paintCounter() {
      if (out === 0) counter.textContent = total + " candles still lit";
      else if (out < total) counter.textContent = (total - out) + " to go";
      else counter.textContent = "All out — wish made ✨";
    }

    for (var i = 0; i < total; i++) {
      (function (index) {
        var c = document.createElement("button");
        c.type = "button";
        c.className = "candle";
        c.setAttribute("aria-label", "Blow out candle " + (index + 1));

        var smoke = document.createElement("span");
        smoke.className = "smoke";
        smoke.setAttribute("aria-hidden", "true");
        smoke.textContent = "〰";

        var flame = document.createElement("span");
        flame.className = "flame";
        flame.setAttribute("aria-hidden", "true");

        var wick = document.createElement("span");
        wick.className = "wick";
        wick.setAttribute("aria-hidden", "true");

        var stick = document.createElement("span");
        stick.className = "stick";
        stick.setAttribute("aria-hidden", "true");

        c.appendChild(smoke);
        c.appendChild(flame);
        c.appendChild(wick);
        c.appendChild(stick);

        c.addEventListener("click", function () {
          if (c.classList.contains("out")) return;
          c.classList.add("out");
          c.setAttribute("aria-label", "Candle " + (index + 1) + " is out");
          out++;
          paintCounter();

          if (out === total) {
            var glow = document.getElementById("glow");
            glow.classList.add("dimmed");
            window.setTimeout(function () {
              glow.classList.remove("dimmed");
              document.getElementById("wishBlock").hidden = false;
              sparks(document.querySelector(".cake"), 44);
            }, 700);
          }
        });

        row.appendChild(c);
      })(i);
    }

    paintCounter();
  })();

  /* ---------- Scene 4: gift ---------- */
  setText("giftTitle", CONFIG.gift.title);
  setText("giftIntro", CONFIG.gift.intro);
  setText("unwrapBtn", CONFIG.gift.button);
  setText("letterBody", CONFIG.gift.letter);
  setText("letterSign", CONFIG.gift.signature);

  document.getElementById("unwrapBtn").addEventListener("click", function () {
    var parcel = document.getElementById("parcel");
    var letter = document.getElementById("letter");
    if (parcel.classList.contains("open")) return;

    parcel.classList.add("open");
    letter.classList.add("open");
    this.hidden = true;
    sparks(parcel, 40);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    var known = SCENES.some(function (s) { return s.key === key; });
    if (!known) key = "cover";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintRail(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() {
    show((location.hash || "#cover").slice(1));
  }

  buildRail();
  seedEmbers();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.MICROSITE_CONFIG || {};
  var who = C.hisName ? "A photo of " + C.hisName : "";
  window.ekPhotoAfter("coverLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
