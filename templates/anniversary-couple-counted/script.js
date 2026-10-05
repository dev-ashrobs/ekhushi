// Scene routing, the date engine, and the interactions.
// All copy lives in config.js — you shouldn't need to edit this file.

(function () {
  "use strict";
  var CONFIG = window.COUPLE_CONFIG;

  var SCENES = [
    { key: "count",  word: "The count" },
    { key: "months", word: "The months" },
    { key: "firsts", word: "The firsts" },
    { key: "next",   word: "The next" }
  ];

  /* ====================================================================== */

  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var seen = { count: true };

  var MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  function fill(s, extra) {
    s = String(s || "")
      .replace(/\{you\}/g, CONFIG.yourName)
      .replace(/\{partner\}/g, CONFIG.partnerName);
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

  /* ================= the date engine — everything counts from here ====== */

  function parseDate(s) {
    var bits = String(s).split("-");
    return new Date(+bits[0], (+bits[1]) - 1, +bits[2]);
  }

  function startOfToday() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function daysBetween(a, b) {
    return Math.max(0, Math.round((b - a) / 86400000));
  }

  // Whole years / months / days elapsed.
  // Borrowing days from "the previous month" is not safe — going from the 31st
  // through a short month can leave a negative remainder. So settle the whole
  // months first, land on that anchor date (clamped to the month's length),
  // and only then count the days left over.
  function ymdBetween(from, to) {
    var y = to.getFullYear() - from.getFullYear();
    var m = to.getMonth() - from.getMonth();
    if (to.getDate() < from.getDate()) m -= 1;
    if (m < 0) { y -= 1; m += 12; }

    var totalMonths = y * 12 + m;
    var anchorMonth = from.getMonth() + totalMonths;
    var anchorYear = from.getFullYear() + Math.floor(anchorMonth / 12);
    var am = ((anchorMonth % 12) + 12) % 12;
    var lastDay = new Date(anchorYear, am + 1, 0).getDate();
    var anchor = new Date(anchorYear, am, Math.min(from.getDate(), lastDay));

    return { years: y, months: m, days: Math.round((to - anchor) / 86400000) };
  }

  function monthsBetween(from, to) {
    var m = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    if (to.getDate() < from.getDate()) m -= 1;
    return Math.max(0, m);
  }

  // the next monthly (or yearly) anniversary date, clamped for short months
  function nextMilestone(from, today, mode) {
    var day = from.getDate();
    var y = today.getFullYear();
    var m = today.getMonth();

    function build(yy, mm) {
      var last = new Date(yy, mm + 1, 0).getDate();
      return new Date(yy, mm, Math.min(day, last));
    }

    var candidate;
    if (mode === "yearly") {
      candidate = build(y, from.getMonth());
      if (candidate <= today) candidate = build(y + 1, from.getMonth());
    } else {
      candidate = build(y, m);
      if (candidate <= today) candidate = build(y, m + 1);
    }
    return candidate;
  }

  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  var START = parseDate(CONFIG.startDate);
  var TODAY = startOfToday();
  var TOTAL_DAYS = daysBetween(START, TODAY);
  var SPAN = ymdBetween(START, TODAY);
  var MONTHS = monthsBetween(START, TODAY);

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

  /* ---------- Sparks ---------- */
  function sparks(from, count) {
    if (REDUCED || !from) return;
    var box = from.getBoundingClientRect();
    var cx = box.left + box.width / 2;
    var cy = box.top + box.height / 2;
    var colors = ["#FF7A66", "#F2B872", "#6FD0BC", "#F2EDE4"];

    for (var i = 0; i < count; i++) {
      var s = document.createElement("span");
      s.className = "spark";
      s.style.left = cx + "px";
      s.style.top = cy + "px";
      s.style.background = colors[i % colors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = 55 + Math.random() * 165;
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", (Math.sin(ang) * dist - 45) + "px");
      s.style.animationDelay = (Math.random() * 0.15) + "s";
      document.body.appendChild(s);
      window.setTimeout(function (n) { return function () { n.remove(); }; }(s), 2000);
    }
  }

  /* ---------- Scene 1: the count ---------- */
  put("countLabel", CONFIG.count.label);
  put("countTitle", CONFIG.count.title);
  put("countLede", CONFIG.count.lede);
  put("countCta", CONFIG.count.cta);

  (function paintCount() {
    // the headline number: months if you count monthly, years if yearly
    var head;
    if (CONFIG.occasion === "yearly") {
      head = plural(SPAN.years, "year");
    } else {
      var totalMonths = SPAN.years * 12 + SPAN.months;
      head = plural(totalMonths, "month");
    }
    document.getElementById("milestone").textContent = head;

    var parts = [];
    if (SPAN.years) parts.push(plural(SPAN.years, "year"));
    if (SPAN.months) parts.push(plural(SPAN.months, "month"));
    parts.push(plural(SPAN.days, "day"));
    document.getElementById("breakdown").textContent = parts.join(" · ");

    var host = document.getElementById("tallies");
    CONFIG.count.tallies.forEach(function (t) {
      var n = t.n;
      if (n === "auto-days") n = TOTAL_DAYS.toLocaleString();
      else if (n === "auto-weekends") n = Math.floor(TOTAL_DAYS / 7).toLocaleString();

      var box = document.createElement("div");
      box.className = "tally";
      var num = document.createElement("span");
      num.className = "tally-n";
      num.textContent = n;
      var word = document.createElement("span");
      word.className = "tally-w";
      word.textContent = fill(t.word);
      box.appendChild(num);
      box.appendChild(word);
      host.appendChild(box);
    });
  })();

  /* ---------- Scene 2: every month as a grid ---------- */
  put("monthsTitle", CONFIG.months.title);
  put("monthsIntro", CONFIG.months.intro);
  put("legendPlain", CONFIG.months.legendPlain);
  put("legendNote", CONFIG.months.legendNote);
  put("monthsCta", CONFIG.months.cta);

  function labelForOffset(i) {
    var d = new Date(START.getFullYear(), START.getMonth() + i, 1);
    return MONTH_NAMES[d.getMonth()] + " '" + String(d.getFullYear()).slice(2);
  }

  function showNote(i) {
    document.getElementById("noteWhen").textContent = labelForOffset(i);
    document.getElementById("noteWhat").textContent = fill(CONFIG.months.notes[String(i)]);
    Array.prototype.forEach.call(document.querySelectorAll("button.cell"), function (b) {
      b.setAttribute("aria-current", b.dataset.i === String(i) ? "true" : "false");
    });
  }

  (function buildGrid() {
    var host = document.getElementById("grid");
    var total = MONTHS + 1;               // include the month you're in
    var cap = 72;                          // six years of squares is plenty
    var count = Math.min(total, cap);
    var firstNote = null;

    for (var i = 0; i < count; i++) {
      var has = Object.prototype.hasOwnProperty.call(CONFIG.months.notes, String(i));
      var el;

      if (has) {
        el = document.createElement("button");
        el.type = "button";
        el.className = "cell";
        el.dataset.i = i;
        el.setAttribute("aria-label", labelForOffset(i) + " — has a note");
        (function (idx) {
          el.addEventListener("click", function () {
            showNote(idx);
            sparks(this, 6);
          });
        })(i);
        if (firstNote === null) firstNote = i;
      } else {
        el = document.createElement("div");
        el.className = "cell";
      }

      el.textContent = labelForOffset(i);
      host.appendChild(el);
    }

    if (firstNote !== null) showNote(firstNote);
    else document.getElementById("notePanel").style.display = "none";
  })();

  /* ---------- Scene 3: the firsts ---------- */
  put("firstsTitle", CONFIG.firsts.title);
  put("firstsIntro", CONFIG.firsts.intro);
  put("firstsCta", CONFIG.firsts.cta);

  (function buildFirsts() {
    var host = document.getElementById("firsts");

    CONFIG.firsts.items.forEach(function (item) {
      var d = parseDate(item.date);
      var row = document.createElement("div");
      row.className = "first";

      var what = document.createElement("span");
      what.className = "first-what";
      what.textContent = fill(item.what);

      var when = document.createElement("span");
      when.className = "first-when";
      when.textContent = d.getDate() + " " + MONTH_NAMES[d.getMonth()] + " " + d.getFullYear();

      var ago = document.createElement("span");
      ago.className = "first-ago";
      ago.textContent = daysBetween(d, TODAY).toLocaleString() + " " + fill(CONFIG.firsts.agoWord);

      row.appendChild(what);
      row.appendChild(when);
      row.appendChild(ago);
      host.appendChild(row);
    });
  })();

  /* ---------- Scene 4: the next one ---------- */
  put("nextTitle", CONFIG.next.title);
  put("letterHead", CONFIG.next.head);
  put("letterBody1", CONFIG.next.body1);
  put("letterBody2", CONFIG.next.body2);
  put("letterSignoff", CONFIG.next.signoff);
  put("letterHindi", CONFIG.next.hindi);
  put("yesBtn", CONFIG.next.yesButton);
  put("nextW", CONFIG.next.countdownWord);

  (function paintCountdown() {
    var nxt = nextMilestone(START, TODAY, CONFIG.occasion);
    document.getElementById("nextN").textContent = daysBetween(TODAY, nxt).toLocaleString();
  })();

  var yes = 0;
  document.getElementById("yesBtn").addEventListener("click", function () {
    yes++;
    var msg;
    if (yes === 1) msg = CONFIG.next.yesFirst;
    else if (yes >= 10) msg = CONFIG.next.yesLots;
    else msg = CONFIG.next.yesMore;
    document.getElementById("yesCount").textContent = fill(msg, { n: yes });
    sparks(this, 12);
  });

  /* ---------- Routing ---------- */
  function show(key) {
    if (!SCENES.some(function (s) { return s.key === key; })) key = "count";

    Array.prototype.forEach.call(document.querySelectorAll(".scene"), function (s) {
      s.classList.remove("on");
    });
    document.getElementById("scene-" + key).classList.add("on");

    seen[key] = true;
    paintBar(key);
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  }

  function route() { show((location.hash || "#count").slice(1)); }

  buildBar();
  window.addEventListener("hashchange", route);
  route();
})();

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.COUPLE_CONFIG || {};
  var who = C.partnerName ? "A photo of " + C.partnerName : "";
  window.ekPhotoAfter("countLede", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
