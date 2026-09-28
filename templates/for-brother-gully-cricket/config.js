// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
// Hindi/Devanagari text is fine here: the fonts (Mukta, Teko) support it.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.BRO_CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    broName: "Rohan",
    yourName: "Ananya",

    cover: {
      title: "Happy Birthday, {bro} Bhai!",
      hindi: "जन्मदिन मुबारक हो, भाई!",
      striker: "On strike",
      matchLabel: "Match",
      matchValue: "No. 1 · Gully Ground",
      status: "Not Out ★",
      note: "Another year at the crease. Still nobody can get you out.",
      lede: "We have been playing on the same side since before I could hold a bat. Here is the scorecard.",
      cta: "See the highlights →"
    },

    highlights: {
      title: "Match Highlights",
      intro: "Tap each one. The commentary is mine, so it is biased.",
      tap: "tap for commentary",
      toast: "★ Howzat!",
      runsLabel: "played",
      cta: "Next: the record →",
      items: [
        { what: "The Window Incident", appeal: "SIX!", say: "You hit it, the whole colony heard it, and then you told Ma it was your fault when it absolutely was not only your fault. I have never forgotten that." },
        { what: "One Tip One Hand", appeal: "OUT!", say: "You made up the rules and changed them mid-over every single time. And somehow you argued so well that I still let you." },
        { what: "Maggi At 2 AM", appeal: "FOUR!", say: "Two minutes on the packet, eleven minutes in reality, both of us standing in the kitchen at 2am talking about nothing. Best meals of my life." },
        { what: "The Last Gulab Jamun", appeal: "NOT OUT", say: "You always said you were full. You were never full. You just wanted me to have it, and you never once made a thing of it." },
        { what: "The Alibi", appeal: "CLEAN!", say: "Exam night, that thing I did, and you looked Ma straight in the eye and lied for me like a professional. Absolute legend." },
        { what: "Chappal Warning System", appeal: "CAUGHT!", say: "You could hear her coming from three rooms away and you always gave me the signal. That early warning system saved my life more than once." }
      ]
    },

    record: {
      title: "Head To Head",
      intro: "The all-time series record, kept honestly. Mostly honestly.",
      teamA: "{bro}",
      teamB: "{you}",
      play: "▸ Start play",
      cta: "The award →",
      rows: [
        { what: "Arguing",            winner: "{bro}",  line: "Wins. Always has. Mostly by being louder for longer than any reasonable person." },
        { what: "Remembering dates",  winner: "{you}",  line: "I win this one easily. You forget your own birthday. Ma reminds you." },
        { what: "Ma's favourite",     winner: "{bro}",  line: "You. Obviously you. She still asks if you have eaten before she asks me anything." },
        { what: "Being annoying",     winner: "Tie",    line: "Officially a tie. Both world class. The umpire has gone home." },
        { what: "Being there",        winner: "{bro}",  line: "You. Every single time, without being asked, without making it a big thing. This is the only column that counts." }
      ]
    },

    award: {
      band: "★ Man Of The Match ★",
      head: "The acceptance speech, on his behalf",
      body1: "Everyone thinks a big brother is just the person who got there first and took the bigger room. Ours was never that. You taught me how to bat, how to argue, and how to take a joke, roughly in that order.",
      body2: "You have carried more than you ever told anyone about, especially me. I noticed. I just never said it, because we are not a family that says these things out loud.",
      thread: "So I am saying it here instead, where you have to read it: whatever the thread on your wrist is supposed to mean, you have already done all of it, ten times over.",
      signoff: "Happy birthday, bhai.",
      hindi: "हमेशा खुश रहो। — {you}",
      clapButton: "👏 Clap for him",
      clapFirst: "1 clap. The whole ground heard it.",
      clapMore: "{n} claps and counting.",
      clapLots: "{n} claps! Standing ovation, the lot of them."
    }
  };
