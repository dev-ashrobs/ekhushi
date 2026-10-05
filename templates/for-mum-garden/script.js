// Scene routing and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.MUM_CONFIG;

  var SCENES = [
    { key: "open",   word: "For you" },
    { key: "things", word: "The garden" },
    { key: "recipe", word: "The recipe" },
    { key: "letter", word: "My letter" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { open: true };

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{mum\}/g, CONFIG.mumName)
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

  /* ---------- Trail ---------- */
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

  /* ---------- The garden bed ---------- */
  var planted = 0;
  var totalThings = CONFIG.things.items.length;

  function paintBedCaption() {
    var el = document.getElementById("bedCaption");
    if (planted === 0) el.textContent = fill(CONFIG.garden.empty);
    else if (planted < totalThings) el.textContent = fill(CONFIG.garden.growing, { n: planted });
    else el.textContent = fill(CONFIG.garden.full);
  }

  function plantFlower(index, glyph) {
    var host = document.getElementById("bedPlants");
    var plant = document.createElement("span");
    plant.className = "plant";

    // spread the flowers evenly across the bed, with a little wobble
    var slots = totalThings;
    var pct = ((index + 0.5) / slots) * 100;
    var jitter = (Math.random() * 6) - 3;
    plant.style.left = "calc(" + (pct + jitter) + "% - 18px)";

    var size = 26 + Math.random() * 10;
    var stem = 26 + Math.random() * 22;

    plant.innerHTML =
      '<svg width="' + size + '" height="' + (stem + size) + '" viewBox="0 0 40 ' + (stem + 40) + '">' +
        '<path d="M20 ' + (stem + 40) + ' L20 ' + 30 + '" stroke="#6E8B6A" stroke-width="4" stroke-linecap="round" fill="none"/>' +
        '<path d="M20 ' + (stem * 0.6 + 30) + ' q -14 -6 -16 -18 q 14 0 16 18 z" fill="#6E8B6A"/>' +
        '<text x="20" y="26" font-size="26" text-anchor="middle">' + glyph + '</text>' +
      '</svg>';

    if (REDUCED) plant.style.animation = "none";
    host.appendChild(plant);
  }

  /* ---------- Petals ---------- */
  function petals(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#C2607A", "#E8A0B4", "#6E8B6A", "#F2C9A0"];

    for (var i = 0; i < count; i++) {
      var p = document.createElement("span");
      p.className = "petal";
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 50 + Math.random() * 150;
      p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      p.style.setProperty("--dy", (Math.sin(ang) * dist + 40) + "px");
      p.style.setProperty("--rot", (Math.random() * 540 - 270) + "deg");
      p.style.animationDelay = (Math.random() * 0.2) + "s";
      document.body.appendChild(p);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(p), 2300);
    }
  }

  /* ---------- Scene 1 ---------- */
  put("openKicker", CONFIG.open.kicker);
  put("openTitle", CONFIG.open.title);
  put("openLede", CONFIG.open.lede);
  put("openSigned", CONFIG.open.signed);
  put("openCta", CONFIG.open.cta);

  /* ---------- Scene 2: the things ---------- */
  put("thingsTitle", CONFIG.things.title);
  put("thingsIntro", CONFIG.things.intro);
  put("thingsCta", CONFIG.things.cta);

  function paintTally() {
    document.getElementById("thingsTally").textContent =
      planted + " of " + totalThings + " planted";
  }

  (function buildThings() {
    var host = document.getElementById("things");

    CONFIG.things.items.forEach(function (item, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "thing";
      b.setAttribute("aria-expanded", "false");

      var bud = document.createElement("span");
      bud.className = "thing-bud";
      bud.textContent = item.bud;
      bud.setAttribute("aria-hidden", "true");

      var body = document.createElement("span");
      body.className = "thing-body";

      var text = document.createElement("span");
      text.className = "thing-text";
      text.textContent = fill(item.text);

      var hint = document.createElement("span");
      hint.className = "thing-hint";
      hint.textContent = CONFIG.things.hint;

      var note = document.createElement("span");
      note.className = "thing-note";
      note.textContent = fill(item.note);

      body.appendChild(text);
      body.appendChild(hint);
      body.appendChild(note);

      b.appendChild(bud);
      b.appendChild(body);

      b.addEventListener("click", function () {
        if (b.classList.contains("grown")) return;
        b.classList.add("grown");
        b.setAttribute("aria-expanded", "true");
        planted++;
        plantFlower(i, item.bud);
        paintTally();
        paintBedCaption();
        petals(bud, 8);
      });

      host.appendChild(b);
    });

    paintTally();
  })();

  /* ---------- Scene 3: the recipe ---------- */
  put("recipeTitle", CONFIG.recipe.title);
  put("recipeIntro", CONFIG.recipe.intro);
  put("recipeName", CONFIG.recipe.name);
  put("recipeMeta", CONFIG.recipe.meta);
  put("ingHead", CONFIG.recipe.ingHead);
  put("methodHead", CONFIG.recipe.methodHead);
  put("recipeCta", CONFIG.recipe.cta);

  (function buildRecipe() {
    var ing = document.getElementById("ingList");
    CONFIG.recipe.ingredients.forEach(function (row) {
      var li = document.createElement("li");
      var amt = document.createElement("span");
      amt.className = "ing-amt";
      amt.textContent = row.amt;
      var txt = document.createElement("span");
      txt.textContent = fill(row.text);
      li.appendChild(amt);
      li.appendChild(txt);
      ing.appendChild(li);
    });

    var method = document.getElementById("methodList");
    CONFIG.recipe.method.forEach(function (stepText) {
      var li = document.createElement("li");
      li.textContent = fill(stepText);
      method.appendChild(li);
    });
  })();

  /* ---------- Scene 4: the letter ---------- */
  put("letterGreeting", CONFIG.letter.greeting);
  put("letterBody1", CONFIG.letter.body1);
  put("letterBody2", CONFIG.letter.body2);
  put("letterSigned", CONFIG.letter.signed);
  put("thanksBtn", CONFIG.letter.thanksButton);

  var thanks = 0;
  document.getElementById("thanksBtn").addEventListener("click", function () {
    thanks++;
    var msg;
    if (thanks === 1) msg = CONFIG.letter.thanksFirst;
    else if (thanks >= 10) msg = CONFIG.letter.thanksLots;
    else msg = CONFIG.letter.thanksMore;
    document.getElementById("thanksCount").textContent = fill(msg, { n: thanks });
    petals(this, 12);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "open";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintTrail(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#open").slice(1)); }

  buildTrail();
  paintBedCaption();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.MUM_CONFIG || {};
  var who = C.mumName ? "A photo of " + C.mumName : "";
  window.ekPhotoAfter("openLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
