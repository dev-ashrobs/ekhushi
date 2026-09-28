// Page 3: Make a wish — an interactive birthday cake.
// Tap each candle to blow it out; once they're all out, the wish
// message and the button through to the gift page appear.
window.addEventListener('DOMContentLoaded', () => {
    const wp = config.wishPage;
    const candleCount = Math.min(Math.max(parseInt(wp.candleCount, 10) || 5, 1), 9);

    document.title = "Make A Wish";
    document.getElementById('wishTitle').textContent = fillTemplate(wp.title);
    document.getElementById('wishIntro').textContent = wp.intro || "";
    document.getElementById('wishRevealTitle').textContent = wp.wishRevealTitle || "Wish made? 🌟";
    document.getElementById('wishRevealText').textContent = fillTemplate(wp.wishRevealText);
    document.getElementById('wishContinueBtn').textContent = wp.continueBtn || "See Your Gift →";

    const candlesContainer = document.getElementById('candles');
    const progressEl = document.getElementById('wishProgress');
    let blownCount = 0;

    function updateProgress() {
        if (blownCount === 0) {
            progressEl.textContent = `${candleCount} candle${candleCount === 1 ? '' : 's'} left to blow out`;
        } else if (blownCount < candleCount) {
            progressEl.textContent = `${candleCount - blownCount} left...`;
        } else {
            progressEl.textContent = "All candles out! 🎉";
        }
    }

    for (let i = 0; i < candleCount; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'candle';
        btn.setAttribute('aria-label', `Blow out candle ${i + 1}`);
        btn.innerHTML = `
            <span class="candle-smoke" aria-hidden="true">〰️</span>
            <span class="candle-flame" aria-hidden="true"></span>
            <span class="candle-stick" aria-hidden="true"></span>
        `;

        btn.addEventListener('click', () => {
            if (btn.classList.contains('blown')) return;
            btn.classList.add('blown');
            btn.setAttribute('aria-pressed', 'true');
            blownCount++;
            updateProgress();

            if (blownCount === candleCount) {
                revealWish();
            }
        });

        candlesContainer.appendChild(btn);
    }

    updateProgress();

    function revealWish() {
        const reveal = document.getElementById('wishReveal');
        reveal.classList.remove('hidden');
        // Give the visitor a moment to see the last candle go out before scrolling
        setTimeout(() => {
            reveal.scrollIntoView({ behavior: window.PREFERS_REDUCED_MOTION ? 'auto' : 'smooth', block: 'center' });
        }, 350);
    }
});
