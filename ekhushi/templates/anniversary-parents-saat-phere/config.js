// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
// The seven vows are worded differently from family to family —
// rewrite them to match yours. Hindi is safe to type here.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.ANNIV_CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    maName: "Ma",
    papaName: "Papa",
    parentNames: "Sunita & Rajesh",
    childName: "Ananya",
    years: "30",

    invite: {
      label: "You are invited, again",
      yearsWord: "Years Of Marriage",
      hindi: "शादी की सालगिरह मुबारक हो!",
      lede: "Thirty years ago you took seven steps and made seven promises to each other. I wasn't there. But I have spent my whole life watching you keep them.",
      from: "with love, {child}",
      cta: "See the seven vows →"
    },

    phere: {
      title: "The Saat Phere",
      intro: "Seven steps, seven promises. Tap each one to see what it actually looked like in our house.",
      countLabel: "vows lit",
      cta: "How it actually works →",
      vowLabel: "Phera",
      keptLabel: "How you kept it",
      // Rewrite these freely — traditions and wording vary from family to family.
      vows: [
        { promise: "The first, for food and for looking after one another.",
          kept: "{papa} still will not start eating until {ma} has sat down. Thirty years and I have never once seen him break that." },
        { promise: "The second, for strength, and for standing by each other.",
          kept: "That whole year in and out of the hospital. {ma} did not sleep properly for months and never once said it out loud." },
        { promise: "The third, for building something together.",
          kept: "This house went up rupee by rupee, argument by argument, over eleven years. Both of you built it. Neither of you takes the credit." },
        { promise: "The fourth, for happiness, and for the family around you.",
          kept: "Every relative who needed a place to stay got one. Nobody was ever turned away, even the difficult ones, even the year money was tight." },
        { promise: "The fifth, for children and for their wellbeing.",
          kept: "That one is about me. Everything I have, I have because you two decided it mattered more than anything you wanted for yourselves." },
        { promise: "The sixth, for staying together through every season.",
          kept: "The good years were easy. It's the bad ones I remember — and I remember you two got quieter, closer, and got on with it." },
        { promise: "The seventh, for friendship, for life.",
          kept: "You are each other's best friend. I did not understand that was rare until I was old enough to want it for myself." }
      ]
    },

    works: {
      title: "How It Actually Works",
      intro: "Nobody tells you a marriage is mostly small things. Tap each pair.",
      tap: "tap to see",
      countLabel: "seen",
      cta: "One more thing →",
      closing: "None of it works on its own. That is the entire point, and it took me about twenty-five years to notice.",
      pairs: [
        { a: "Makes the tea every single morning", b: "Decides, loudly, whether it is any good" },
        { a: "Remembers every birthday in the family", b: "Remembers where absolutely everything is kept" },
        { a: "Worries out loud, at volume", b: "Worries quietly, at 3am" },
        { a: "Tells the story", b: "Corrects three details in the story" },
        { a: "Says yes first", b: "Says yes eventually, then does the most" }
      ]
    },

    eighth: {
      title: "The Eighth Vow",
      intro: "There are only seven. I am adding one.",
      head: "For both of you",
      body1: "You did not just stay married. You made a house where everyone was fed, where arguments finished, and where nobody was ever frightened. I did not know that was something you had to build on purpose until I was much older.",
      body2: "Whatever you two promised each other that day, you have overpaid on all of it.",
      hint: "▸ read the eighth vow",
      vow: "The eighth is mine: I promise to remember how you did it, and to try to build the same thing for someone one day.",
      signoff: "Happy anniversary, {ma} and {papa}.",
      hindi: "आप दोनों हमेशा खुश रहें। — {child}",
      blessButton: "🌸 Shower them with flowers",
      blessFirst: "Flowers thrown once.",
      blessMore: "Thrown {n} times.",
      blessLots: "{n} times. The whole mandap is covered."
    }
  };
