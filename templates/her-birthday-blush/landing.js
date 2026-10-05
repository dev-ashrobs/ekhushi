// Page 1: Landing / cover
window.addEventListener('DOMContentLoaded', () => {
    const l = config.landing;

    document.title = fillTemplate(l.greeting) || config.pageTitle;
    document.getElementById('landingEyebrow').textContent = l.eyebrow || "";
    document.getElementById('landingGreeting').textContent = fillTemplate(l.greeting);
    document.getElementById('landingTagline').textContent = l.tagline || "";

    const fromEl = document.getElementById('landingFrom');
    const fromText = fillTemplate(l.fromText);
    if (config.yourName && fromText.trim().length > 1) {
        fromEl.textContent = fromText;
    } else {
        fromEl.style.display = 'none';
    }

    document.getElementById('startBtn').textContent = l.startBtn || "Open Your Surprise →";
});

/* ---- optional cover photograph (added by e खुशी) ----------------------
   Its own function, reading the config global directly, so it cannot touch
   anything above it. No coverPhoto in the config and nothing happens.      */
(function () {
  if (!window.ekPhotoAfter) return;
  var C = window.VALENTINE_CONFIG || {};
  var who = C.herName ? "A photo of " + C.herName : "";
  window.ekPhotoAfter("landingTagline", C.coverPhoto, who, "ek-photo--cover", C.coverPhotoFocus);
})();
