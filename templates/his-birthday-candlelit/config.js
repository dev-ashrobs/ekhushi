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
      lede: "A card did not feel like it covered it this year. So I built you a small, glowing corner of the internet instead, and put a few things in it.",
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

    // ----------------------------------------------------------------
    // SPOKEN GUIDANCE (optional)
    //   Only used when a gift is bought with voice turned on. The person
    //   who opens the gift taps a button; nothing is ever said by itself.
    //   {him} and {her} work here exactly as they do above.
    //
    //   `hinglish` is not a third option anyone chooses — it is what gets
    //   read when someone picks Hindi on a device that has no Hindi voice
    //   installed, which is most desktops. Same words, Latin script, read
    //   by the English voice.
    //
    //   Keep every line short. Chrome cuts off a long one mid-sentence.
    // ----------------------------------------------------------------
    voice: {
      /* The two moments worth narrating beyond arriving somewhere: the last
         candle going out, and the letter opening. Named here rather than in
         voice.js, so that file stays the same in every design. */
      watch: [
        { id: "wishBlock", say: "wish" },
        { id: "letter", cls: "open", say: "letter" }
      ],

      en: {
        enable: "Listen to this page",
        stop: "Mute the voice",
        cover: "Happy birthday, {him}. This whole thing was made just for you. Take your time. Tap the glowing button to begin.",
        reasons: "These are the reasons. Tap each card, one at a time, and watch it light up.",
        cake: "Now your cake. Tap each candle to blow it out.",
        wish: "Every candle is out. Close your eyes, {him}, and make your wish.",
        gift: "There is one last thing waiting. Tap the button to unwrap it.",
        letter: "This part was written for you. Read it slowly."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        cover: "जन्मदिन मुबारक हो, {him}। यह सब ख़ास तुम्हारे लिए बनाया गया है। आराम से देखो। शुरू करने के लिए नीचे चमकता हुआ बटन दबाओ।",
        reasons: "ये हैं वो बातें। एक-एक करके हर कार्ड को छूओ, और देखो वो कैसे जगमगाता है।",
        cake: "अब तुम्हारा केक। हर मोमबत्ती को छूकर बुझाओ।",
        wish: "सारी मोमबत्तियाँ बुझ गईं। अब आँखें बंद करो, {him}, और कोई विश माँगो।",
        gift: "एक आख़िरी चीज़ बाकी है। बटन दबाकर उसे खोलो।",
        letter: "यह हिस्सा तुम्हारे लिए लिखा गया है। आराम से पढ़ना।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        cover: "Janamdin mubarak ho, {him}. Yeh sab khaas tumhare liye banaya gaya hai. Aaram se dekho. Shuru karne ke liye neeche chamakta hua button dabao.",
        reasons: "Yeh hain woh baatein. Ek ek karke har card ko chuo, aur dekho woh kaise jagmagata hai.",
        cake: "Ab tumhara cake. Har mombatti ko chookar bujhao.",
        wish: "Saari mombattiyan bujh gayin. Ab aankhein band karo, {him}, aur koi wish maango.",
        gift: "Ek aakhiri cheez baaki hai. Button dabakar use kholo.",
        letter: "Yeh hissa tumhare liye likha gaya hai. Aaram se padhna."
      }
    },

    gift: {
      title: "There is one more thing",
      intro: "Go on, open it.",
      button: "Unwrap it 🎁",
      letter: "Every good thing in my life got better after you turned up in it. Thank you for being exactly who you are — steady, funny, ridiculously easy to love. Here is to every birthday after this one, hopefully all of them with me.",
      signature: "Happy birthday, my love. — {her}"
    }
  };
