/* ============================================
   HOME.JS — Homepage Dashboard Logic
   ============================================ */

(function () {
    'use strict';

    const NOTES_KEY = 'antigravity_notes';

    const session = window.AGAuth.getSession();
    if (!session) return;

    // ========== Populate User Info ==========
    const userAvatar = document.getElementById('userAvatar');
    const userName = document.getElementById('userName');
    const heroGreeting = document.getElementById('heroGreeting');

    if (userAvatar) {
        userAvatar.textContent = (session.name || session.username || 'A').charAt(0).toUpperCase();
    }

    if (userName) {
        userName.textContent = (session.name || session.username || 'Agent').toUpperCase();
    }

    if (heroGreeting) {
        const hour = new Date().getHours();
        let greeting = 'WELCOME BACK';
        if (hour < 12) greeting = 'GOOD MORNING';
        else if (hour < 17) greeting = 'GOOD AFTERNOON';
        else greeting = 'GOOD EVENING';
        heroGreeting.textContent = `${greeting}, ${(session.name || session.username || 'AGENT').toUpperCase()}`;
    }

    // ========== Stats ==========
    function loadNotes() {
        try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || []; } catch { return []; }
    }

    const notes = loadNotes();
    const statNotes = document.getElementById('statNotes');
    const statWords = document.getElementById('statWords');
    const statTime = document.getElementById('statTime');

    if (statNotes) statNotes.textContent = notes.length;

    if (statWords) {
        const totalWords = notes.reduce((sum, n) => {
            return sum + (n.text ? n.text.trim().split(/\s+/).filter(Boolean).length : 0);
        }, 0);
        statWords.textContent = totalWords >= 1000 ? (totalWords / 1000).toFixed(1) + 'k' : totalWords;
    }

    if (statTime) {
        const totalSecs = notes.reduce((sum, n) => sum + (n.duration || 0), 0);
        if (totalSecs >= 3600) {
            statTime.textContent = (totalSecs / 3600).toFixed(1) + 'h';
        } else if (totalSecs >= 60) {
            statTime.textContent = Math.floor(totalSecs / 60) + 'm';
        } else {
            statTime.textContent = totalSecs + 's';
        }
    }

    // ========== Recent Notes ==========
    const recentGrid = document.getElementById('recentGrid');
    const emptyRecent = document.getElementById('emptyRecent');

    if (recentGrid && notes.length > 0) {
        if (emptyRecent) emptyRecent.classList.add('hidden');

        const recent = notes.sort((a, b) => b.timestamp - a.timestamp).slice(0, 3);

        recent.forEach((note, i) => {
            const card = document.createElement('div');
            card.className = 'note-card';
            card.style.animationDelay = `${i * 0.1}s`;

            const date = new Date(note.timestamp);
            const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
            const wc = note.text ? note.text.trim().split(/\s+/).filter(Boolean).length : 0;

            card.innerHTML = `
                <div class="note-card-header">
                    <span class="note-date">${dateStr} • ${timeStr}</span>
                    <span class="note-word-count">${wc} WORDS</span>
                </div>
                <div class="note-preview">${escapeHtml(note.text || '')}</div>
                ${note.summary ? `<div class="note-summary-preview">AI: ${escapeHtml(note.summary)}</div>` : ''}
            `;

            card.addEventListener('click', () => {
                window.location.href = 'index.html#savedNotesSection';
            });

            recentGrid.appendChild(card);
        });
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ========== Animate Stats (count up) ==========
    function animateValue(el, target, duration) {
        if (!el) return;
        const suffix = el.textContent.replace(/[\d.]/g, '');
        const isFloat = el.textContent.includes('.');
        const start = 0;
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const current = isFloat
                ? (start + (parseFloat(target) - start) * eased).toFixed(1)
                : Math.floor(start + (parseInt(target) - start) * eased);
            el.textContent = current + suffix;
            if (progress < 1) requestAnimationFrame(update);
        }

        requestAnimationFrame(update);
    }

    // Delay animation to sync with fade-in
    setTimeout(() => {
        animateValue(statNotes, parseInt(statNotes?.textContent) || 0, 800);
        animateValue(statWords, parseFloat(statWords?.textContent) || 0, 1000);
    }, 500);

})();
