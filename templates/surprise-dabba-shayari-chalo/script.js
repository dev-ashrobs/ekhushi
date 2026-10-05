// Routing, the no-repeat draw, the shayari flipper and the plan agreement.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.DABBA_CONFIG;

  var SCENES = [
    { key: "dabba",   word: CONFIG.dabba.navWord },
    { key: "shayari", word: CONFIG.shayari.navWord },
    { key: "chalo",   word: CONFIG.chalo.navWord }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STORE_KEY = "dabba-notes-v1";
  var NOTES = CONFIG.dabba.notes;
  var seen = { dabba: true };

  function fill(s) {
    return String(s || "")
      .replace(/\{from\}/g, CONFIG.fromName)
      .replace(/\{to\}/g, CONFIG.toName);
  }

  function put(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = fill(v);
  }

  /* ---------- state ---------- */
  var state = { opened: [], kept: [], agreed: [] };

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (p && Array.isArray(p.opened)) state.opened = p.opened;
      if (p && Array.isArray(p.kept)) state.kept = p.kept;
      if (p && Array.isArray(p.agreed)) state.agreed = p.agreed;
    } catch (e) { /* storage blocked — the site works, it just won't remember */ }
  }
  function saveState() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function isOpened(i) { return state.opened.indexOf(i) !== -1; }
  function isKept(i) { return state.kept.indexOf(i) !== -1; }

  /* ---------- rain ---------- */
  function rain(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    for (var i = 0; i < count; i++) {
      var d = document.createElement("span");
      d.className = "drop";
      d.style.left = (cx + (Math.random() * 220 - 110)) + "px";
      d.style.top = (cy - 40 + Math.random() * 30) + "px";
      d.style.setProperty("--dy", (120 + Math.random() * 160) + "px");
      d.style.animationDelay = (Math.random() * 0.35) + "s";
      if (i % 4 === 0) d.style.background = "#E8A33D";
      document.body.appendChild(d);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(d), 1900);
    }
  }

  /* ---------- bar ---------- */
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
      var w = document.createElement("span");
      w.className = "step-word";
      w.textContent = fill(s.word);
      a.appendChild(dot); a.appendChild(w);
      nav.appendChild(a);
    });
    host.appendChild(nav);
  }

  function paintBar(cur) {
    Array.prototype.forEach.call(document.querySelectorAll(".step"), function (s) {
      var k = s.dataset.key;
      s.classList.toggle("here", k === cur);
      s.classList.toggle("done", k !== cur && !!seen[k]);
      if (k === cur) s.setAttribute("aria-current", "page");
      else s.removeAttribute("aria-current");
    });
  }

  /* ================= PAGE 1 — the dabba ================= */
  put("d_eyebrow", CONFIG.dabba.eyebrow);
  put("d_title", CONFIG.dabba.title);
  put("d_intro", CONFIG.dabba.intro);
  put("d_pickerSummary", CONFIG.dabba.pickerSummary);
  put("d_pickerHint", CONFIG.dabba.pickerHint);
  put("d_shelfTitle", CONFIG.dabba.shelfTitle);
  put("d_shelfEmpty", CONFIG.dabba.shelfEmpty);
  put("d_footnote", CONFIG.dabba.footnote);

  function paintPacked() {
    var host = document.getElementById("dabbaNotes");
    host.innerHTML = "";
    var left = NOTES.length - state.opened.length;
    var pips = Math.min(6, Math.ceil(left / Math.max(1, Math.ceil(NOTES.length / 6))));
    var spots = [[58, 72], [96, 76], [58, 122], [96, 126], [58, 172], [96, 176]];
    for (var i = 0; i < pips; i++) {
      var s = spots[i];
      var r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      r.setAttribute("x", s[0]); r.setAttribute("y", s[1]);
      r.setAttribute("width", "44"); r.setAttribute("height", "22"); r.setAttribute("rx", "4");
      r.setAttribute("fill", i % 2 ? "#FFF3DC" : "#FFE7BC");
      r.setAttribute("stroke", "#A6522C"); r.setAttribute("stroke-width", "3");
      r.setAttribute("transform", "rotate(" + ((i % 3) * 6 - 6) + " " + (s[0] + 22) + " " + (s[1] + 11) + ")");
      host.appendChild(r);
    }
  }

  function paintRemaining() {
    var left = NOTES.length - state.opened.length;
    document.getElementById("d_remaining").textContent =
      left > 0 ? left + " " + fill(CONFIG.dabba.remainingWord) : fill(CONFIG.dabba.emptyJar);

    var btn = document.getElementById("d_draw");
    if (left > 0) {
      btn.textContent = state.opened.length ? fill(CONFIG.dabba.drawAgain) : fill(CONFIG.dabba.drawButton);
      btn.classList.remove("btn-gold"); btn.classList.add("btn-maroon");
      btn.dataset.mode = "draw";
    } else {
      btn.textContent = fill(CONFIG.dabba.emptyButton);
      btn.classList.remove("btn-maroon"); btn.classList.add("btn-gold");
      btn.dataset.mode = "refill";
    }
    paintPacked();
  }

  function unread(mood) {
    var out = [];
    NOTES.forEach(function (n, i) {
      if (isOpened(i)) return;
      if (mood && n.when !== mood) return;
      out.push(i);
    });
    return out;
  }

  function showNote(i, focusIt) {
    var n = NOTES[i];
    var stage = document.getElementById("d_stage");
    stage.innerHTML = "";

    var card = document.createElement("div");
    card.className = "note-card" + (REDUCED ? "" : " opening");
    card.tabIndex = -1;

    if (isKept(i)) {
      var flag = document.createElement("span");
      flag.className = "kept-flag";
      flag.textContent = fill(CONFIG.dabba.keptFlag);
      card.appendChild(flag);
    }

    var when = document.createElement("p");
    when.className = "note-when";
    when.textContent = fill(n.when);

    var text = document.createElement("p");
    text.className = "note-text";
    text.textContent = fill(n.text);

    var acts = document.createElement("div");
    acts.className = "note-actions";

    if (!isKept(i)) {
      var keep = document.createElement("button");
      keep.type = "button";
      keep.className = "btn btn-quiet";
      keep.textContent = fill(CONFIG.dabba.keepButton);
      keep.addEventListener("click", function () {
        state.kept.push(i); saveState(); paintShelf(); showNote(i, false); rain(keep, 8);
      });
      acts.appendChild(keep);
    }

    card.appendChild(when); card.appendChild(text);
    card.appendChild(acts);
    stage.appendChild(card);
    if (focusIt) card.focus();
  }

  function draw(mood, source) {
    var pool = unread(mood);
    // never dead-end someone who asked for a particular kind
    if (!pool.length && mood) {
      pool = [];
      NOTES.forEach(function (n, i) { if (n.when === mood) pool.push(i); });
    }
    if (!pool.length) pool = NOTES.map(function (_, i) { return i; });

    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (!isOpened(pick)) { state.opened.push(pick); saveState(); }
    paintRemaining();
    showNote(pick, true);
    rain(source || document.getElementById("dabba"), 14);
  }

  function paintShelf() {
    var grid = document.getElementById("d_shelfGrid");
    var empty = document.getElementById("d_shelfEmpty");
    grid.innerHTML = "";
    if (!state.kept.length) { empty.style.display = ""; return; }
    empty.style.display = "none";

    state.kept.forEach(function (i) {
      var n = NOTES[i];
      if (!n) return;
      var b = document.createElement("button");
      b.type = "button"; b.className = "kept";
      var w = document.createElement("span");
      w.className = "kept-when"; w.textContent = fill(n.when);
      var t = document.createElement("span");
      var words = fill(n.text).split(" ");
      t.textContent = words.slice(0, 9).join(" ") + (words.length > 9 ? "…" : "");
      b.appendChild(w); b.appendChild(t);
      b.addEventListener("click", function () { showNote(i, true); });
      grid.appendChild(b);
    });
  }

  function paintMoods() {
    var host = document.getElementById("d_moods");
    var list = [];
    NOTES.forEach(function (n) { if (list.indexOf(n.when) === -1) list.push(n.when); });
    list.forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "mood"; b.textContent = fill(m);
      b.addEventListener("click", function () {
        draw(m, b);
        document.getElementById("d_picker").open = false;
      });
      host.appendChild(b);
    });
  }

  document.getElementById("d_draw").addEventListener("click", function () {
    if (this.dataset.mode === "refill") {
      state.opened = []; saveState(); paintRemaining();
      document.getElementById("d_stage").innerHTML = "";
      rain(this, 16);
      return;
    }
    draw(null, this);
  });

  document.getElementById("dabba").addEventListener("click", function () {
    if (NOTES.length - state.opened.length > 0) draw(null, this);
  });

  /* ================= PAGE 2 — shayari ================= */
  put("s_eyebrow", CONFIG.shayari.eyebrow);
  put("s_title", CONFIG.shayari.title);
  put("s_intro", CONFIG.shayari.intro);
  put("s_next", CONFIG.shayari.nextButton);
  put("s_prev", CONFIG.shayari.prevButton);

  var sIndex = 0;
  var SHERS = CONFIG.shayari.items;

  function paintSher() {
    var s = SHERS[sIndex];
    document.getElementById("s_hindi").textContent = s.hindi;
    document.getElementById("s_roman").textContent = s.roman;
    document.getElementById("s_plain").textContent = fill(s.plain);
    document.getElementById("s_count").textContent =
      (sIndex + 1) + " " + fill(CONFIG.shayari.countWord) + " " + SHERS.length;
    document.getElementById("s_prev").disabled = (sIndex === 0);
  }

  document.getElementById("s_next").addEventListener("click", function () {
    sIndex = (sIndex + 1) % SHERS.length;
    paintSher();
    rain(this, 8);
  });
  document.getElementById("s_prev").addEventListener("click", function () {
    if (sIndex > 0) { sIndex--; paintSher(); }
  });

  /* ================= PAGE 3 — chalo, abhi ================= */
  put("c_eyebrow", CONFIG.chalo.eyebrow);
  put("c_title", CONFIG.chalo.title);
  put("c_intro", CONFIG.chalo.intro);
  put("c_shuffle", CONFIG.chalo.shuffleButton);
  put("c_yes", CONFIG.chalo.yesButton);
  put("c_agreedTitle", CONFIG.chalo.agreedTitle);
  put("c_agreedEmpty", CONFIG.chalo.agreedEmpty);

  var PLANS = CONFIG.chalo.items;
  var cIndex = Math.floor(Math.random() * PLANS.length);

  function paintPlan() {
    document.getElementById("c_what").textContent = fill(PLANS[cIndex].what);
    document.getElementById("c_when").textContent = fill(PLANS[cIndex].when);
    var yes = document.getElementById("c_yes");
    yes.disabled = state.agreed.indexOf(cIndex) !== -1;
  }

  function paintAgreed() {
    var list = document.getElementById("c_agreedList");
    var empty = document.getElementById("c_agreedEmpty");
    list.innerHTML = "";
    if (!state.agreed.length) { empty.style.display = ""; return; }
    empty.style.display = "none";
    state.agreed.forEach(function (i) {
      var p = PLANS[i];
      if (!p) return;
      var li = document.createElement("li");
      var tick = document.createElement("span");
      tick.className = "tick"; tick.textContent = "✓";
      var t = document.createElement("span");
      t.textContent = fill(p.what) + " — " + fill(p.when);
      li.appendChild(tick); li.appendChild(t);
      list.appendChild(li);
    });
  }

  document.getElementById("c_shuffle").addEventListener("click", function () {
    var next = cIndex;
    if (PLANS.length > 1) {
      while (next === cIndex) next = Math.floor(Math.random() * PLANS.length);
    }
    cIndex = next;
    paintPlan();
    rain(this, 8);
  });

  document.getElementById("c_yes").addEventListener("click", function () {
    if (state.agreed.indexOf(cIndex) !== -1) return;
    state.agreed.push(cIndex);
    saveState();
    paintAgreed();
    paintPlan();
    rain(this, 14);
  });

  /* ---------- routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "dabba";
    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");
    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }
  function route() { show((location.hash || "#dabba").slice(1)); }

  loadState();
  buildBar();
  paintRemaining();
  paintShelf();
  paintMoods();
  paintSher();
  paintPlan();
  paintAgreed();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.DABBA_CONFIG || {};
  var who = C.toName ? "A photo of " + C.toName : "";
  window.ekPhotoAfter("d_intro", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
