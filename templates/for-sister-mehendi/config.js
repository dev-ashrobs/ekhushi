// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
// Hindi/Devanagari is fine here: Rozha One and Hind both carry the script.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.SIS_CONFIG = {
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
        cone: "Happy birthday, {sis}. This year somebody did your mehendi. Tap the button to see the design.",
        palm: "Every line means something. Open each one and watch that part stain in.",
        colour: "The darker the mehendi, the more you are loved. Scrape a bit off and see.",
        name: "There is always a name hidden in the design. Look properly."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        cone: "जन्मदिन मुबारक हो, {sis} दीदी। इस बार तुम्हारी मेहंदी किसी और ने लगाई है। डिज़ाइन देखने के लिए बटन दबाओ।",
        palm: "हर लकीर का कोई मतलब है। एक-एक को खोलो और उस हिस्से को रचते देखो।",
        colour: "मेहंदी जितनी गहरी, प्यार उतना ज़्यादा। थोड़ी छुड़ाकर देखो।",
        name: "डिज़ाइन में एक नाम हमेशा छिपा होता है। ध्यान से देखो।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        cone: "Janamdin mubarak ho, {sis} didi. Is baar tumhari mehendi kisi aur ne lagayi hai. Design dekhne ke liye button dabao.",
        palm: "Har lakeer ka koi matlab hai. Ek ek ko kholo aur us hisse ko rachte dekho.",
        colour: "Mehendi jitni gehri, pyaar utna zyada. Thodi chhudakar dekho.",
        name: "Design mein ek naam hamesha chhipa hota hai. Dhyan se dekho."
      }
    },


    sisName: "Diya",
    yourName: "Ananya",

    cone: {
      eyebrow: "Hold still, this takes a while",
      title: "Happy Birthday, {sis} Didi",
      hindi: "जन्मदिन मुबारक हो, दीदी!",
      lede: "You have done my mehendi before every single function since I was small, and you always hide something in the design. This year I did yours.",
      cta: "See the design →"
    },

    palm: {
      title: "Every Line Is Something",
      intro: "Open each one and watch that part of the design stain in.",
      tap: "tap to fill it in",
      countLabel: "filled in",
      cta: "How dark did it come out? →",
      items: [
        { dot: "✽", what: "The lotus in the middle",   say: "Every family function, both of us sitting on the floor, you doing my hands and telling me to stop moving. That is the centre of the whole thing." },
        { dot: "❋", what: "The paisley on the left",   say: "Sharing one dupatta between us because I forgot mine again. You never once said no, and you never once let me hear about it later." },
        { dot: "✿", what: "The paisley on the right",  say: "That whole summer of terrace evenings, one plate of something between us, talking rubbish until Ma shouted from downstairs." },
        { dot: "❀", what: "The vine at the wrist",     say: "Every secret I ever gave you is still with you. Not one of them ever came back to me from somebody else. Not one." },
        { dot: "✾", what: "The fingertips",            say: "You taught me how to do my eyeliner, how to answer relatives, and how to leave a room politely when they start asking questions." },
        { dot: "✺", what: "The dots across the palm",  say: "All the small ordinary days that nobody records. Those are the ones I would actually keep." }
      ]
    },

    colour: {
      title: "How Dark Did It Come Out?",
      intro: "Everyone says the darker the mehendi, the more you are loved. Scrape it off and let's see.",
      button: "Scrape a bit off",
      done: "That is as dark as it gets",
      stages: [
        { colour: "#E8C9A8", line: "Still drying. Don't touch it, you'll ruin it." },
        { colour: "#D79A63", line: "Coming through orange. Give it time." },
        { colour: "#B4703C", line: "Getting deeper. Ma is going to have opinions about this." },
        { colour: "#8A4A2B", line: "Properly dark now." },
        { colour: "#5E2C18", line: "The darkest anyone in this house has ever got it. So that settles the argument permanently." }
      ],
      thanksHead: "Which is only fair, because:",
      thanks: [
        "You picked up every single time I called",
        "You told me the truth when I clearly wanted a lie",
        "You fought with relatives so I didn't have to",
        "You made every family function survivable",
        "You have never once made me feel like the annoying younger one"
      ],
      cta: "There's something hidden →"
    },

    name: {
      title: "The Hidden Name",
      intro: "There is always a name hidden somewhere in the design. Look properly.",
      head: "For you, Didi",
      body1: "We are not a family that says things out loud, so this is going in writing where you cannot change the subject or tell me to stop being dramatic.",
      body2: "You have been the person I check things with my whole life. Every good decision I have made, you were somewhere in it. Most of the bad ones too, honestly, but you were there for those as well.",
      hint: "▸ find the name in the pattern",
      theName: "{you}",
      note: "It was in the vine at your wrist the whole time.",
      signoff: "Happy birthday, Didi.",
      hindi: "हमेशा खुश रहो। — {you}",
      diyaButton: "🪔 Light a diya for her",
      diyaFirst: "One diya lit.",
      diyaMore: "{n} diyas lit.",
      diyaLots: "{n} diyas. The whole house is glowing."
    }
  };
