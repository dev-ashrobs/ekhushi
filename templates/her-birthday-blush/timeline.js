// Page 2: Our Story timeline
window.addEventListener('DOMContentLoaded', () => {
    const tp = config.timelinePage;

    document.title = tp.title || "Our Story";
    document.getElementById('timelineTitle').textContent = tp.title || "Our Story So Far";
    document.getElementById('timelineIntro').textContent = tp.intro || "";
    document.getElementById('timelineContinueBtn').textContent = tp.continueBtn || "Continue →";

    const list = document.getElementById('timelineList');
    (config.timeline || []).forEach((item, i) => {
        const row = document.createElement('div');
        row.className = 'timeline-item';
        row.style.transitionDelay = (i * 0.05) + 's';

        const icon = document.createElement('div');
        icon.className = 'timeline-icon';
        if (item.photoUrl) {
            const img = document.createElement('img');
            img.src = item.photoUrl;
            img.alt = item.title || "";
            icon.appendChild(img);
        } else {
            icon.textContent = item.emoji || '💗';
        }

        const body = document.createElement('div');
        body.className = 'timeline-body';
        body.innerHTML = `
            <div class="timeline-date">${item.date || ''}</div>
            <h3 class="timeline-title">${item.title || ''}</h3>
            <p class="timeline-text">${item.text || ''}</p>
        `;


        row.appendChild(icon);
        row.appendChild(body);
        list.appendChild(row);
    });

    // Reveal timeline items as they scroll into view
    // (shown immediately for visitors who prefer reduced motion)
    const items = document.querySelectorAll('.timeline-item');
    if (window.PREFERS_REDUCED_MOTION) {
        items.forEach(item => item.classList.add('revealed'));
    } else if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.2 });
        items.forEach(item => observer.observe(item));
    } else {
        items.forEach(item => item.classList.add('revealed'));
    }
});
