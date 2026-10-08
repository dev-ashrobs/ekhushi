// ============================================
// EDIT EVERYTHING HERE — names, words, the date.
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
// THE FESTIVAL PICTURES
//   The design ships two: dussehra-hero.jpg on the opening screen and
//   ram-mandir.jpg on the last one. Both sit in this folder, and both have
//   a drawing behind them that appears if the file ever fails to load.
//
//   heroImage / darshanImage override them — a URL each. Leave them empty
//   and the shipped pictures stand.
//
//   Only put a picture here that you own or have licensed, and keep the
//   two shipped files licensed too: these pages are sold, so the risk of
//   an unlicensed picture lands on whoever published it.
// ----------------------------------------------------------------
window.DUSSEHRA_CONFIG = {
    coverPhoto: "",
    heroImage: "",
    darshanImage: "",

    /* No recipient name, unlike every other design in this catalogue. This
       one is a greeting forwarded to a family group — one link, the same
       page for everybody — so the only name on it is the sender's. */
    fromName: "Ayush",

    cover: {
      kicker: "Vijayadashami",
      title: "Happy Dussehra",
      lede: "Wishing you strength and wisdom on this victorious day — and a year in which the right thing keeps winning.",
      // The moment the day begins, in India. The countdown reads from this.
      festivalAt: "2026-10-20T00:00:00+05:30",
      countFor: "Dussehra 2026 tak",
      countDone: "Aaj hi hai — Happy Dussehra! 🏹",
      countLabels: { d: "din", h: "ghante", m: "minute", s: "second" },
      signed: "— {from}",
      cta: "Sandesh padho →"
    },

    wishes: {
      kicker: "Chapter one",
      title: "Aapke liye",
      intro: "Ravana burns tonight, and these are the wishes that go with it.",
      fromLabel: "Bheja gaya",
      cta: "Dussehra kyun manate hain? →",
      items: [
        { text: "May the courage you need always arrive before the trouble does." },
        { text: "May every Ravana in your year — the worry, the doubt, the one bad habit — go up exactly as cleanly." },
        { text: "May your house stay as full and as loud as it is today." },
        { text: "And may the good in you keep winning, quietly, the way it always has." }
      ]
    },

    katha: {
      kicker: "Chapter two",
      title: "Dussehra kyun manate hain",
      body1: "Dussehra, or Vijayadashami, marks the day Rama defeated Ravana after ten days of battle — the close of Navratri and the end of a long exile. In much of eastern India the same day marks Durga's victory over Mahishasura. Two stories, one idea: a long fight against something larger than you, and the moment it finally turns.",
      body2: "The effigies that burn tonight are the point of it. Ravana is not only a king in a story — he is pride, and the ten heads are the things a person has to keep putting down. The day is kept every year because it needs to be: the fight is not won once.",
      darshanNote: "Ram Mandir, Ayodhya — Trust ke official channel par:",
      darshanCta: "Live darshan dekho ↗",
      /* The temple trust's own YouTube channel, linked rather than hosted or
         embedded: the stream belongs to them, and a link is always current.
         The /live suffix lands on whatever is streaming at that moment and
         falls back to the channel itself when nothing is — which is why the
         label above says "official channel" rather than promising a stream
         that may not be running when somebody opens their gift.

         srjbtkshetra.org, the trust's website, is NOT the right link here:
         it is about booking a pass to visit in person and carries no stream
         at all. */
      darshanUrl: "https://www.youtube.com/@srjbtkshetra/live"
    },

    // ----------------------------------------------------------------
    // SPOKEN GUIDANCE (optional)
    //   Only used when a gift is bought with voice turned on. The person
    //   who opens it taps a button; nothing is ever said by itself.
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
        dussehra: "Happy Dussehra. Somebody has sent you a greeting. The clock shows how long is left until the day. Tap the button to read it.",
        wishes: "The wishes they sent, and underneath them, who sent them.",
        katha: "And why the day is kept at all. There is a link at the end for darshan."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        dussehra: "दशहरे की शुभकामनाएँ। किसी ने आपके लिए संदेश भेजा है। घड़ी बता रही है कि दिन आने में कितना बाकी है। पढ़ने के लिए बटन दबाइए।",
        wishes: "भेजी गई शुभकामनाएँ, और नीचे यह कि किसने भेजी हैं।",
        katha: "और यह कि दशहरा मनाया क्यों जाता है। आख़िर में दर्शन का लिंक है।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        dussehra: "Dussehre ki shubhkamnayein. Kisi ne aapke liye sandesh bheja hai. Ghadi bata rahi hai ki din aane mein kitna baaki hai. Padhne ke liye button dabaiye.",
        wishes: "Bheji gayi shubhkamnayein, aur neeche yeh ki kisne bheji hain.",
        katha: "Aur yeh ki Dussehra manaya kyun jaata hai. Aakhir mein darshan ka link hai."
      }
    }
  };
