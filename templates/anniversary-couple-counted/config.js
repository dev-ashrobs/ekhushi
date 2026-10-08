// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
//
// The ONE thing you must change is startDate. Every number on the site
// is computed from it — the count, the month grid, the days-ago on each
// first, and the countdown — so it stays correct forever on its own.
// Set occasion to "monthly" or "yearly" to choose what it counts to.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.COUPLE_CONFIG = {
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
        count: "Happy anniversary, {partner}. Someone counted every day of it. Tap the button to see the months.",
        months: "One square for every month together. The lit ones have something inside — tap those.",
        firsts: "The firsts. Dates they thought they would forget, and never did.",
        next: "One last thing, about the year coming."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        count: "सालगिरह मुबारक हो, {partner}। हर एक दिन गिना गया है। महीने देखने के लिए बटन दबाओ।",
        months: "हर महीने के लिए एक खाना। जो जगमगा रहे हैं उनमें कुछ छिपा है — उन्हें छूओ।",
        firsts: "पहली बार वाली तारीख़ें। जो याद नहीं रहतीं, पर कभी भूली भी नहीं।",
        next: "एक आख़िरी बात, आने वाले साल के बारे में।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        count: "Saalgirah mubarak ho, {partner}. Har ek din gina gaya hai. Mahine dekhne ke liye button dabao.",
        months: "Har mahine ke liye ek khana. Jo jagmaga rahe hain unmein kuch chhipa hai — unhe chuo.",
        firsts: "Pehli baar waali tarikhein. Jo yaad nahi rehtin, par kabhi bhooli bhi nahi.",
        next: "Ek aakhiri baat, aane waale saal ke baare mein."
      }
    },


    yourName: "Aarav",
    partnerName: "Meera",

    // YYYY-MM-DD — the day you count from.
    startDate: "2023-02-14",

    // "monthly" counts to the same date each month, "yearly" to the same date each year.
    occasion: "monthly",

    count: {
      label: "Us, so far",
      title: "Happy Anniversary, {partner}",
      lede: "Not a big round number. Just every single day since, which I think counts for more.",
      cta: "Every month of it →",
      // {n} is filled with the number
      tallies: [
        { n: "auto-days",    word: "days together" },
        { n: "auto-weekends", word: "weekends, most of them wasted properly" },
        { n: "412",          word: "cups of chai, at a conservative estimate" },
        { n: "9",            word: "arguments, all of them survived" }
      ]
    },

    months: {
      title: "Every Month Of It",
      intro: "One square for every month we have been together. The lit ones have something in them — tap those.",
      legendPlain: "a month",
      legendNote: "a month with something in it",
      cta: "The firsts →",
      // key: months since the start (0 = the very first month)
      notes: {
        "0":  "The first month. Neither of us admitted to anyone that it was serious. Both of us knew.",
        "3":  "The month of the long phone calls. You fell asleep on the line more than once and I never hung up.",
        "7":  "The trip. The bad hotel, the good terrace, and that whole evening we did not check our phones once.",
        "12": "One year. You said it had gone quickly. I said it had not gone quickly enough.",
        "18": "The difficult month. We got through it by being unusually honest, which I would recommend.",
        "24": "Two years, and the day I stopped thinking of this as something new."
      }
    },

    firsts: {
      title: "The Firsts",
      intro: "The dates I did not think I would remember, and then never forgot.",
      agoWord: "days ago",
      cta: "One more thing →",
      items: [
        { what: "The first message",        date: "2023-01-28" },
        { what: "The first time we met",    date: "2023-02-09" },
        { what: "The day we said yes to this", date: "2023-02-14" },
        { what: "The first fight, and the making up", date: "2023-05-03" },
        { what: "The first time I said it and meant it", date: "2023-06-21" }
      ]
    },

    next: {
      title: "And The Next One",
      head: "For {partner}",
      body1: "I like that we count this. Some people think it is silly to mark the months, but I think anything worth having is worth counting, and I have never once minded the arithmetic.",
      body2: "You are the best thing I did not plan. Thank you for every single one of the days above, including the difficult ones, which I would also do again.",
      countdownWord: "days until the next one",
      signoff: "Here's to the next lot. — {you}",
      hindi: "तुम्हारे साथ हर दिन अच्छा है।",
      yesButton: "Count me in for another",
      yesFirst: "Noted. Same time next month.",
      yesMore: "Said {n} times. Still true.",
      yesLots: "{n} times. You can stop pressing it now, I heard you."
    }
  };
