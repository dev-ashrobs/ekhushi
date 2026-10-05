// ============================================
// Shared logic for all 4 pages: floating emojis,
// music player, config validation, and the nav bar.
// Loaded on every page after config.js and theme.js.
// ============================================

const config = window.VALENTINE_CONFIG;

// The 4 pages, in order, used by the nav bar and "continue" buttons
const SITE_PAGES = [
    { file: "index.html", key: "start" },
    { file: "timeline.html", key: "story" },
    { file: "wish.html", key: "wish" },
    { file: "gift.html", key: "gift" }
];

// Respect the visitor's OS-level "reduce motion" preference —
// a core accessibility / human-centred design consideration.
const PREFERS_REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fill in {her} / {you} placeholders used across config text fields
function fillTemplate(str) {
    if (!str) return "";
    return str
        .replace(/\{her\}/g, config.herName || "My Love")
        .replace(/\{you\}/g, config.yourName || "");
}
window.fillTemplate = fillTemplate;

// Validate configuration
function validateConfig() {
    const warnings = [];

    if (!config.herName) {
        warnings.push("Her name is not set! Using default.");
        config.herName = "My Love";
    }

    const isValidHex = (hex) => /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(hex);
    Object.entries(config.colors).forEach(([key, value]) => {
        if (!isValidHex(value)) {
            warnings.push(`Invalid color for ${key}! Using default.`);
            config.colors[key] = getDefaultColor(key);
        }
    });

    if (parseFloat(config.animations.floatDuration) < 5) {
        warnings.push("Float duration too short! Setting to 5s minimum.");
        config.animations.floatDuration = "5s";
    }

    if (config.animations.heartExplosionSize < 1 || config.animations.heartExplosionSize > 3) {
        warnings.push("Heart explosion size should be between 1 and 3! Using default.");
        config.animations.heartExplosionSize = 1.5;
    }

    if (warnings.length > 0) {
        console.warn("⚠️ Configuration Warnings:");
        warnings.forEach(warning => console.warn("- " + warning));
    }
}

function getDefaultColor(key) {
    const defaults = {
        backgroundStart: "#FDEBEA",
        backgroundEnd: "#FBDDBB",
        buttonBackground: "#C2185B",
        buttonHover: "#A8134C",
        textColor: "#7A2E45",
        accentGold: "#D4A24C"
    };
    return defaults[key];
}

// Create floating background emojis (present on every page).
// Skipped entirely for visitors who prefer reduced motion.
function createFloatingElements(count = 10) {
    const container = document.querySelector('.floating-elements');
    if (!container || PREFERS_REDUCED_MOTION) return;

    const pool = config.floatingEmojis && config.floatingEmojis.length
        ? config.floatingEmojis
        : ['🎈', '🎉', '✨'];

    for (let i = 0; i < count; i++) {
        const div = document.createElement('div');
        div.className = 'floating-emoji';
        div.innerHTML = pool[Math.floor(Math.random() * pool.length)];
        setRandomPosition(div);
        container.appendChild(div);
    }
}

function setRandomPosition(element) {
    element.style.left = Math.random() * 100 + 'vw';
    element.style.animationDelay = Math.random() * 5 + 's';
    element.style.animationDuration = 10 + Math.random() * 20 + 's';
}
window.setRandomPosition = setRandomPosition;
window.createFloatingElements = createFloatingElements;
window.PREFERS_REDUCED_MOTION = PREFERS_REDUCED_MOTION;

// Music Player Setup (present on every page)
function setupMusicPlayer() {
    const musicControls = document.getElementById('musicControls');
    const musicToggle = document.getElementById('musicToggle');
    const bgMusic = document.getElementById('bgMusic');
    const musicSource = document.getElementById('musicSource');

    if (!musicControls || !musicToggle || !bgMusic || !musicSource) return;

    if (!config.music.enabled) {
        musicControls.style.display = 'none';
        return;
    }

    musicSource.src = config.music.musicUrl;
    bgMusic.volume = config.music.volume || 0.5;
    bgMusic.load();

    if (config.music.autoplay) {
        const playPromise = bgMusic.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                console.log("Autoplay prevented by browser");
                musicToggle.textContent = config.music.startText;
            });
        }
    }

    musicToggle.addEventListener('click', () => {
        if (bgMusic.paused) {
            bgMusic.play();
            musicToggle.textContent = config.music.stopText;
        } else {
            bgMusic.pause();
            musicToggle.textContent = config.music.startText;
        }
    });
}
window.setupMusicPlayer = setupMusicPlayer;

// Build and inject the shared nav bar that links all 4 pages together.
// Reads the current page from <body data-page="1|2|3|4">.
// Every step stays reachable at any time (free navigation), while each
// page's own "continue" button gives first-time visitors a guided path.
function buildNavBar() {
    const mount = document.getElementById('siteNav');
    if (!mount) return;

    /* Pages are matched by name rather than by the number in each <body>:
       one missed renumbering puts the wrong step in bold on a gift somebody
       paid for. */
    const labels = config.navLabels || SITE_PAGES.map(p => p.key);
    const pages = SITE_PAGES.map((p, i) => ({ file: p.file, key: p.key, label: labels[i] || p.key }));

    const hereKey = document.body.dataset.pageKey || "";
    let currentIndex = pages.findIndex(p => p.key === hereKey);
    if (currentIndex < 0) currentIndex = 0;

    const nav = document.createElement('nav');
    nav.className = 'site-nav';
    nav.setAttribute('aria-label', 'Page progress');

    pages.forEach((page, i) => {
        const step = document.createElement('a');
        step.href = page.file;
        step.className = 'site-nav-step';
        if (i === currentIndex) {
            step.classList.add('active');
            step.setAttribute('aria-current', 'page');
        }
        if (i < currentIndex) step.classList.add('visited');

        const dot = document.createElement('span');
        dot.className = 'site-nav-dot';
        dot.textContent = (i < currentIndex) ? '✓' : (i + 1);
        dot.setAttribute('aria-hidden', 'true');

        const label = document.createElement('span');
        label.className = 'site-nav-label';
        label.textContent = page.label;

        step.appendChild(dot);
        step.appendChild(label);
        nav.appendChild(step);
    });

    mount.appendChild(nav);
}
window.buildNavBar = buildNavBar;

// Shared page bootstrap: call this from each page once its own
// page-specific setup is done (or standalone if a page has none).
function initSharedPage() {
    validateConfig();
    createFloatingElements();
    setupMusicPlayer();
    buildNavBar();
}
window.initSharedPage = initSharedPage;

window.addEventListener('DOMContentLoaded', initSharedPage);
