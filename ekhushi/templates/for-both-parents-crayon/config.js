// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.PARENTS_CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    parents: "Mumma & Papa",
    childName: "Ananya",

    card: {
      kicker: "I made this all by myself",
      title: "Happy Birthday {parents}!",
      lede: "I wanted to give you something that nobody else in the whole world has. So I made you this.",
      signed: "love, {child}",
      cta: "See what I drew you →"
    },

    drawings: {
      title: "I drew these for you",
      intro: "Use the buttons to look at them one at a time.",
      cta: "I made you promises too →",
      items: [
        { art: "house",   caption: "This is our house. That's you two at the door and that's me. I made the sun big because you make it feel like that." },
        { art: "park",    caption: "This is us at the park. You always push the swing higher than anyone else does." },
        { art: "cake",    caption: "This is the cake I want to make you. It has too many candles but you said that's a good thing." },
        { art: "rainbow", caption: "This is my favourite day. It's just a normal day at home with you, but I coloured it in properly." }
      ]
    },

    coupons: {
      title: "My promises to you",
      intro: "Tap one to keep it. You can use them whenever you want.",
      cta: "I wrote you something →",
      hint: "tap to keep",
      stamp: "KEPT!",
      items: [
        { label: "Good for", text: "One enormous hug, any time you ask" },
        { label: "Good for", text: "I will tidy my room without being told once" },
        { label: "Good for", text: "Breakfast in bed, made by me (toast counts)" },
        { label: "Good for", text: "One whole hour of whatever you want to watch" },
        { label: "Good for", text: "I will listen to your story all the way to the end" }
      ]
    },

    letter: {
      greeting: "Dear {parents},",
      body1: "Thank you for making my lunch, and for finding my socks, and for coming to every single thing I do even when you are tired.",
      body2: "I know I don't always say it, but you are my favourite people in the entire world. I hope your birthday is the best one you have ever had.",
      signed: "love always, {child}",
      hugButton: "Press for a hug 🤗",
      hugFirst: "You have been hugged 1 time.",
      hugMore: "You have been hugged {n} times.",
      hugLots: "You have been hugged {n} times. That's a lot of hugs!"
    }
  };
