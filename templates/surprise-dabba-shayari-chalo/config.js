// ============================================
// EDIT EVERYTHING HERE — this is the only file you need to touch.
//
// Three pages: the dabba of notes, the shayari, and the plans.
// Add as many notes / couplets / plans as you like — the nav, the counters
// and the mood buttons all build themselves from these lists.
//
// A note on the Hindi: verbs are gendered. The lines below are written for
// a male speaker (leta hoon / लेता हूँ). If a woman is sending this, switch
// them to leti hoon / लेती हूँ. Both fonts carry Devanagari, so you can type
// Hindi straight in. Use \n inside a shayari line to break the couplet.
// ============================================

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
window.DABBA_CONFIG = {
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
        dabba: "No occasion. Somebody packed a few things for you. Press the button to draw one out.",
        shayari: "Two lines, nothing more. Written badly and honestly.",
        chalo: "A plan, right now. Shuffle one, and if you like it say pakka."
      },
      hi: {
        enable: "आवाज़ सुनो",
        stop: "आवाज़ बंद करो",
        dabba: "कोई ख़ास दिन नहीं है। बस कुछ चीज़ें तुम्हारे लिए पैक की गई हैं। एक निकालने के लिए बटन दबाओ।",
        shayari: "दो लाइनें, और कुछ नहीं। ख़राब और सच्ची, दोनों।",
        chalo: "एक प्लान, अभी इसी वक़्त। शफ़ल करो, और पसंद आए तो पक्का कह देना।"
      },
      hinglish: {
        enable: "Awaaz suno",
        stop: "Awaaz band karo",
        dabba: "Koi khaas din nahi hai. Bas kuch cheezein tumhare liye pack ki gayi hain. Ek nikalne ke liye button dabao.",
        shayari: "Do lines, aur kuch nahi. Kharab aur sachhi, dono.",
        chalo: "Ek plan, abhi isi waqt. Shuffle karo, aur pasand aaye to pakka keh dena."
      }
    },


    fromName: "Aarav",
    toName: "Meera",

    /* ---------------- page 1 ---------------- */
    dabba: {
      navWord: "Dabba",
      eyebrow: "Koi khaas din nahin hai",
      title: "Maine tumhare liye kuch pack kiya hai",
      intro: "No occasion. I just packed a few things I would say to you if I remembered to say them out loud. Open one whenever you want.",
      drawButton: "Dabba kholo",
      drawAgain: "Ek aur nikalo",
      keepButton: "Ise rakh lo",
      keptFlag: "Rakha",
      emptyButton: "Dobara pack kar do",
      remainingWord: "abhi bhi dabbe mein",
      emptyJar: "Dabba khaali. Pack it again whenever you like.",
      pickerSummary: "Aaj kuch particular chahiye? →",
      pickerHint: "Some days you don't want a surprise, you want the right thing. Pick how the day is going.",
      shelfTitle: "Jo tumne rakh liye",
      shelfEmpty: "Nothing kept yet. When one lands right, press Rakh lo and it stays here.",
      footnote: "This remembers what you have opened on this device, so you will not get the same one twice.",

      notes: [
        { when: "aise hi", text: "Kuch khaas nahin. Bas tumhara naam lena tha, isliye poora dabba pack kar diya." },
        { when: "aise hi", text: "Chai banate waqt do cup nikal liye. Phir yaad aaya tum yahan nahin ho. Anyway, tumhara wala rakha hai." },
        { when: "aise hi", text: "You have a specific laugh that only happens when something properly gets you. I have spent an unreasonable amount of effort trying to cause it." },
        { when: "aise hi", text: "I like that we can sit on the same terrace and say nothing for an hour and it still counts as the best part of the day." },

        { when: "meri yaad aa rahi hai", text: "Main bhi. Exactly right now, at the same time, which I think is nearly the same as being in the same room." },
        { when: "meri yaad aa rahi hai", text: "Baarish ho rahi hai yahan. Tum hoti toh hum dono chhat pe hote, bina chhata liye, jaise hamesha." },
        { when: "meri yaad aa rahi hai", text: "Distance is temporary and I am extremely bad at it. Jaldi milte hain." },

        { when: "din kharab tha", text: "Aaj ke liye bas itna kaafi hai. You've done enough. Kuch garam kha lo aur din khatam kar do." },
        { when: "din kharab tha", text: "Yeh permanent nahin hai, even though it feels like it at 9pm. Mujhe sab batao, poora, jitna lamba ho utna theek." },
        { when: "din kharab tha", text: "You are allowed to have got it wrong. Main kahin nahin ja raha." },

        { when: "neend nahin aa rahi", text: "Jo bhi soch rahi ho is waqt, subah dus baje tak woh normal lagega. Hamesha lagta hai." },
        { when: "neend nahin aa rahi", text: "Agar jaag rahi ho toh message karo. I would much rather be awake with you than asleep without knowing." },

        { when: "hasna hai", text: "Remember when you were completely sure you were right, and then you weren't, and you argued for another nine minutes anyway? Main bhoola nahin hoon." },
        { when: "hasna hai", text: "You once fell asleep mid-sentence and finished the same sentence forty minutes later. I have still not recovered." },

        { when: "aaj kuch bada kiya", text: "Mujhe pata tha tum kar logi. Not in a supportive way — in a boring, obvious, of-course-you-did way. Shabaash." },
        { when: "aaj kuch bada kiya", text: "Ek second ruk ke notice karo ki tumne yeh kiya hai. You are extremely bad at that part." },

        { when: "aise hi", text: "Tum meri favourite aadat ho aur favourite insaan bhi. Dono ek saath, which I did not know was allowed." }
      ]
    },

    /* ---------------- page 2 ---------------- */
    shayari: {
      navWord: "Shayari",
      eyebrow: "Do lines, aur kuch nahin",
      title: "Kuch keh raha tha",
      intro: "Written badly and honestly, which I am told is the correct ratio.",
      nextButton: "Ek aur sunao",
      prevButton: "← Pichla",
      countWord: "of",
      items: [
        { hindi: "कुछ ख़ास बात नहीं थी,\nबस तुम्हारा नाम लेना था।",
          roman: "Kuch khaas baat nahin thi,\nbas tumhara naam lena tha.",
          plain: "There was nothing important. I just wanted to say your name." },
        { hindi: "चाय ठंडी हो गई,\nतुमसे बात करते-करते।",
          roman: "Chai thandi ho gayi,\ntumse baat karte-karte.",
          plain: "The tea went cold while I was talking to you. Worth it." },
        { hindi: "भीड़ में भी\nतुम्हें ढूँढ़ ही लेता हूँ।",
          roman: "Bheed mein bhi\ntumhein dhoondh hi leta hoon.",
          plain: "Even in a crowd I find you every time." },
        { hindi: "तुम हँसती हो तो\nघर जैसा लगता है।",
          roman: "Tum hansti ho toh\nghar jaisa lagta hai.",
          plain: "When you laugh, wherever we are starts feeling like home." },
        { hindi: "बारिश का इंतज़ार नहीं,\nतुम्हारे आने का है।",
          roman: "Baarish ka intezaar nahin,\ntumhare aane ka hai.",
          plain: "I'm not waiting for the rain. I'm waiting for you." },
        { hindi: "दिन कट तो जाता है,\nबस अच्छा नहीं लगता।",
          roman: "Din kat toh jaata hai,\nbas achha nahin lagta.",
          plain: "The day passes without you. It just isn't any good." }
      ]
    },

    /* ---------------- page 3 ---------------- */
    chalo: {
      navWord: "Chalo",
      eyebrow: "Abhi. Isi waqt.",
      title: "Chalo, kahin chalte hain",
      intro: "The best plans in this relationship have all been made in under a minute. Shuffle one. If you like it, say pakka.",
      shuffleButton: "Shuffle",
      yesButton: "Pakka ✓",
      agreedTitle: "Pakka wale",
      agreedEmpty: "Nothing agreed yet. Shuffle something and say pakka.",
      items: [
        { what: "Long drive. Koi destination nahin.", when: "right now" },
        { what: "Chhat pe do chai, baarish shuru hone se pehle.", when: "in ten minutes" },
        { what: "Wahi dosa wali jagah. Gyarah baje.", when: "tonight" },
        { what: "Do stop pehle utar jaate hain aur paidal chalte hain.", when: "on the way home" },
        { what: "Purane gaane, poori awaaz, khidki khuli.", when: "this evening" },
        { what: "Gol gappe. Meri taraf se. Haarne wala waise bhi pay karega.", when: "after work" },
        { what: "Sunday ko kuch nahin karte. Dopahar tak so'te hain.", when: "this weekend" },
        { what: "Terrace, ek chaadar, aur koi phone nahin.", when: "tonight" }
      ]
    }
  };
