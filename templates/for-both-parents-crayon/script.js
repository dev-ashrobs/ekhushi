// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.PARENTS_CONFIG;

  var SCENES = [
    { key: "card",     word: "My card" },
    { key: "drawings", word: "My drawings" },
    { key: "coupons",  word: "My promises" },
    { key: "letter",   word: "My letter" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { card: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{parents\}/g, CONFIG.parents)
      .replace(/\{child\}/g, CONFIG.childName);
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        s = s.replace(new RegExp("\\{" + k + "\\}", "g"), extra[k]);
      });
    }
    return s;
  }

  function put(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(value);
  }

  /* ---------- Crayon drawings, drawn with simple shapes ---------- */
  var ART = {
    house:
      '<svg viewBox="0 0 320 200" role="img" aria-label="A crayon drawing of a house with three people outside">' +
        '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">' +
          '<circle cx="272" cy="38" r="20" fill="#F5B301" stroke="#F5B301"/>' +
          '<g stroke="#F5B301"><path d="M272 6v-6M272 82v6M304 38h6M234 38h-6M296 14l5-5M244 62l-5 5M296 62l5 5M244 14l-5-5"/></g>' +
          '<path d="M62 190V104h116v86" stroke="#1F5EA8"/>' +
          '<path d="M50 106l70-52 70 52" stroke="#C2381F"/>' +
          '<rect x="104" y="140" width="34" height="50" stroke="#6B3FB0"/>' +
          '<rect x="146" y="126" width="26" height="24" stroke="#237A48"/>' +
          '<path d="M14 190h292" stroke="#237A48"/>' +
          '<g stroke="#3A3226">' +
            '<circle cx="214" cy="132" r="11"/><path d="M214 143v26M214 150l-13 9M214 150l13 9M214 169l-9 20M214 169l9 20"/>' +
            '<circle cx="252" cy="130" r="12"/><path d="M252 142v28M252 150l-14 10M252 150l14 10M252 170l-10 20M252 170l10 20"/>' +
            '<circle cx="285" cy="146" r="8"/><path d="M285 154v18M285 159l-10 7M285 159l10 7M285 172l-7 15M285 172l7 15"/>' +
          '</g>' +
          '<path d="M232 120c6-10 18-4 10 6-4 5-10 9-10 9s-6-4-10-9c-8-10 4-16 10-6z" fill="#C2381F" stroke="#C2381F"/>' +
        '</g>' +
      '</svg>',

    park:
      '<svg viewBox="0 0 320 200" role="img" aria-label="A crayon drawing of two people at the park under a tree">' +
        '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">' +
          '<path d="M10 182h300" stroke="#237A48"/>' +
          '<path d="M64 182v-58" stroke="#8A5A2B" stroke-width="10"/>' +
          '<circle cx="64" cy="96" r="42" fill="#237A48" stroke="#237A48" opacity="0.85"/>' +
          '<g stroke="#3A3226">' +
            '<circle cx="176" cy="102" r="13"/><path d="M176 115v30M176 124l-16 10M176 124l20 6M176 145l-11 22M176 145l11 22"/>' +
            '<circle cx="228" cy="106" r="12"/><path d="M228 118v28M228 126l-32-2M228 126l15 11M228 146l-10 21M228 146l10 21"/>' +
          '</g>' +
          '<g stroke="#1F5EA8"><path d="M254 40c8-10 16-10 22 0M282 40c8-10 16-10 22 0M228 22c6-8 13-8 18 0"/></g>' +
          '<circle cx="120" cy="34" r="17" fill="#F5B301" stroke="#F5B301"/>' +
          '<path d="M148 178c14-16 34-16 48 0" stroke="#6B3FB0"/>' +
        '</g>' +
      '</svg>',

    cake:
      '<svg viewBox="0 0 320 200" role="img" aria-label="A crayon drawing of a birthday cake with many candles">' +
        '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">' +
          '<rect x="66" y="126" width="188" height="58" rx="8" fill="#FFE9C9" stroke="#C2381F"/>' +
          '<rect x="92" y="92" width="136" height="38" rx="8" fill="#FFF3D6" stroke="#6B3FB0"/>' +
          '<path d="M66 140c14 10 28 10 42 0s28-10 42 0 28 10 42 0 28-10 42 0" stroke="#F5B301"/>' +
          '<g stroke="#1F5EA8"><path d="M116 92V66M144 92V62M172 92V64M200 92V68"/></g>' +
          '<g fill="#F5B301" stroke="#C2381F" stroke-width="3">' +
            '<ellipse cx="116" cy="58" rx="6" ry="9"/><ellipse cx="144" cy="54" rx="6" ry="9"/>' +
            '<ellipse cx="172" cy="56" rx="6" ry="9"/><ellipse cx="200" cy="60" rx="6" ry="9"/>' +
          '</g>' +
          '<path d="M42 184h236" stroke="#237A48"/>' +
          '<g stroke="#C2381F"><path d="M40 66c5-9 15-3 8 5-3 4-8 8-8 8s-5-4-8-8c-7-8 3-14 8-5z" fill="#C2381F"/></g>' +
          '<g stroke="#6B3FB0"><path d="M282 96c5-9 15-3 8 5-3 4-8 8-8 8s-5-4-8-8c-7-8 3-14 8-5z" fill="#6B3FB0"/></g>' +
        '</g>' +
      '</svg>',

    rainbow:
      '<svg viewBox="0 0 320 200" role="img" aria-label="A crayon drawing of a rainbow, a cloud and three people">' +
        '<g fill="none" stroke-linecap="round" stroke-width="9">' +
          '<path d="M40 150a120 120 0 0 1 240 0" stroke="#C2381F"/>' +
          '<path d="M58 150a102 102 0 0 1 204 0" stroke="#F5B301"/>' +
          '<path d="M76 150a84 84 0 0 1 168 0" stroke="#237A48"/>' +
          '<path d="M94 150a66 66 0 0 1 132 0" stroke="#1F5EA8"/>' +
          '<path d="M112 150a48 48 0 0 1 96 0" stroke="#6B3FB0"/>' +
        '</g>' +
        '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">' +
          '<g fill="#FFFDF7" stroke="#1F5EA8"><circle cx="46" cy="46" r="16"/><circle cx="68" cy="40" r="20"/><circle cx="90" cy="48" r="15"/></g>' +
          '<path d="M8 186h304" stroke="#237A48"/>' +
          '<g stroke="#3A3226">' +
            '<circle cx="132" cy="140" r="10"/><path d="M132 150v22M132 156l-12 8M132 156l12 8M132 172l-8 14M132 172l8 14"/>' +
            '<circle cx="164" cy="138" r="11"/><path d="M164 149v24M164 156l-32 0M164 156l32 0M164 173l-9 13M164 173l9 13"/>' +
            '<circle cx="196" cy="140" r="10"/><path d="M196 150v22M196 156l-12 8M196 156l12 8M196 172l-8 14M196 172l8 14"/>' +
          '</g>' +
        '</g>' +
      '</svg>'
  };

  /* ---------- Paper tabs ---------- */
  function buildTabs() {
    var host = document.getElementById("tabs");
    var nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Pages");
    nav.style.display = "contents";

    SCENES.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "tab";
      a.href = "#" + s.key;
      a.dataset.key = s.key;

      var dot = document.createElement("span");
      dot.className = "tab-dot";
      dot.setAttribute("aria-hidden", "true");

      var word = document.createElement("span");
      word.className = "tab-word";
      word.textContent = s.word;

      a.appendChild(dot);
      a.appendChild(word);
      nav.appendChild(a);
    });

    host.appendChild(nav);
  }

  function paintTabs(current) {
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
      var k = t.dataset.key;
      t.classList.toggle("here", k === current);
      t.classList.toggle("done", k !== current && !!seen[k]);
      if (k === current) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
  }

  /* ---------- Paper confetti ---------- */
  function bits(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#C2381F", "#1F5EA8", "#237A48", "#6B3FB0", "#F5B301"];

    for (var i = 0; i < count; i++) {
      var b = document.createElement("span");
      b.className = "bit";
      b.style.left = cx + "px";
      b.style.top = cy + "px";
      b.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 60 + Math.random() * 170;
      b.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      b.style.setProperty("--dy", (Math.sin(ang) * dist - 40) + "px");
      b.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
      b.style.animationDelay = (Math.random() * 0.15) + "s";
      document.body.appendChild(b);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(b), 2000);
    }
  }

  /* ---------- Scene 1 ---------- */
  put("cardKicker", CONFIG.card.kicker);
  put("cardTitle", CONFIG.card.title);
  put("cardLede", CONFIG.card.lede);
  put("cardSigned", CONFIG.card.signed);
  put("cardCta", CONFIG.card.cta);

  /* ---------- Scene 2: the pile ---------- */
  put("drawTitle", CONFIG.drawings.title);
  put("drawIntro", CONFIG.drawings.intro);
  put("drawCta", CONFIG.drawings.cta);

  var drawIndex = 0;
  var drawItems = CONFIG.drawings.items;

  function paintDrawing() {
    var item = drawItems[drawIndex];
    document.getElementById("drawArt").innerHTML = ART[item.art] || ART.house;
    document.getElementById("drawCaption").textContent = fill(item.caption);
    document.getElementById("drawCount").textContent =
      (drawIndex + 1) + " of " + drawItems.length;
    document.getElementById("prevDraw").disabled = (drawIndex === 0);
    document.getElementById("nextDraw").disabled = (drawIndex === drawItems.length - 1);
    // a fresh tilt each time, so it feels like a different sheet of paper
    document.getElementById("sheet").style.transform =
      "rotate(" + (((drawIndex % 3) - 1) * 0.9) + "deg)";
  }

  document.getElementById("prevDraw").addEventListener("click", function () {
    if (drawIndex > 0) { drawIndex--; paintDrawing(); }
  });
  document.getElementById("nextDraw").addEventListener("click", function () {
    if (drawIndex < drawItems.length - 1) { drawIndex++; paintDrawing(); }
  });

  paintDrawing();

  /* ---------- Scene 3: coupons ---------- */
  put("coupTitle", CONFIG.coupons.title);
  put("coupIntro", CONFIG.coupons.intro);
  put("coupCta", CONFIG.coupons.cta);

  var kept = 0;
  var totalCoupons = CONFIG.coupons.items.length;

  function paintTally() {
    document.getElementById("coupTally").textContent =
      kept + " of " + totalCoupons + " kept";
  }

  (function buildCoupons() {
    var host = document.getElementById("coupons");

    CONFIG.coupons.items.forEach(function (item) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "coupon";
      c.setAttribute("aria-pressed", "false");

      var label = document.createElement("span");
      label.className = "coupon-label";
      label.textContent = item.label || CONFIG.coupons.hint;

      var text = document.createElement("span");
      text.className = "coupon-text";
      text.textContent = fill(item.text);

      var hint = document.createElement("span");
      hint.className = "coupon-hint";
      hint.textContent = CONFIG.coupons.hint;

      var stamp = document.createElement("span");
      stamp.className = "stamp";
      stamp.textContent = CONFIG.coupons.stamp;
      stamp.setAttribute("aria-hidden", "true");

      c.appendChild(label);
      c.appendChild(text);
      c.appendChild(hint);
      c.appendChild(stamp);

      c.addEventListener("click", function () {
        if (c.classList.contains("saved")) return;
        c.classList.add("saved");
        c.setAttribute("aria-pressed", "true");
        kept++;
        paintTally();
        bits(c, 10);
      });

      host.appendChild(c);
    });

    paintTally();
  })();

  /* ---------- Scene 4: the letter ---------- */
  put("letterGreeting", CONFIG.letter.greeting);
  put("letterBody1", CONFIG.letter.body1);
  put("letterBody2", CONFIG.letter.body2);
  put("letterSigned", CONFIG.letter.signed);
  put("hugBtn", CONFIG.letter.hugButton);

  var hugs = 0;
  document.getElementById("hugBtn").addEventListener("click", function () {
    hugs++;
    var msg;
    if (hugs === 1) msg = CONFIG.letter.hugFirst;
    else if (hugs >= 10) msg = CONFIG.letter.hugLots;
    else msg = CONFIG.letter.hugMore;

    document.getElementById("hugCount").textContent = fill(msg, { n: hugs });

    var card = document.getElementById("letterCard");
    if (!REDUCED) {
      card.classList.remove("hugging");
      void card.offsetWidth;
      card.classList.add("hugging");
    }
    bits(this, 12);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "card";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintTabs(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#card").slice(1)); }

  buildTabs();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.PARENTS_CONFIG || {};
  var who = C.parents ? "A photo of " + C.parents : "";
  window.ekPhotoAfter("cardLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
