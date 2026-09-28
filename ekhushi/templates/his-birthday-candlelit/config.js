// ============================================
// EDIT EVERYTHING HERE — names, words, candle count.
// This is the only file you need to touch.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.MICROSITE_CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    hisName: "Aarav",
    herName: "Meera",

    cover: {
      eyebrow: "Something I made for you",
      title: "Happy Birthday, {him}",
      lede: "You are the person who makes ordinary Tuesdays feel like something. So I built you a small, glowing corner of the internet.",
      signature: "— {her}",
      cta: "Start here →"
    },

    reasons: {
      title: "Things about you I think about a lot",
      intro: "Tap each one to light it up.",
      cta: "Next: your cake →",
      items: [
        { teaser: "The way you explain things", text: "You get so completely lit up talking about something you love that I end up caring about it too. I could listen to you for hours." },
        { teaser: "You are unbelievably steady", text: "Whatever the week throws at us, you handle it without making anyone else carry it. I notice that more than you know." },
        { teaser: "That laugh", text: "The unguarded one, the one you make when something genuinely gets you. I would do almost anything to hear it." },
        { teaser: "How you treat people", text: "You are kind to people who can do nothing for you. That tells me everything about who you are." },
        { teaser: "You make me braver", text: "Since you, I say yes to more things. Somehow you make the world feel a size smaller and a lot less frightening." }
      ]
    },

    cake: {
      title: "Make a wish",
      intro: "Blow them out one at a time. I will wait.",
      candles: 5,
      wish: "Whatever you just wished for, I hope this is the year it happens. And if it needs a second pair of hands, you know where I am.",
      cta: "One last thing →"
    },

    gift: {
      title: "There is one more thing",
      intro: "Go on, open it.",
      button: "Unwrap it 🎁",
      letter: "Every good thing in my life got better after you turned up in it. Thank you for being exactly who you are — steady, funny, ridiculously easy to love. Here is to every birthday after this one, hopefully all of them with me.",
      signature: "Happy birthday, my love. — {her}"
    }
  };
