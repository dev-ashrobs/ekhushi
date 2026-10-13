// ============================================
// EDIT EVERYTHING HERE — names, words, the dates.
// This is the only file you need to touch.
// ============================================
//
// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   the SENDER's photo, shown under the
//                               wishes so the reader knows who sent it.
// Leave it empty and this design renders exactly as it always has.
// ----------------------------------------------------------------
//
// ----------------------------------------------------------------
// THE FESTIVAL PICTURE
//   The design ships chhath-hero.jpg on the opening screen. It sits in this
//   folder and has a drawing behind it that appears if the file ever fails
//   to load, so a dead image never leaves a hole where the greeting was.
//
//   heroImage overrides it with a URL. Leave it empty and the shipped
//   picture stands.
//
//   Only put a picture here that you own or have licensed. These pages are
//   sold, so the risk of an unlicensed picture lands on whoever published
//   it — which is us, not the customer.
// ----------------------------------------------------------------
//
// ----------------------------------------------------------------
// WHY THERE IS NO MUSIC HERE
//   There is no background track and no audio slot, deliberately. A film
//   song on a page we SELL is unlicensed distribution and the liability is
//   ours, not the customer's. A licensed recording, or one the family made
//   themselves, can be wired in — see the note in the project docs. Until
//   there is a licence there is nothing to wire.
// ----------------------------------------------------------------
window.CHHATH_CONFIG = {
    coverPhoto: "",
    heroImage: "",

    /* No recipient name, unlike almost every other design in this
       catalogue. Chhath wishes go to a family group — one link, the same
       page for everybody — so the only name on it is the sender's. */
    fromName: "Ayush",

    cover: {
      kicker: "Chhath Puja 2026",
      title: "Happy Chhath Puja",
      lede: "Chhathi Maiya aapke ghar sukh, shanti aur suraksha laayein — aur suraj dev ka aashirwaad saal bhar bana rahe.",
      signed: "— {from}",
      cta: "Chaar din ki vidhi dekhiye →",
      /* What the clock is counting to, before any of it has started. Each
         day's own label takes over once the festival is running. */
      countBefore: "Chhath shuru hone mein",
      countDone: "Chhath sampann. Agle saal phir. 🙏",
      countLabels: { d: "din", h: "ghante", m: "minute", s: "second" },
      todayWord: "Aaj"
    },

    // ----------------------------------------------------------------
    // THE FOUR DAYS.
    //
    // `at` is the moment that day's ritual happens, written in Indian time.
    // The clock on the opening screen counts to the next one of these that
    // has not passed yet, so the page stays alive right through the
    // festival instead of showing a dead timer after the first day.
    //
    // The arghya times are SUNSET and SUNRISE, and those move with the
    // city — these are Patna's for 2026 (5:01pm on the 15th, 6:07am on the
    // 16th). Delhi is about 26 minutes later, Kolkata about 9 minutes
    // earlier. Change them if most of the people opening this are
    // somewhere else; nothing else in the page depends on them.
    //
    // `endsAt` is when the whole thing is over and the clock stops for
    // good.
    // ----------------------------------------------------------------
    schedule: {
      endsAt: "2026-11-16T10:00:00+05:30",
      days: [
        {
          key: "d1",
          at: "2026-11-13T06:30:00+05:30",
          n: "Pehla din",
          date: "13 November · Shukrawar",
          name: "Nahay Khay",
          tag: "Shuddhi",
          title: "Nahay Khay",
          sub: "Purification begins",
          body1: "The vratin — usually the women of the house, though men keep it too — bathe in a river or pond at first light, and carry water home from it. Everything the kitchen will touch for the next four days is washed today.",
          body2: "Then one meal, eaten together: kaddu-bhat. Bottle gourd with rice and chana dal, cooked on a clay or bronze stove, no onion and no garlic anywhere near it. From this meal onward nothing impure enters that kitchen.",
          chips: ["Kaddu-bhat", "Chana dal", "Pyaaz-lehsun nahi"]
        },
        {
          key: "d2",
          at: "2026-11-14T17:30:00+05:30",
          n: "Doosra din",
          date: "14 November · Shanivar",
          name: "Kharna",
          tag: "Vrat shuru",
          title: "Kharna",
          sub: "The fast begins",
          body1: "A full day without food, dawn to dusk. The house spends it making the evening's prasad: kheer cooked with gur and rice, puris, and a banana — offered first, eaten after.",
          body2: "The vratin eats once, after sunset, and the family shares what is left. That plate is the last food and the last water for thirty-six hours. The nirjala fast starts the moment it is finished.",
          chips: ["Gur ki kheer", "Puri", "36 ghante ka nirjala vrat"]
        },
        {
          key: "d3",
          at: "2026-11-15T17:01:00+05:30",
          n: "Teesra din",
          date: "15 November · Ravivar",
          name: "Sandhya Arghya",
          tag: "Doobte sooraj ko",
          title: "Sandhya Arghya",
          sub: "Offered to the setting sun",
          body1: "The whole day goes into the thekua — wheat, gur, ghee, pressed in wooden moulds — and into filling the soop and the daura with sugarcane, coconut, banana and whatever the season gave.",
          body2: "At dusk the family walks to the ghat together. The vratin stands in the water and offers arghya to the sun as it goes down. It is the only festival anywhere that thanks the sun for leaving before it asks anything of it, and the songs carry across the water long after the light has gone.",
          chips: ["Thekua", "Soop aur daura", "Ghat par"]
        },
        {
          key: "d4",
          at: "2026-11-16T06:07:00+05:30",
          n: "Chautha din",
          date: "16 November · Somvar",
          name: "Usha Arghya",
          tag: "Ugte sooraj ko",
          title: "Usha Arghya",
          sub: "Offered to the rising sun",
          body1: "Back at the water before there is any light, and nobody says much. The arghya is offered as the sun comes up, and this time it is a request as much as a thank-you — for the house, for the children, for the year.",
          body2: "Then the fast is broken. Thekua goes round to whoever happens to be standing there, known or not, and that is the part people remember: a riverbank at dawn handing food to strangers.",
          chips: ["Paran", "Prasad baantna", "Vrat sampann"]
        }
      ],
      /* The rail under the clock, and the "today is" line. */
      railLabel: "Chaar din",
      nextLabel: "{name} tak",
      todayLabel: "Aaj — {name}"
    },

    wishes: {
      kicker: "Sandesh",
      title: "Aapke liye",
      intro: "Chhathi Maiya se yahi maangte hain.",
      fromLabel: "Bheja gaya",
      cta: "Pehla din dekhiye →",
      items: [
        { text: "Suraj dev ki tarah aapka ghar roz ujala ho — bina naage, bina shor." },
        { text: "Jo vrat aap rakhti hain, uska phal poore parivaar ko mile." },
        { text: "Ghat par jo shanti milti hai, woh saal bhar saath rahe." },
        { text: "Aur agle Chhath par hum sab phir isi tarah ikatthe hon." }
      ]
    },

    days: {
      kicker: "Chaar din ki vidhi",
      backToWishes: "← Sandesh",
      next: "Agla din →",
      prev: "← Pichhla din",
      restart: "← Shuru se",
      /* Printed under the last day. The festival is four days and then it
         is over for a year, and the page should say so rather than just
         stopping. */
      closer: "Chaar din, aur phir saal bhar ka intezaar. Chhathi Maiya ki jai.",
      offeringNote: "Arghya ka samay sooraj ke saath badalta hai — yeh Patna ke 2026 ke samay hain."
    },

    // ----------------------------------------------------------------
    // SPOKEN GUIDANCE
    //   Every gift speaks when it opens; the speaker at the top mutes it.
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
        chhath: "Happy Chhath Puja. Somebody has sent you this. The clock shows what is coming next. Tap the button to see all four days.",
        wishes: "The wishes they sent, and underneath, who sent them.",
        d1: "Day one. Nahay Khay. A bath in the river, and one meal of bottle gourd and rice.",
        d2: "Day two. Kharna. Kheer after sunset, and then thirty-six hours without food or water.",
        d3: "Day three. Sandhya Arghya. Standing in the water, offering to the setting sun.",
        d4: "Day four. Usha Arghya. The same water at dawn, and then the fast is broken."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        chhath: "छठ पूजा की शुभकामनाएँ। किसी ने आपके लिए यह भेजा है। घड़ी बता रही है आगे क्या है। चारों दिन देखने के लिए बटन दबाइए।",
        wishes: "भेजी गई शुभकामनाएँ, और नीचे यह कि किसने भेजी हैं।",
        d1: "पहला दिन। नहाय खाय। नदी में स्नान, और कद्दू-भात का एक समय का भोजन।",
        d2: "दूसरा दिन। खरना। सूर्यास्त के बाद खीर, और फिर छत्तीस घंटे का निर्जला व्रत।",
        d3: "तीसरा दिन। संध्या अर्घ्य। जल में खड़े होकर डूबते सूरज को अर्घ्य।",
        d4: "चौथा दिन। उषा अर्घ्य। भोर में उसी घाट पर, और फिर व्रत का पारण।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        chhath: "Chhath Puja ki shubhkamnayein. Kisi ne aapke liye yeh bheja hai. Ghadi bata rahi hai aage kya hai. Chaaron din dekhne ke liye button dabaiye.",
        wishes: "Bheji gayi shubhkamnayein, aur neeche yeh ki kisne bheji hain.",
        d1: "Pehla din. Nahay Khay. Nadi mein snan, aur kaddu-bhat ka ek samay ka bhojan.",
        d2: "Doosra din. Kharna. Suryast ke baad kheer, aur phir chhattis ghante ka nirjala vrat.",
        d3: "Teesra din. Sandhya Arghya. Jal mein khade hokar doobte sooraj ko arghya.",
        d4: "Chautha din. Usha Arghya. Bhor mein usi ghat par, aur phir vrat ka paran."
      }
    }
  };
