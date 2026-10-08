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
window.DAD_CONFIG = {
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
        cover: "Happy birthday, Super {dad}. Tap the button to see your powers.",
        powers: "Your superpowers. Tap each one to find out what it does.",
        card: "The official hero card. These stats were checked.",
        real: "And the last page, which is the real reason for all this."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        cover: "जन्मदिन मुबारक हो, सुपर {dad}। अपनी शक्तियाँ देखने के लिए बटन दबाइए।",
        powers: "आपकी सुपर शक्तियाँ। हर एक को छूकर देखिए वो क्या करती है।",
        card: "आधिकारिक हीरो कार्ड। ये आँकड़े जाँचे हुए हैं।",
        real: "और आख़िरी पन्ना, जो इस सब की असली वजह है।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        cover: "Janamdin mubarak ho, Super {dad}. Apni shaktiyan dekhne ke liye button dabaiye.",
        powers: "Aapki super shaktiyan. Har ek ko chookar dekhiye wo kya karti hai.",
        card: "Adhikarik hero card. Ye aankde jaanche hue hain.",
        real: "Aur aakhiri panna, jo is sab ki asli wajah hai."
      }
    },


    dadName: "Papa",
    childName: "Ananya",

    cover: {
      flag: "The Birthday Issue · No. 1",
      priceBox: "ONLY 1 IN THE WHOLE WORLD",
      title: "Super {dad}",
      splash: "Happy Birthday, {dad}!",
      lede: "Faster than a school run. Stronger than a stuck jar lid. Braver than anyone I know. And today, one whole year stronger.",
      signed: "Written & drawn by {child}",
      cta: "See his powers →"
    },

    powers: {
      title: "His Superpowers",
      intro: "Tap each one to find out what it does.",
      tap: "tap to reveal",
      cta: "See his hero card →",
      items: [
        { icon: "💪", name: "Super Strength", boom: "POW!", say: "He can carry me, both bags and the shopping at the same time. Up the stairs. Without stopping." },
        { icon: "🔧", name: "Fix-It Vision",  boom: "ZAP!", say: "Anything that breaks in our house, he looks at it for a bit and then it just works again." },
        { icon: "👀", name: "X-Ray Eyes",     boom: "WHAM!", say: "He always knows when something is wrong, even when I say I'm fine. Every single time." },
        { icon: "🛡️", name: "Force Field",    boom: "BAM!", say: "When I'm scared, standing next to him makes it stop. That's a real superpower." },
        { icon: "😂", name: "Joke Blast",     boom: "HA!", say: "His jokes are so bad that they come back around and become good again. Nobody else can do that." },
        { icon: "⏰", name: "Never Late",      boom: "ZOOM!", say: "He has never once been late to pick me up. Not one time, ever." },
        { icon: "🎂", name: "Candle Blaster",  boom: "WHOOSH!", say: "Every birthday he gets all the candles in one breath. Even the year we added extra ones on purpose." }
      ]
    },

    card: {
      title: "Official Hero Card",
      intro: "These are his real stats. I checked them myself.",
      band: "{dad} · Hero Class: Legendary",
      // a birthday, in comic terms, is a level up. Put real ages here if you like.
      levelUp: "🎂 Birthday level up! +1 year of being the best",
      cta: "The real reason →",
      stats: [
        { name: "Strength",     score: "100",  pct: 100 },
        { name: "Bravery",      score: "100",  pct: 100 },
        { name: "Best Hugs",    score: "100",  pct: 100 },
        { name: "Patience",     score: "98",   pct: 98 },
        { name: "Dad Jokes",    score: "999+", pct: 100, gold: true }
      ]
    },

    real: {
      kicker: "The last page",
      big: "But my favourite thing about you isn't a superpower.",
      body1: "It's that you're always just there. At my matches, at my concerts, at the kitchen table when I need to talk about something and I don't know how to start.",
      body2: "Anyone can be strong. You're kind, and you're mine, and that's the bit I'd pick every single time.",
      signed: "Love, {child}",
      closer: "Happy Birthday, {dad}!",
      cheerButton: "🎂 Say happy birthday!",
      cheerFirst: "Happy birthday said once. The crowd goes wild!",
      cheerMore: "Happy birthday × {n} and counting!",
      cheerLots: "Happy birthday × {n}! The whole stadium is on its feet."
    }
  };
