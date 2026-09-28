// ============================================
// 🎂 CUSTOMIZE HER BIRTHDAY SURPRISE HERE 🎂
// ============================================
// This site has 4 connected pages, designed around
// human-centred design principles (clear hierarchy,
// one primary action per screen, accessible color
// contrast, and generous touch targets):
//
//   1. index.html     -> Landing / cover
//   2. timeline.html   -> Your favorite memories together
//   3. wish.html        -> An interactive "make a wish" moment
//   4. gift.html         -> The gift reveal & celebration
//
// They all share this one config.js, theme.js and styles.css file.

// ----------------------------------------------------------------
// ONE PHOTOGRAPH (optional)
//   coverPhoto: "https://..."   a single photo on the opening screen
// Leave it empty and this design renders exactly as it always has.
// One is the limit on purpose: it keeps uploads, storage and
// moderation to a single predictable thing per gift.
// ----------------------------------------------------------------
const CONFIG = {
    // one photo on the opening screen, or "" for none
    coverPhoto: "",

    // Her name — shown across all 4 pages
    herName: "Priya",

    // Your own name (shown on the landing page and gift page signature)
    yourName: "Alex",

    // Browser tab title
    pageTitle: "Happy Birthday! 🎂",

    // Emojis that gently float in the background on every page.
    // A few of each are picked at random — mix in whatever fits her taste.
    floatingEmojis: ['🎈', '🎉', '✨', '🌸', '💛', '🎂'],

    // Labels for the shared navigation bar shown on all 4 pages
    navLabels: ["Start", "Our Story", "Make A Wish", "Your Gift"],

    // ----------------------------------------
    // PAGE 1: Landing / cover (index.html)
    // ----------------------------------------
    landing: {
        eyebrow: "A birthday surprise, made just for you",
        greeting: "Happy Birthday, {her}! 🎂",     // {her} / {you} are auto-filled in
        tagline: "I put a little something together for you. It only takes a few minutes to go through — I promise it's worth it. 💛",
        fromText: "With love, {you}",
        startBtn: "Open Your Surprise →"
    },

    // ----------------------------------------
    // PAGE 2: Memories timeline (timeline.html)
    // ----------------------------------------
    timelinePage: {
        title: "A Few Of My Favorite Memories With You",
        intro: "Every one of these made me smile all over again while I was putting this together.",
        continueBtn: "Make A Wish →"
    },

    // Add, remove or reorder as many milestones as you like.
    // photoUrl is optional — leave it blank to show the emoji instead.
    timeline: [
        { date: "How We Met", emoji: "✨", title: "The Day It All Started", text: "Add the story of how you met here.", photoUrl: "" },
        { date: "First Date", emoji: "☕", title: "Our First Date", text: "Describe your first date together.", photoUrl: "" },
        { date: "A Favorite Trip", emoji: "🌅", title: "A Day We'll Never Forget", text: "Talk about a trip or day you both loved.", photoUrl: "" },
        { date: "A Silly Moment", emoji: "😂", title: "That Time We Couldn't Stop Laughing", text: "Add an inside joke or funny memory.", photoUrl: "" },
        { date: "Today", emoji: "💛", title: "Right Now", text: "Say something about how you feel about her, today.", photoUrl: "" }
    ],

    // ----------------------------------------
    // PAGE 3: Make a wish (wish.html)
    // ----------------------------------------
    wishPage: {
        title: "Make A Wish, {her}",
        intro: "Tap each candle to blow it out, then close your eyes and make a wish.",
        candleCount: 5,                 // how many candles appear on the cake
        wishRevealTitle: "Wish made? 🌟",
        wishRevealText: "Whatever you wished for, I hope it comes true. And if it was about me... I already said yes. 😉",
        continueBtn: "See Your Gift →"
    },

    // ----------------------------------------
    // PAGE 4: Gift reveal & celebration (gift.html)
    // ----------------------------------------
    gift: {
        title: "Happy Birthday, {her}! 🎉",
        message: "I hope today feels as special as you make every day feel for me.",
        emojis: "🎂🎈🎉💛✨",
        giftBtn: "Open Your Gift 🎁",
        giftMessage: "Add your final surprise, gift details, or a heartfelt birthday message here.",
        signature: "— {you}"
    },

    // ----------------------------------------
    // Colors — chosen for warmth, readability and contrast
    // (WCAG-friendly text against the light backgrounds below)
    // ----------------------------------------
    colors: {
        backgroundStart: "#FDEBEA",      // warm blush
        backgroundEnd: "#FBDDBB",        // soft peach-gold
        buttonBackground: "#C2185B",     // confident berry-rose (primary actions)
        buttonHover: "#A8134C",          // darker rose on hover
        textColor: "#7A2E45",            // deep plum (headings — strong contrast, not neon)
        accentGold: "#D4A24C"            // used sparingly: nav highlight, dividers, icons
    },

    // Animation Settings
    // (automatically reduced for visitors with "reduce motion" turned on)
    animations: {
        floatDuration: "16s",
        floatDistance: "50px",
        bounceSpeed: "0.6s",
        heartExplosionSize: 1.4
    },

    // Music Settings (plays on every page)
    music: {
        enabled: true,
        autoplay: true,
        musicUrl: "https://res.cloudinary.com/dncywqfpb/video/upload/v1738399057/music_qrhjvy.mp3",
        startText: "🎵 Play Music",
        stopText: "🔇 Stop Music",
        volume: 0.5
    }
};

// Don't modify anything below this line unless you know what you're doing
window.VALENTINE_CONFIG = CONFIG;
