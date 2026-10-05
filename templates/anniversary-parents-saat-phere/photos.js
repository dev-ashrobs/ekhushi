/* =============================================================
   ONE optional photograph per gift — shared helper, identical in every
   template.

   One photo, on the opening screen, and that is the whole feature. The rule
   that governs it: with no URL, nothing is rendered. No empty frame, no
   reserved gap, no broken-image icon. A gift without a photograph renders
   pixel-for-pixel as this template did before the feature existed, which is
   what lets it be offered on all ten designs without re-auditing any of them.
   ============================================================= */
(function () {
  "use strict";

  /**
   * Puts the photograph just after the element named by `anchorId`, or does
   * nothing at all when there is no photograph.
   *
   * `alt` comes from the words it sits beside, so a screen reader hears
   * something real rather than "image".
   */
  window.ekPhotoAfter = function (anchorId, url, alt, extraClass, focus) {
    var src = typeof url === "string" ? url.trim() : "";
    if (!src) return null;

    var anchor = document.getElementById(anchorId);
    if (!anchor || !anchor.parentNode) return null;

    var fig = document.createElement("figure");
    fig.className = "ek-photo" + (extraClass ? " " + extraClass : "");

    var img = document.createElement("img");
    img.src = src;
    img.alt = alt ? String(alt).slice(0, 160) : "";
    img.loading = "lazy";
    img.decoding = "async";
    // Which part of the photograph survives the crop. Chosen in the builder
    // and sent through as "50% 32%"; anything else is ignored rather than
    // written into the style, so a bad value cannot break the frame.
    if (typeof focus === "string" && /^\d{1,3}% \d{1,3}%$/.test(focus)) {
      img.style.objectPosition = focus;
    }
    // A photo that fails to load takes its frame with it. Someone's gift must
    // never show a broken-image icon where a face was supposed to be.
    img.addEventListener("error", function () {
      if (fig.parentNode) fig.parentNode.removeChild(fig);
    });

    fig.appendChild(img);
    anchor.parentNode.insertBefore(fig, anchor.nextSibling);
    return fig;
  };
})();
