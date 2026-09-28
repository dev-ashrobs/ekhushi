// Page 4: Gift reveal & celebration
window.addEventListener('DOMContentLoaded', () => {
    const g = config.gift;

    document.title = "Your Gift 🎁";
    document.getElementById('giftTitle').textContent = fillTemplate(g.title);
    document.getElementById('giftMessage').textContent = g.message || "";
    document.getElementById('giftEmojis').textContent = g.emojis || "🎂🎈🎉";
    document.getElementById('giftBtn').textContent = g.giftBtn || "Open Your Gift 🎁";

    // A small burst of celebratory emojis as soon as the page loads
    createBurst();

    document.getElementById('giftBtn').addEventListener('click', openGift);
});

function openGift() {
    const g = config.gift;
    const reveal = document.getElementById('giftReveal');
    const signature = document.getElementById('giftSignature');
    const btn = document.getElementById('giftBtn');

    reveal.textContent = g.giftMessage || "";
    reveal.classList.remove('hidden');

    const sig = fillTemplate(g.signature);
    if (config.yourName && sig.trim().length > 1) {
        signature.textContent = sig;
        signature.classList.remove('hidden');
    }

    btn.classList.add('hidden');
    createBurst();
}

function createBurst() {
    if (window.PREFERS_REDUCED_MOTION) return;
    const pool = (config.floatingEmojis && config.floatingEmojis.length) ? config.floatingEmojis : ['🎉', '🎈', '✨'];
    const container = document.querySelector('.floating-elements');
    for (let i = 0; i < 40; i++) {
        const el = document.createElement('div');
        el.className = 'floating-emoji';
        el.innerHTML = pool[Math.floor(Math.random() * pool.length)];
        container.appendChild(el);
        setRandomPosition(el);
    }
}
