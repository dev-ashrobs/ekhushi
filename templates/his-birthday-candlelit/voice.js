/* ---- spoken guidance for the person who received this (added by e खुशी) ----

   A gift site is opened once, usually on a phone, often by somebody who has
   never seen one before and does not know that the candles are tappable. This
   reads the room out loud: what this is, and what to do next.

   Three rules it will not break:

     1. It never speaks on its own. Browsers block audio until somebody taps,
        and quite apart from that, a gift that starts talking in an office is
        a worse gift. There is a button, and nothing is said until it is used.

     2. It never appears when it cannot work. A device with no installed
        voices gets no button, rather than a button that does nothing.

     3. It never touches the page's own script. Scenes are followed through
        the address bar and the two surprises through a MutationObserver, so
        this file can be deleted and the microsite is exactly as it was.
*/
(function () {
  "use strict";

  var C = window.MICROSITE_CONFIG || {};
  var WANT = typeof C.voiceLang === "string" ? C.voiceLang : "";
  if (WANT !== "hi" && WANT !== "en") return; // not bought with voice; add nothing
  if (!C.voice) return;
  if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") return;

  var synth = window.speechSynthesis;
  var SCENES = { cover: 1, reasons: 1, cake: 1, gift: 1 };

  function fill(s) {
    return String(s || "")
      .replace(/\{him\}/g, C.hisName || "")
      .replace(/\{her\}/g, C.herName || "");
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

  whenVoices(function (voices) {
    // Nothing installed to speak with. Say nothing, show nothing.
    if (!voices.length) return;

    var state = { on: false, lang: WANT, voice: null, lines: null, bcp: "en-IN" };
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
    apply(WANT);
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
      var h = (location.hash || "#cover").slice(1);
      return SCENES[h] ? h : "cover";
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

    wrap.appendChild(toggle);
    wrap.appendChild(swap);

    function paint() {
      var l = state.lines || {};
      label.textContent = state.on ? l.stop || "Stop" : l.enable || "Voice guide";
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
    if (slot) slot.appendChild(wrap);
    else document.body.appendChild(wrap);

    function place() {
      var floating = slot ? scene() !== "cover" : true;
      /* The slot lives inside the cover section, and a hidden section hides
         everything in it — fixed positioning included. So the control is
         actually moved between the two parents rather than merely restyled.
         Moving a node keeps its listeners, so nothing has to be rebound. */
      var parent = floating ? document.body : slot;
      if (parent && wrap.parentNode !== parent) parent.appendChild(wrap);
      wrap.classList.toggle("floating", floating);
      document.body.classList.toggle("ek-has-voice", floating);
    }
    place();

    /* ---------------- what gets spoken, and when ---------------- */

    window.addEventListener("hashchange", function () {
      said.wish = said.letter = false; // a revisited scene may surprise again
      place();
      say(scene());
    });

    /* The cake and the parcel are the two moments worth narrating, and both
       are driven by the template's own closures. Watching the DOM for them
       keeps this file out of that script entirely. */
    var wish = document.getElementById("wishBlock");
    if (wish && window.MutationObserver) {
      new window.MutationObserver(function () {
        if (!wish.hidden) once("wish");
      }).observe(wish, { attributes: true, attributeFilter: ["hidden"] });
    }

    var letter = document.getElementById("letter");
    if (letter && window.MutationObserver) {
      new window.MutationObserver(function () {
        if (letter.classList.contains("open")) once("letter");
      }).observe(letter, { attributes: true, attributeFilter: ["class"] });
    }

    // Leaving the tab with a voice still talking is the one way this becomes
    // annoying rather than helpful.
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) hush();
    });
    window.addEventListener("pagehide", hush);
  });
})();
