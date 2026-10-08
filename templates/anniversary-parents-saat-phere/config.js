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

    // ----------------------------------------------------------------
    // SPOKEN GUIDANCE (optional)
    //   Only used when a gift is bought with voice turned on. The person
    //   who opens the gift taps a button; nothing is ever said by itself.
    //
    //   `hinglish` is not a third option anyone chooses — it is what gets
    //   read when someone picks Hindi on a device with no Hindi voice
    //   installed, which is most desktops. Same words, Latin script.
    //
    //   Keep every line short. Chrome cuts off a long one mid-sentence.
    // ----------------------------------------------------------------
    voice: {
      en: {
        enable: "Listen to this page",
        stop: "Mute the voice",
        card: "An invitation, again. Tap the button to see the seven vows.",
        phere: "Seven steps, seven promises. Tap each one to see what it looked like at home.",
        works: "The small things nobody warns you about. Tap each pair.",
        eighth: "There are only seven vows. This one was added."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        card: "एक बार फिर, न्योता। सात वचन देखने के लिए बटन दबाइए।",
        phere: "सात फेरे, सात वादे। हर एक को छूकर देखिए कि घर में वो कैसा दिखता था।",
        works: "वो छोटी बातें जिनके बारे में कोई नहीं बताता। हर जोड़ी को छूइए।",
        eighth: "वचन सात ही होते हैं। यह आठवाँ जोड़ा गया है।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        card: "Ek baar phir, nyota. Saat vachan dekhne ke liye button dabaiye.",
        phere: "Saat phere, saat vaade. Har ek ko chookar dekhiye ki ghar mein wo kaisa dikhta tha.",
        works: "Wo chhoti baatein jinke baare mein koi nahi batata. Har jodi ko chuiye.",
        eighth: "Vachan saat hi hote hain. Yeh aathvaan joda gaya hai."
      }
    },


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
