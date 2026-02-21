/* ============================================
   ANTI-GRAVITY NOTES — App Logic
   ============================================ */

(function () {
    'use strict';

    // ========== DOM References ==========
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const starfieldCanvas = $('#starfield');
    const waveformCanvas = $('#waveformCanvas');
    const micButton = $('#micButton');
    const micPanel = $('#micPanel');
    const micIcon = micPanel.querySelector('.mic-icon');
    const stopIcon = micPanel.querySelector('.stop-icon');
    const micHint = $('#micHint');
    const durationBadge = $('#durationBadge');
    const statusDot = $('#statusDot');
    const statusText = $('#statusText');
    const transcriptionArea = $('#transcriptionArea');
    const placeholderText = $('#placeholderText');
    const transcriptContent = $('#transcriptContent');
    const typingCursor = $('#typingCursor');
    const wordCount = $('#wordCount');
    const copyBtn = $('#copyBtn');
    const clearBtn = $('#clearBtn');
    const saveNoteBtn = $('#saveNoteBtn');
    const summaryContent = $('#summaryContent');
    const regenerateSummaryBtn = $('#regenerateSummaryBtn');
    const keywordsBar = $('#keywordsBar');
    const keywordsList = $('#keywordsList');
    const notesGrid = $('#notesGrid');
    const emptyNotes = $('#emptyNotes');
    const noteCount = $('#noteCount');
    const noteModal = $('#noteModal');
    const modalTitle = $('#modalTitle');
    const modalTranscript = $('#modalTranscript');
    const modalSummary = $('#modalSummary');
    const closeModalBtn = $('#closeModalBtn');
    const modalCopyBtn = $('#modalCopyBtn');
    const modalDownloadBtn = $('#modalDownloadBtn');
    const modalDeleteBtn = $('#modalDeleteBtn');
    const toast = $('#toast');
    const toastMessage = $('#toastMessage');
    const particlesContainer = $('#particles');

    // ========== State ==========
    let isRecording = false;
    let recognition = null;
    let audioContext = null;
    let analyser = null;
    let mediaStream = null;
    let animationFrameId = null;
    let fullTranscript = '';
    let interimTranscript = '';
    let recordingTimer = null;
    let recordingSeconds = 0;
    let currentModalNoteId = null;

    const STORAGE_KEY = 'antigravity_notes';

    // ========== Starfield ==========
    function initStarfield() {
        const ctx = starfieldCanvas.getContext('2d');
        let stars = [];
        const STAR_COUNT = 200;

        function resize() {
            starfieldCanvas.width = window.innerWidth;
            starfieldCanvas.height = window.innerHeight;
        }

        function createStars() {
            stars = [];
            for (let i = 0; i < STAR_COUNT; i++) {
                stars.push({
                    x: Math.random() * starfieldCanvas.width,
                    y: Math.random() * starfieldCanvas.height,
                    size: Math.random() * 1.8 + 0.2,
                    speed: Math.random() * 0.3 + 0.05,
                    opacity: Math.random() * 0.8 + 0.2,
                    twinkleSpeed: Math.random() * 0.02 + 0.005,
                    twinkleOffset: Math.random() * Math.PI * 2,
                });
            }
        }

        function drawStars(time) {
            ctx.clearRect(0, 0, starfieldCanvas.width, starfieldCanvas.height);
            for (const s of stars) {
                const twinkle = Math.sin(time * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.7;
                ctx.globalAlpha = s.opacity * twinkle;
                ctx.fillStyle = '#c8d6f8';
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
                ctx.fill();

                // Subtle glow
                if (s.size > 1) {
                    ctx.globalAlpha = s.opacity * twinkle * 0.15;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, s.size * 3, 0, Math.PI * 2);
                    ctx.fill();
                }

                s.y -= s.speed;
                if (s.y < -5) {
                    s.y = starfieldCanvas.height + 5;
                    s.x = Math.random() * starfieldCanvas.width;
                }
            }
            ctx.globalAlpha = 1;
            requestAnimationFrame(drawStars);
        }

        resize();
        createStars();
        requestAnimationFrame(drawStars);
        window.addEventListener('resize', () => { resize(); createStars(); });
    }

    // ========== Floating Particles ==========
    function initParticles() {
        for (let i = 0; i < 15; i++) {
            const p = document.createElement('div');
            p.className = 'particle';
            p.style.left = Math.random() * 100 + '%';
            p.style.animationDelay = Math.random() * 8 + 's';
            p.style.animationDuration = (6 + Math.random() * 6) + 's';
            if (Math.random() > 0.5) {
                p.style.background = '#b026ff';
                p.style.boxShadow = '0 0 6px #b026ff';
            }
            particlesContainer.appendChild(p);
        }
    }

    // ========== Waveform Visualization ==========
    function initWaveform() {
        const ctx = waveformCanvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        function resize() {
            const rect = waveformCanvas.getBoundingClientRect();
            waveformCanvas.width = rect.width * dpr;
            waveformCanvas.height = rect.height * dpr;
            ctx.scale(dpr, dpr);
        }

        resize();
        window.addEventListener('resize', resize);

        function drawIdle(time) {
            const w = waveformCanvas.width / dpr;
            const h = waveformCanvas.height / dpr;
            ctx.clearRect(0, 0, w, h);

            const barCount = 64;
            const barWidth = w / barCount - 1;

            for (let i = 0; i < barCount; i++) {
                const baseH = 3;
                const wave = Math.sin((time * 0.001) + i * 0.15) * 2;
                const barH = baseH + wave;
                const x = i * (barWidth + 1);
                const y = (h - barH) / 2;

                ctx.fillStyle = `rgba(0, 240, 255, 0.15)`;
                ctx.fillRect(x, y, barWidth, barH);
            }

            if (!isRecording) {
                animationFrameId = requestAnimationFrame(drawIdle);
            }
        }

        animationFrameId = requestAnimationFrame(drawIdle);

        return { ctx, resize };
    }

    function drawLiveWaveform(ctx) {
        if (!analyser) return;

        const dpr = window.devicePixelRatio || 1;
        const w = waveformCanvas.width / dpr;
        const h = waveformCanvas.height / dpr;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        function draw() {
            if (!isRecording) return;
            analyser.getByteFrequencyData(dataArray);
            ctx.clearRect(0, 0, w, h);

            const barCount = 64;
            const step = Math.floor(bufferLength / barCount);
            const barWidth = w / barCount - 1;

            for (let i = 0; i < barCount; i++) {
                const val = dataArray[i * step] / 255;
                const barH = Math.max(3, val * h * 0.85);
                const x = i * (barWidth + 1);
                const y = (h - barH) / 2;

                const gradient = ctx.createLinearGradient(x, y, x, y + barH);
                gradient.addColorStop(0, `rgba(0, 240, 255, ${0.4 + val * 0.6})`);
                gradient.addColorStop(0.5, `rgba(100, 130, 255, ${0.3 + val * 0.5})`);
                gradient.addColorStop(1, `rgba(176, 38, 255, ${0.3 + val * 0.5})`);

                ctx.fillStyle = gradient;
                ctx.fillRect(x, y, barWidth, barH);

                // Top glow
                ctx.fillStyle = `rgba(0, 240, 255, ${val * 0.3})`;
                ctx.fillRect(x, y - 1, barWidth, 2);
            }

            animationFrameId = requestAnimationFrame(draw);
        }

        draw();
    }

    // ========== Speech Recognition ==========
    function initSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            micHint.textContent = 'Speech recognition not supported in this browser. Try Chrome!';
            micButton.disabled = true;
            return null;
        }

        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        rec.onresult = (e) => {
            let interim = '';
            let final = '';

            for (let i = e.resultIndex; i < e.results.length; i++) {
                const transcript = e.results[i][0].transcript;
                if (e.results[i].isFinal) {
                    final += transcript + ' ';
                } else {
                    interim += transcript;
                }
            }

            if (final) {
                fullTranscript += final;
            }
            interimTranscript = interim;

            updateTranscriptionUI();
        };

        rec.onerror = (e) => {
            console.error('Speech recognition error:', e.error);
            if (e.error === 'not-allowed') {
                showToast('MICROPHONE ACCESS DENIED');
            } else if (e.error !== 'aborted') {
                showToast('RECOGNITION ERROR: ' + e.error.toUpperCase());
            }
            if (isRecording) stopRecording();
        };

        rec.onend = () => {
            // Auto-restart if still recording (browser can stop it)
            if (isRecording) {
                try { rec.start(); } catch (err) { /* ignore */ }
            }
        };

        return rec;
    }

    // ========== Recording Controls ==========
    async function startRecording() {
        try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            showToast('MICROPHONE ACCESS DENIED');
            return;
        }

        // Audio context for waveform
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaStreamSource(mediaStream);
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.75;
        source.connect(analyser);

        // Recognition
        recognition = initSpeechRecognition();
        if (!recognition) return;

        try {
            recognition.start();
        } catch (err) {
            showToast('FAILED TO START RECOGNITION');
            return;
        }

        isRecording = true;
        micPanel.classList.add('recording');
        micIcon.classList.add('hidden');
        stopIcon.classList.remove('hidden');
        micHint.textContent = 'Recording in progress... Tap to stop';
        statusDot.classList.add('active');
        statusText.textContent = 'RECORDING';
        typingCursor.classList.remove('hidden');

        // Duration timer
        recordingSeconds = 0;
        durationBadge.textContent = '00:00';
        recordingTimer = setInterval(() => {
            recordingSeconds++;
            const mins = String(Math.floor(recordingSeconds / 60)).padStart(2, '0');
            const secs = String(recordingSeconds % 60).padStart(2, '0');
            durationBadge.textContent = `${mins}:${secs}`;
        }, 1000);

        // Start live waveform
        cancelAnimationFrame(animationFrameId);
        const ctx = waveformCanvas.getContext('2d');
        drawLiveWaveform(ctx);
    }

    function stopRecording() {
        isRecording = false;
        micPanel.classList.remove('recording');
        micIcon.classList.remove('hidden');
        stopIcon.classList.add('hidden');
        micHint.textContent = 'Tap the holographic mic to begin capture';
        statusDot.classList.remove('active');
        statusText.textContent = 'PROCESSING';
        typingCursor.classList.add('hidden');

        clearInterval(recordingTimer);

        if (recognition) {
            recognition.stop();
            recognition = null;
        }

        if (mediaStream) {
            mediaStream.getTracks().forEach(t => t.stop());
            mediaStream = null;
        }

        if (audioContext) {
            audioContext.close();
            audioContext = null;
            analyser = null;
        }

        // Restart idle waveform
        cancelAnimationFrame(animationFrameId);
        const waveCtx = waveformCanvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        function drawIdle(time) {
            const w = waveformCanvas.width / dpr;
            const h = waveformCanvas.height / dpr;
            waveCtx.clearRect(0, 0, w, h);
            const barCount = 64;
            const barWidth = w / barCount - 1;
            for (let i = 0; i < barCount; i++) {
                const baseH = 3;
                const wave = Math.sin((time * 0.001) + i * 0.15) * 2;
                const barH = baseH + wave;
                const x = i * (barWidth + 1);
                const y = (h - barH) / 2;
                waveCtx.fillStyle = `rgba(0, 240, 255, 0.15)`;
                waveCtx.fillRect(x, y, barWidth, barH);
            }
            animationFrameId = requestAnimationFrame(drawIdle);
        }
        animationFrameId = requestAnimationFrame(drawIdle);

        // Process: generate summary
        if (fullTranscript.trim()) {
            generateSummary(fullTranscript.trim());
            statusText.textContent = 'STANDBY';
        } else {
            statusText.textContent = 'STANDBY';
        }
    }

    // ========== Transcription UI ==========
    function updateTranscriptionUI() {
        const combined = fullTranscript + interimTranscript;

        if (combined.trim()) {
            placeholderText.classList.add('hidden');
            const finalSpan = fullTranscript;
            const interimSpan = interimTranscript ? `<span class="interim">${escapeHtml(interimTranscript)}</span>` : '';
            transcriptContent.innerHTML = escapeHtml(finalSpan) + interimSpan;
            transcriptionArea.scrollTop = transcriptionArea.scrollHeight;

            const words = combined.trim().split(/\s+/).filter(Boolean).length;
            wordCount.textContent = `${words} word${words !== 1 ? 's' : ''}`;

            copyBtn.disabled = false;
            clearBtn.disabled = false;
            saveNoteBtn.disabled = false;
        } else {
            placeholderText.classList.remove('hidden');
            transcriptContent.innerHTML = '';
            wordCount.textContent = '0 words';
            copyBtn.disabled = true;
            clearBtn.disabled = true;
            saveNoteBtn.disabled = true;
        }
    }

    // ========== AI Summarization (Client-Side) ==========
    function generateSummary(text) {
        if (!text || text.trim().length < 20) {
            summaryContent.innerHTML = `<div class="summary-placeholder">
                <div class="ai-orb"><div class="orb-core"></div><div class="orb-ring"></div></div>
                <span>Not enough text to generate a summary</span>
            </div>`;
            return;
        }

        // Show loading state
        summaryContent.innerHTML = `<div class="summary-placeholder">
            <div class="ai-orb"><div class="orb-core"></div><div class="orb-ring"></div></div>
            <span>Analyzing and summarizing...</span>
        </div>`;

        // Simulate processing delay
        setTimeout(() => {
            const summary = extractiveSummarize(text);
            const keywords = extractKeywords(text);

            summaryContent.innerHTML = `<div class="summary-text">${escapeHtml(summary)}</div>`;
            regenerateSummaryBtn.disabled = false;

            // Keywords
            if (keywords.length > 0) {
                keywordsBar.classList.remove('hidden');
                keywordsList.innerHTML = keywords.map((kw, i) =>
                    `<span class="keyword-tag" style="animation-delay: ${i * 0.1}s">${escapeHtml(kw.toUpperCase())}</span>`
                ).join('');
            }
        }, 800);
    }

    function extractiveSummarize(text) {
        const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
        if (sentences.length <= 2) return text.trim();

        // Score sentences by word importance (TF-IDF-like)
        const allWords = text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 3);
        const wordFreq = {};
        allWords.forEach(w => { wordFreq[w] = (wordFreq[w] || 0) + 1; });

        // Stop words
        const stopWords = new Set([
            'this', 'that', 'with', 'from', 'have', 'been', 'will', 'would', 'could', 'should',
            'about', 'which', 'their', 'there', 'where', 'when', 'what', 'were', 'they', 'them',
            'then', 'than', 'these', 'those', 'each', 'every', 'some', 'also', 'very', 'just',
            'more', 'most', 'much', 'many', 'such', 'only', 'into', 'over', 'your', 'does',
            'like', 'being', 'other', 'after', 'before', 'make', 'made', 'itself', 'really'
        ]);

        const scoredSentences = sentences.map((sentence, idx) => {
            const words = sentence.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w));
            let score = 0;
            words.forEach(w => { score += (wordFreq[w] || 0); });
            // Boost first sentence
            if (idx === 0) score *= 1.5;
            // Normalize by length
            score = words.length > 0 ? score / words.length : 0;
            return { sentence: sentence.trim(), score, idx };
        });

        // Pick top sentences (up to 3)
        const topCount = Math.min(3, Math.ceil(sentences.length * 0.4));
        const top = scoredSentences.sort((a, b) => b.score - a.score).slice(0, topCount);
        // Restore original order
        top.sort((a, b) => a.idx - b.idx);

        return top.map(s => s.sentence).join(' ');
    }

    function extractKeywords(text) {
        const stopWords = new Set([
            'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was',
            'one', 'our', 'out', 'has', 'his', 'its', 'how', 'man', 'new', 'now', 'old', 'see',
            'way', 'who', 'did', 'get', 'let', 'say', 'she', 'too', 'use', 'will', 'have', 'been',
            'this', 'that', 'with', 'from', 'they', 'them', 'than', 'then', 'what', 'when', 'where',
            'which', 'their', 'there', 'about', 'would', 'could', 'should', 'these', 'those', 'just',
            'also', 'very', 'much', 'many', 'some', 'more', 'most', 'such', 'only', 'like', 'into',
            'over', 'your', 'does', 'really', 'being', 'other', 'after', 'before', 'make', 'made',
            'each', 'every', 'itself', 'want', 'going', 'thing', 'think', 'know', 'well', 'take'
        ]);

        const words = text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w));
        const freq = {};
        words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

        return Object.entries(freq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([word]) => word);
    }

    // ========== Notes CRUD ==========
    function loadNotes() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        } catch {
            return [];
        }
    }

    function saveNotes(notes) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    }

    function renderNotes() {
        const notes = loadNotes();
        noteCount.textContent = `${notes.length} note${notes.length !== 1 ? 's' : ''}`;

        if (notes.length === 0) {
            emptyNotes.classList.remove('hidden');
            // Remove all note cards
            notesGrid.querySelectorAll('.note-card').forEach(c => c.remove());
            return;
        }

        emptyNotes.classList.add('hidden');
        // Remove existing note cards
        notesGrid.querySelectorAll('.note-card').forEach(c => c.remove());

        notes.sort((a, b) => b.timestamp - a.timestamp).forEach((note, i) => {
            const card = document.createElement('div');
            card.className = 'note-card';
            card.style.animationDelay = `${i * 0.08}s`;
            card.dataset.noteId = note.id;

            const date = new Date(note.timestamp);
            const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
            const wc = note.text.trim().split(/\s+/).filter(Boolean).length;

            card.innerHTML = `
                <div class="note-card-header">
                    <span class="note-date">${dateStr} • ${timeStr}</span>
                    <span class="note-word-count">${wc} WORDS</span>
                </div>
                <div class="note-preview">${escapeHtml(note.text)}</div>
                ${note.summary ? `<div class="note-summary-preview">AI: ${escapeHtml(note.summary)}</div>` : ''}
            `;

            card.addEventListener('click', () => openNoteModal(note.id));
            notesGrid.appendChild(card);
        });
    }

    function saveCurrentNote() {
        const text = fullTranscript.trim();
        if (!text) return;

        const summaryEl = summaryContent.querySelector('.summary-text');
        const summary = summaryEl ? summaryEl.textContent : '';
        const keywordTags = keywordsList.querySelectorAll('.keyword-tag');
        const keywords = Array.from(keywordTags).map(t => t.textContent);

        const note = {
            id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
            text,
            summary,
            keywords,
            timestamp: Date.now(),
            duration: recordingSeconds,
        };

        const notes = loadNotes();
        notes.push(note);
        saveNotes(notes);
        renderNotes();
        showToast('NOTE SAVED SUCCESSFULLY');

        // Reset transcription
        fullTranscript = '';
        interimTranscript = '';
        updateTranscriptionUI();
        resetSummary();
    }

    function deleteNote(id) {
        let notes = loadNotes();
        notes = notes.filter(n => n.id !== id);
        saveNotes(notes);
        renderNotes();
        closeModal();
        showToast('NOTE DELETED');
    }

    // ========== Modal ==========
    function openNoteModal(id) {
        const notes = loadNotes();
        const note = notes.find(n => n.id === id);
        if (!note) return;

        currentModalNoteId = id;
        const date = new Date(note.timestamp);
        modalTitle.textContent = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) +
            ' • ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        modalTranscript.textContent = note.text;
        modalSummary.textContent = note.summary || 'No summary available.';
        noteModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        noteModal.classList.add('hidden');
        document.body.style.overflow = '';
        currentModalNoteId = null;
    }

    // ========== Toast ==========
    function showToast(msg) {
        toastMessage.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => {
            toast.classList.add('hidden');
        }, 2500);
    }

    // ========== Helpers ==========
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function resetSummary() {
        summaryContent.innerHTML = `<div class="summary-placeholder">
            <div class="ai-orb"><div class="orb-core"></div><div class="orb-ring"></div></div>
            <span>AI summary will generate automatically after transcription</span>
        </div>`;
        keywordsBar.classList.add('hidden');
        keywordsList.innerHTML = '';
        regenerateSummaryBtn.disabled = true;
    }

    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            showToast('COPIED TO CLIPBOARD');
        }).catch(() => {
            // Fallback
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            showToast('COPIED TO CLIPBOARD');
        });
    }

    function downloadText(text, filename) {
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        showToast('NOTE DOWNLOADED');
    }

    // ========== Event Listeners ==========
    micButton.addEventListener('click', () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    });

    copyBtn.addEventListener('click', () => {
        const text = fullTranscript.trim();
        if (text) copyToClipboard(text);
    });

    clearBtn.addEventListener('click', () => {
        fullTranscript = '';
        interimTranscript = '';
        updateTranscriptionUI();
        resetSummary();
        showToast('TRANSCRIPTION CLEARED');
    });

    saveNoteBtn.addEventListener('click', saveCurrentNote);

    regenerateSummaryBtn.addEventListener('click', () => {
        if (fullTranscript.trim()) {
            generateSummary(fullTranscript.trim());
            showToast('REGENERATING SUMMARY');
        }
    });

    closeModalBtn.addEventListener('click', closeModal);

    noteModal.addEventListener('click', (e) => {
        if (e.target === noteModal) closeModal();
    });

    modalCopyBtn.addEventListener('click', () => {
        const text = modalTranscript.textContent;
        if (text) copyToClipboard(text);
    });

    modalDownloadBtn.addEventListener('click', () => {
        const text = modalTranscript.textContent;
        const summary = modalSummary.textContent;
        const content = `TRANSCRIPT:\n${text}\n\nAI SUMMARY:\n${summary}`;
        downloadText(content, `note_${currentModalNoteId}.txt`);
    });

    modalDeleteBtn.addEventListener('click', () => {
        if (currentModalNoteId) {
            deleteNote(currentModalNoteId);
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!noteModal.classList.contains('hidden')) {
                closeModal();
            }
        }
        // Ctrl+M to toggle recording
        if (e.ctrlKey && e.key === 'm') {
            e.preventDefault();
            micButton.click();
        }
    });

    // ========== Init ==========
    function init() {
        initStarfield();
        initParticles();
        initWaveform();
        renderNotes();
    }

    // Wait for fonts
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(init);
    } else {
        window.addEventListener('load', init);
    }
})();
