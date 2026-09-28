# 🎂 A 4-Page Interactive Birthday Surprise

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A small, guided birthday website you can send to someone special. Four pages, each with one clear thing to do:

1. **`index.html`** — Landing page: her name, your message, one clear "Open Your Surprise" button.
2. **`timeline.html`** — A scroll-revealed timeline of your favorite memories together.
3. **`wish.html`** — An interactive birthday cake: she taps each candle to blow it out, then a wish message appears.
4. **`gift.html`** — A celebration message and a click-to-open gift reveal for your final surprise.

All 4 pages are linked by a nav bar at the top (jump to any page anytime) and a "continue" button at the end of each page (a guided path for a first-time visit). Everything is plain HTML/CSS/JS — no build step, no frameworks — so it deploys straight to GitHub Pages or Netlify.

## 🎨 Design approach

This version was designed around a few human-centred design principles, not just "make it look nice":

- **Color & contrast** — a warm blush-to-peach background with a deep plum for headings and body text, a confident berry-rose for primary actions, and a bronze-gold accent for progress/highlights. Every text/background pairing was checked against WCAG AA contrast (4.5:1+) — see the comments in `styles.css` for which shade goes where.
- **Buttons with a clear hierarchy** — one filled `.btn-primary` per screen for the single next action, an outlined `.btn-secondary` for anything optional, generous 48px+ touch targets, and visible hover/active/focus states (including a keyboard focus ring) so the site works with mouse, touch or keyboard.
- **Layout & hierarchy** — a consistent card width, an 8px spacing scale, a clear type scale (eyebrow → heading → body), and a persistent nav bar showing exactly where she is in the 4-page journey (numbered, then a bronze checkmark once visited).
- **Accessibility** — `prefers-reduced-motion` is respected (floating emojis and scroll-reveal animations are skipped for visitors who've turned that on), nav/candle buttons have `aria-label`s, and the active nav step is marked with `aria-current`.
- **A birthday-specific centerpiece** — page 3 replaces a generic "yes/no" quiz with something that actually fits a birthday: a cake she blows the candles out on, one tap at a time.

## 🚀 Quick Start Guide

### 1. Get Your Own Copy
1. Click the "Fork" button at the top right of this page or [click here](https://github.com/End2EndAI/valentine-website-2025/fork)
2. Wait a few seconds while GitHub creates your copy
3. You now have your own version of the code!

Note: Make sure you're logged into your GitHub account. If you don't have one, you can [create a free account here](https://github.com/signup).

### 2. Customize Everything in One File

Open `config.js` and edit the values — every page reads from this one file.

```javascript
// Basic Information
herName: "Priya"          // Her name — used across all 4 pages
yourName: "Alex"          // Your name — shown on the landing page and gift signature
pageTitle: "Happy Birthday! 🎂"

// Shared nav bar labels (shown across all 4 pages)
navLabels: ["Start", "Our Story", "Make A Wish", "Your Gift"]

// Page 1 — Landing
landing: {
    eyebrow: "A birthday surprise, made just for you",
    greeting: "Happy Birthday, {her}! 🎂",   // {her} and {you} are auto-filled in
    tagline: "...",
    fromText: "With love, {you}",
    startBtn: "Open Your Surprise →"
}

// Page 2 — Timeline: add/remove as many memories as you like
timeline: [
    { date: "How We Met", emoji: "✨", title: "The Day It All Started", text: "...", photoUrl: "" },
    // photoUrl is optional — leave blank to use the emoji instead of a photo
]

// Page 3 — the interactive candle-blowing "make a wish" moment
wishPage: {
    title: "Make A Wish, {her}",
    candleCount: 5,   // how many candles appear on the cake (1-9)
    wishRevealText: "...",
    continueBtn: "See Your Gift →"
}

// Page 4 — celebration + gift reveal
gift: {
    title: "Happy Birthday, {her}! 🎉",
    message: "...",
    giftBtn: "Open Your Gift 🎁",
    giftMessage: "Add your final surprise, gift details, or a heartfelt message here."
}

// Colors, animations and music settings — see styles.css for how each color is used
colors: { backgroundStart, backgroundEnd, buttonBackground, buttonHover, textColor, accentGold }
animations: { floatDuration, floatDistance, bounceSpeed, heartExplosionSize }
music: { enabled: true, autoplay: true, musicUrl: "...", volume: 0.5 }
```

### 3. Adding Your Own Background Music 🎵

1. **Get a Cloudinary Account (Free):** Go to [Cloudinary.com](https://cloudinary.com) and sign up.
2. **Upload Your Music:** In your Cloudinary dashboard, click "Upload" → choose your MP3 file (keep it under 10MB).
3. **Get Your Music URL:** Find the file in your Media Library, click "..." → "Copy URL" → "Copy Original URL with options". It should look like `https://res.cloudinary.com/your-cloud-name/video/upload/v1234567890/your-file-name.mp3`.
4. **Add to Your Website:** Open `config.js`, find the `music` section, and paste your URL into `musicUrl`. It plays on all 4 pages.

### 4. Make It Live! (Get your online website URL)

#### Using GitHub Pages (Free)
1. Go to your repository's "Settings"
2. Click "Pages" in the left sidebar
3. Under "Source", select "main" branch → "Save"
4. Wait a few minutes
5. Your site will be live at: `https://your-username.github.io/repository-name` (loads `index.html` first, page 1 of the journey)

#### Using Netlify (Free, Recommended, Custom URL)
1. Go to [Netlify](https://www.netlify.com/) and sign up
2. "Add new site" → "Import an existing project" → choose your GitHub repository → "Deploy site"
3. Once deployed, click "Domain settings" → choose a custom domain (e.g., `for-priya.netlify.app`)

## 🧭 How the 4 Pages Connect

- Each page's `<body data-page="1|2|3|4">` attribute tells `common.js` which nav step to highlight.
- The nav bar (`#siteNav`, built by `buildNavBar()` in `common.js`) is always clickable — she can revisit any page at any time.
- Each page also has its own "continue" button/link that moves forward in sequence (landing → timeline → wish → gift).
- Shared behavior (floating emojis, music player, config validation, nav bar, reduced-motion handling) lives in `common.js` and runs on every page. Page-specific behavior lives in `landing.js`, `timeline.js`, `wish.js`, and `gift.js`.

Want a 5th page, or to reorder the journey? Add an entry to the `SITE_PAGES` array at the top of `common.js`, create the matching `.html`/`.js` files following the same pattern, and update `navLabels` in `config.js`.

## 💡 Tips
- Go through the whole 4-page flow yourself before sending it to her
- Fill in real photos/stories in the `timeline` array — it's the most personal part
- Set `candleCount` in `wishPage` to match her age, if you'd like
- Check how it looks on your own phone — it's built mobile-first

## 🎨 Want Different Colors?
- [Coolors](https://coolors.co/) - Color palette generator
- [ColorHunt](https://colorhunt.co/) - Color palettes
- Tip: if you swap the palette in `config.js`, sanity-check contrast at [webaim.org/resources/contrastchecker](https://webaim.org/resources/contrastchecker/) so text stays easy to read.

## 🔍 Need More Emojis?
- [EmojiKeyboard](https://emojikeyboard.top/fr/)
- [Emojipedia](https://emojipedia.org/)

## 💖 Credits
Originally created with love for Valentine's Day 2026 by Louis Fontaine.
Restructured into a 4-page interconnected birthday experience. Feel free to use and modify for your special someone!

## 📜 License
MIT License - Feel free to use this!
