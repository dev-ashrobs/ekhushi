// ============================================
// EDIT EVERYTHING HERE — names, words.
// This is the only file you need to touch.
// ============================================
//
// This one is for an ordinary day. No birthday, no anniversary, nothing to
// mark — which is the point of it. Keep the writing small and specific;
// grand statements belong on the days that already have a name.
//
// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// ----------------------------------------------------------------
window.CHHAT_CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    hisName: "Aarav",
    yourName: "Meera",

    chhat: {
      kicker: "Aaj kuch khaas nahi hai",
      title: "Bas tum ho",
      lede: "No birthday, nothing to celebrate, nobody asked me to make this. It is a completely ordinary evening — and you are in it, which is the part I keep forgetting to say out loud.",
      signed: "— {you}",
      cta: "Dekho kya likha hai →"
    },

    roz: {
      kicker: "Chapter one",
      title: "Jo tum roz karte ho",
      intro: "Small things, every single day, that nobody thanks you for. Tap each one — another light comes on across the way.",
      tallyNone: "Shaam abhi shuru hui hai",
      tallyAll: "Poori shaam ho gayi ✦",
      cta: "Ek baat kehni hai →",
      items: [
        {
          text: "You handle things without making them anyone else's problem",
          note: "I find out later that something went wrong, and that you had already sorted it. You never once made it a performance."
        },
        {
          text: "You take me seriously when I am not sure I should be",
          note: "Half-formed ideas, bad plans, things I say out loud just to hear them. You think about them properly before answering."
        },
        {
          text: "You are steady on days when I am not",
          note: "You do not try to fix it or talk me out of it. You just stay, and somehow that is the thing that works."
        },
        {
          text: "You are kind to people who can do nothing for you",
          note: "The guard, the delivery boy, the uncle who talks too long. I watch you do it and I try to be more like that."
        },
        {
          text: "You make nothing-in-particular good company",
          note: "A drive with no destination, the same chai stall again, an evening with no plan. None of it is boring with you."
        }
      ]
    },

    shukriya: {
      kicker: "Chapter two",
      title: "Shukriya",
      body: "I do not think I say this properly. Not for anything you did — for the fact that you are here, in an ordinary week, in a life that is much better than it would have been. Thank you for your presence. That is genuinely the whole thing.",
      sign: "— {you}",
      cta: "Ek aakhiri baat →"
    },

    aur: {
      kicker: "Chapter three",
      title: "Ek aur baat",
      lede: "There is one more line. It is short.",
      button: "Padho",
      last: "If today felt like nothing much — I hope this made it feel like something. See you in a bit, {him}."
    },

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
        chhat: "Hello {him}. Nothing is being celebrated today. Somebody just wanted to say something. Tap the button to start.",
        roz: "Small things you do every day. Tap each one — another window lights up across the way.",
        shukriya: "This part is the reason the whole thing was made. Read it slowly.",
        aur: "One last line. Tap the button when you are ready for it."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        chhat: "सुनो {him}। आज कोई ख़ास दिन नहीं है। बस किसी को कुछ कहना था। शुरू करने के लिए बटन दबाओ।",
        roz: "छोटी-छोटी बातें, जो तुम रोज़ करते हो। हर एक को छूओ — सामने एक और खिड़की जल जाएगी।",
        shukriya: "यही वो हिस्सा है जिसके लिए सब बनाया गया। आराम से पढ़ना।",
        aur: "एक आख़िरी लाइन। तैयार हो तो बटन दबाओ।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        chhat: "Suno {him}. Aaj koi khaas din nahi hai. Bas kisi ko kuch kehna tha. Shuru karne ke liye button dabao.",
        roz: "Chhoti chhoti baatein, jo tum roz karte ho. Har ek ko chuo — saamne ek aur khidki jal jayegi.",
        shukriya: "Yahi wo hissa hai jiske liye sab banaya gaya. Aaram se padhna.",
        aur: "Ek aakhiri line. Taiyaar ho to button dabao."
      }
    }
  };
