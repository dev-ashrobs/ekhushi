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
window.MUM_CONFIG = {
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
        open: "Happy birthday, {mum}. Someone made you a garden. Tap the button to start planting it.",
        things: "Every kind thing you do is one of these. Tap each one and watch the garden below fill up.",
        recipe: "A recipe, written down so it is never forgotten.",
        letter: "And a letter at the end. Read it slowly."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        open: "जन्मदिन मुबारक हो, {mum}। आपके लिए एक बग़ीचा बनाया गया है। लगाना शुरू करने के लिए बटन दबाइए।",
        things: "आपकी हर अच्छी आदत इनमें से एक है। हर एक को छूइए और नीचे बग़ीचे को भरते देखिए।",
        recipe: "एक नुस्ख़ा, लिख दिया गया है ताकि कभी भूले नहीं।",
        letter: "और आख़िर में एक चिट्ठी। आराम से पढ़िए।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        open: "Janamdin mubarak ho, {mum}. Aapke liye ek bagicha banaya gaya hai. Lagana shuru karne ke liye button dabaiye.",
        things: "Aapki har achhi aadat inmein se ek hai. Har ek ko chuiye aur neeche bagiche ko bharte dekhiye.",
        recipe: "Ek nuskha, likh diya gaya hai taaki kabhi bhoole nahi.",
        letter: "Aur aakhir mein ek chitthi. Aaram se padhiye."
      }
    },


    mumName: "Mumma",
    childName: "Ananya",

    open: {
      kicker: "for the person who grows everything",
      title: "Happy Birthday, {mum}",
      lede: "You look after all of us all of the time, and today it is your turn. I made you a garden. Every kind thing you do plants another flower in it.",
      signed: "love, {child}",
      cta: "Let's plant them →"
    },

    things: {
      title: "Everything you do for me",
      intro: "Tap each one — watch the garden at the bottom fill up.",
      hint: "tap to plant it",
      cta: "I wrote you a recipe →",
      items: [
        { bud: "🌷", text: "You always know when something is wrong", note: "Before I say anything. You just look at me and you already know, and then you sit down next to me." },
        { bud: "🌻", text: "My favourite food appears on hard days", note: "You never say anything about it. It's just there, on the table, exactly when I needed it." },
        { bud: "🌸", text: "You listen to the whole story", note: "Even the boring middle part. Even when you've heard it twice. You never once told me to hurry up." },
        { bud: "🪻", text: "You made everything feel safe", note: "Our whole house feels calm and that is because of you. I didn't understand that until recently." },
        { bud: "🌼", text: "You keep going when you're tired", note: "I see it, you know. I see how much you do for everyone before you do anything for yourself." },
        { bud: "🌺", text: "You believed me first", note: "Every single time I said I could do something, you believed it before anybody else did. Including me." }
      ]
    },

    recipe: {
      title: "A recipe I know by heart",
      intro: "This is the one you make for me. I wrote it down so I never forget it.",
      name: "{mum}'s Cure For A Bad Day",
      meta: "Serves: one sad child · Ready in: about ten minutes",
      cta: "One more page →",
      ingHead: "What you need",
      ingredients: [
        { amt: "1 large",   text: "hug, the tight kind, no rushing" },
        { amt: "1 cup",     text: "of something warm, made without being asked" },
        { amt: "2 tbsp",    text: "of sitting quietly until I'm ready to talk" },
        { amt: "A handful", text: "of \"it's going to be alright\", said like you mean it" },
        { amt: "To taste",  text: "the song you always hum in the kitchen" }
      ],
      methodHead: "How you make it",
      method: [
        "Notice something is wrong, usually before I do.",
        "Don't ask too many questions straight away. Just stay nearby.",
        "Add the warm drink. Wait.",
        "Listen to the whole thing without saying I'm being silly.",
        "Finish with the hug. Repeat as often as needed, for years."
      ]
    },

    letter: {
      greeting: "Dear {mum},",
      body1: "I don't think I say thank you nearly enough for the things you do that nobody sees. The tidying, the worrying, the remembering of everything, the being awake when I'm ill.",
      body2: "You looked after me for my whole life and you made it look easy, and I know now that it isn't. I hope today somebody looks after you for a change.",
      signed: "Happy birthday, {mum}. Love always, {child}",
      thanksButton: "Say thank you 🌷",
      thanksFirst: "Thank you said once. Nowhere near enough.",
      thanksMore: "Thank you × {n}. Still not enough.",
      thanksLots: "Thank you × {n}. I could do this all day, {mum}."
    },

    garden: {
      empty: "your garden, waiting",
      growing: "{n} planted",
      full: "your garden is full 🌷"
    }
  };
