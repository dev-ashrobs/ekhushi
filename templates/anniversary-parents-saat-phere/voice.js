/* ---- spoken guidance for the person who received this (added by e खुशी) ----

   A gift site is opened once, usually on a phone, often by somebody who has
   never seen one before and does not know that the candles are tappable. This
   reads the room out loud: what this is, and what to do next.

   One file, identical in every design. Nothing about a particular template is
   written here — the screens are read off the page itself, and the words come
   from that template's own config. Adding the voice to an eleventh design is
   a `voice` block in its config.js and a slot in its HTML.

   Three rules it will not break:

     1. It never speaks on its own. Browsers block audio until somebody taps,
        and quite apart from that, a gift that starts talking in an office is
        a worse gift. There is a button, and nothing is said until it is used.

     2. It never appears when it cannot work. A device with no installed
        voices gets no button, rather than a button that does nothing.

     3. It never touches the page's own script. Screens are followed through
        the address bar and the surprises through a MutationObserver, so this
        file can be deleted and the microsite is exactly as it was.
*/
(function () {
  "use strict";

  /** Every design names its config global differently; find the one with the voice in it. */
  function findConfig() {
    for (var k in window) {
      try {
        var v = window[k];
        if (v && typeof v === "object" && v.voice && typeof v.voice === "object" && v.voiceLang !== undefined) {
          return v;
        }
      } catch (e) {
        /* some window properties throw on access; none of them are ours */
      }
    }
    return null;
  }

  var C = findConfig();
  if (!C) return;

  var WANT = typeof C.voiceLang === "string" ? C.voiceLang : "";
  if (WANT !== "hi" && WANT !== "en") return; // not bought with a voice; add nothing
  if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") return;

  var synth = window.speechSynthesis;

  /**
   * The screens this gift actually has.
   *
   * Nine designs are one page of `.scene` sections moved between by the hash;
   * the tenth is four separate pages that each say which one they are. Reading
   * it off the document rather than listing it here is what lets one file
   * serve both without knowing which design it is in.
   */
  var SCENE_IDS = (function () {
    var out = {};
    var nodes = document.querySelectorAll(".scene[id^='scene-']");
    for (var i = 0; i < nodes.length; i++) out[nodes[i].id.slice(6)] = 1;
    return out;
  })();
  var PAGED = !Object.keys(SCENE_IDS).length;
  var PAGE_KEY = document.body.getAttribute("data-page-key") || "";

  function fill(s) {
    var text = String(s || "");
    // Each design uses its own placeholder for the two names, so every known
    // one is replaced and whatever is not in this config is simply left alone.
    var names = {
      him: C.hisName, her: C.herName, partner: C.partnerName, you: C.yourName,
      mum: C.mumName, dad: C.dadName, bro: C.broName, sis: C.sisName,
      parents: C.parents || C.parentNames, to: C.toName
    };
    for (var k in names) {
      if (typeof names[k] === "string" && names[k]) {
        text = text.split("{" + k + "}").join(names[k]);
      }
    }
    return text.replace(/\{[a-z]+\}/g, "");
  }

  /**
   * getVoices() is empty until the engine has loaded on most browsers, and a
   * few never fire voiceschanged at all — so the timeout is the difference
   * between a control that appears late and one that never appears.
   */
  function whenVoices(cb) {
    var done = false;
    function go() {
      if (done) return;
      done = true;
      cb(synth.getVoices() || []);
    }
    if ((synth.getVoices() || []).length) return go();
    try {
      synth.addEventListener("voiceschanged", go);
    } catch (e) {
      synth.onvoiceschanged = go;
    }
    window.setTimeout(go, 1200);
  }

  function pick(voices, want) {
    for (var i = 0; i < voices.length; i++) {
      var l = voices[i].lang ? String(voices[i].lang).toLowerCase() : "";
      if (l.indexOf(want) === 0) return voices[i];
    }
    return null;
  }

  /** Remembered only so a four-page design does not ask twice. */
  var STORE = "ek-voice-lang";
  function remembered() {
    try {
      var v = window.sessionStorage.getItem(STORE);
      return v === "hi" || v === "en" ? v : WANT;
    } catch (e) {
      return WANT;
    }
  }
  function remember(lang) {
    try {
      window.sessionStorage.setItem(STORE, lang);
    } catch (e) {
      /* private windows and blocked site data; the language simply resets */
    }
  }

  whenVoices(function (voices) {
    // Nothing installed to speak with. Say nothing, show nothing.
    if (!voices.length) return;

    var state = { on: false, lang: remembered(), voice: null, lines: null, bcp: "en-IN" };
    var unlocked = false;
    var said = {};

    /**
     * Picking the voice and the words together, because they are one choice.
     *
     * A device with no Hindi voice is common on desktops. Handing Devanagari
     * to an English voice produces either silence or nonsense, so the same
     * sentences are kept in Latin script and read by the English voice, which
     * lands close enough to Hindi to be warm rather than wrong.
     */
    function resolve(lang) {
      if (lang === "hi") {
        var hi = pick(voices, "hi");
        if (hi) return { voice: hi, lines: C.voice.hi, bcp: hi.lang || "hi-IN" };
        var fb = pick(voices, "en");
        return { voice: fb, lines: C.voice.hinglish || C.voice.en, bcp: fb ? fb.lang : "en-IN" };
      }
      var en = pick(voices, "en");
      return { voice: en, lines: C.voice.en, bcp: en ? en.lang : "en-US" };
    }

    function apply(lang) {
      var r = resolve(lang);
      state.lang = lang;
      state.voice = r.voice;
      state.lines = r.lines;
      state.bcp = r.bcp;
    }
    apply(state.lang);
    if (!state.lines) return;

    function utter(text) {
      try {
        var u = new window.SpeechSynthesisUtterance(text);
        if (state.voice) u.voice = state.voice;
        u.lang = state.bcp;
        // A shade under normal. Every one of these is heard exactly once, by
        // somebody who is also looking at something.
        u.rate = 0.95;
        u.onerror = function () {
          /* a line that will not play must not take the page with it */
        };
        synth.speak(u);
      } catch (e) {
        /* ignore */
      }
    }

    /**
     * The first utterance has to be spoken inside the tap that asked for it —
     * iOS will not unlock the speech engine otherwise. Every later one cancels
     * what is playing first, with a beat in between, because cancel() followed
     * immediately by speak() drops the new utterance on Chrome.
     */
    function say(key) {
      if (!state.on || !state.lines) return;
      var text = fill(state.lines[key]);
      if (!text) return;
      if (!unlocked) {
        unlocked = true;
        utter(text);
        return;
      }
      try {
        synth.cancel();
      } catch (e) {
        /* ignore */
      }
      window.setTimeout(function () {
        utter(text);
      }, 90);
    }

    function once(key) {
      if (said[key]) return;
      said[key] = true;
      say(key);
    }

    function scene() {
      if (PAGED) return PAGE_KEY;
      var h = (location.hash || "").slice(1);
      if (SCENE_IDS[h]) return h;
      var first = document.querySelector(".scene[id^='scene-']");
      return first ? first.id.slice(6) : "";
    }

    function hush() {
      try {
        synth.cancel();
      } catch (e) {
        /* ignore */
      }
    }

    /* ---------------- the control ---------------- */

    var wrap = document.createElement("div");
    wrap.className = "ek-voice";

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ek-voice-btn";
    toggle.setAttribute("aria-pressed", "false");

    var icon = document.createElement("span");
    icon.className = "ek-voice-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "🔊";

    var label = document.createElement("span");
    label.className = "ek-voice-label";

    toggle.appendChild(icon);
    toggle.appendChild(label);

    var swap = document.createElement("button");
    swap.type = "button";
    swap.className = "ek-voice-lang";
    swap.hidden = true;

    /* A line saying what the button is for.
       The control on its own is a speaker icon and two words, and people
       were not realising a gift could read itself to them. Shown under the
       button on the opening screen, and only until they turn it on — after
       that it is telling somebody something they have just done. */
    var hint = document.createElement("span");
    hint.className = "ek-voice-hint";

    wrap.appendChild(toggle);
    wrap.appendChild(swap);
    wrap.appendChild(hint);

    /* The default wording, in whichever script the chosen lines are in. A
       design can override it per language with `hint` in its config.js; the
       default lives here so one file serves all of them. */
    function hintText() {
      var l = state.lines || {};
      if (l.hint) return l.hint;
      if (l === C.voice.hi) return "इसे पढ़कर सुनाने के लिए दबाओ।";
      if (l === C.voice.hinglish) return "Ise padhkar sunane ke liye dabao.";
      return "Tap to have this read aloud to you.";
    }

    function paint() {
      var l = state.lines || {};
      label.textContent = state.on ? l.stop || "Stop" : l.enable || "Voice assistant";
      hint.textContent = hintText();
      // Hidden once it is on, and whenever the control is floating in the
      // corner — a line of text there would sit over the writing.
      hint.hidden = state.on || wrap.classList.contains("floating");
      toggle.setAttribute("aria-pressed", state.on ? "true" : "false");
      toggle.classList.toggle("on", state.on);
      icon.textContent = state.on ? "🔈" : "🔊";
      swap.hidden = !state.on;
      swap.textContent = state.lang === "hi" ? "English" : "हिंदी";
      swap.setAttribute(
        "aria-label",
        state.lang === "hi" ? "Switch the voice to English" : "Switch the voice to Hindi",
      );
    }

    toggle.addEventListener("click", function () {
      state.on = !state.on;
      paint();
      if (state.on) say(scene());
      else hush();
    });

    swap.addEventListener("click", function () {
      apply(state.lang === "hi" ? "en" : "hi");
      remember(state.lang);
      paint();
      // Repeat where they are in the new language, so the switch is audible
      // rather than something that happens the next time they move.
      if (state.on) say(scene());
    });

    paint();

    /* It belongs under the opening button, where somebody opening a gift for
       the first time will actually see it. But it has to stay reachable after
       they move on — a voice you cannot turn off is worse than none — so on
       every other screen the same control floats in the corner instead.
       One element, two positions, rather than two controls to keep in step. */
    var slot = document.getElementById("voiceSlot");

    function place() {
      var floating = slot ? scene() !== firstScene() : true;
      /* The slot lives inside the opening section, and a hidden section hides
         everything in it — fixed positioning included. So the control is
         actually moved between the two parents rather than merely restyled.
         Moving a node keeps its listeners, so nothing has to be rebound. */
      var parent = floating ? document.body : slot;
      if (parent && wrap.parentNode !== parent) parent.appendChild(wrap);
      wrap.classList.toggle("floating", floating);
      document.body.classList.toggle("ek-has-voice", floating);
      // The hint belongs to the opening screen only; `floating` has just
      // changed, so repaint rather than leaving it showing in the corner.
      hint.hidden = state.on || floating;
    }

    function firstScene() {
      if (PAGED) return PAGE_KEY; // every page carries its own slot
      var first = document.querySelector(".scene[id^='scene-']");
      return first ? first.id.slice(6) : "";
    }

    place();

    /* ---------------- what gets spoken, and when ---------------- */

    window.addEventListener("hashchange", function () {
      said = {}; // a revisited screen may surprise again
      place();
      say(scene());
    });

    /**
     * The moments worth narrating beyond arriving somewhere — a cake going
     * out, a letter opening. Each design names its own in config.js, and a
     * design that names none simply gets no observers. Watching the DOM for
     * them keeps this file out of the template's own script entirely.
     */
    var watch = Array.isArray(C.voice.watch) ? C.voice.watch : [];
    if (window.MutationObserver) {
      for (var w = 0; w < watch.length; w++) {
        (function (spec) {
          var el = document.getElementById(spec.id);
          if (!el || !spec.say) return;
          var attr = spec.cls ? "class" : "hidden";
          new window.MutationObserver(function () {
            var fired = spec.cls ? el.classList.contains(spec.cls) : !el.hidden;
            if (fired) once(spec.say);
          }).observe(el, { attributes: true, attributeFilter: [attr] });
        })(watch[w]);
      }
    }

    // Leaving the tab with a voice still talking is the one way this becomes
    // annoying rather than helpful.
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) hush();
    });
    window.addEventListener("pagehide", hush);
  });
})();
