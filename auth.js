/* ============================================
   AUTH.JS — Authentication & Shared Init
   ============================================ */

(function () {
    'use strict';

    const AUTH_USERS_KEY = 'antigravity_users';
    const AUTH_SESSION_KEY = 'antigravity_session';

    // ========== Shared Background Init ==========
    function initBackground() {
        // Starfield
        const canvas = document.getElementById('starfield');
        if (canvas) {
            const ctx = canvas.getContext('2d');
            let stars = [];
            const COUNT = 150;

            function resize() {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
            }

            function create() {
                stars = [];
                for (let i = 0; i < COUNT; i++) {
                    stars.push({
                        x: Math.random() * canvas.width,
                        y: Math.random() * canvas.height,
                        size: Math.random() * 1.5 + 0.2,
                        speed: Math.random() * 0.25 + 0.05,
                        opacity: Math.random() * 0.7 + 0.2,
                        tw: Math.random() * 0.015 + 0.005,
                        to: Math.random() * Math.PI * 2,
                    });
                }
            }

            function draw(time) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                for (const s of stars) {
                    const t = Math.sin(time * s.tw + s.to) * 0.3 + 0.7;
                    ctx.globalAlpha = s.opacity * t;
                    ctx.fillStyle = '#c8d6f8';
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
                    ctx.fill();
                    s.y -= s.speed;
                    if (s.y < -5) { s.y = canvas.height + 5; s.x = Math.random() * canvas.width; }
                }
                ctx.globalAlpha = 1;
                requestAnimationFrame(draw);
            }

            resize();
            create();
            requestAnimationFrame(draw);
            window.addEventListener('resize', () => { resize(); create(); });
        }

        // Particles
        const pc = document.getElementById('particles');
        if (pc) {
            for (let i = 0; i < 12; i++) {
                const p = document.createElement('div');
                p.className = 'particle';
                p.style.left = Math.random() * 100 + '%';
                p.style.animationDelay = Math.random() * 8 + 's';
                p.style.animationDuration = (6 + Math.random() * 6) + 's';
                if (Math.random() > 0.5) {
                    p.style.background = '#b026ff';
                    p.style.boxShadow = '0 0 6px #b026ff';
                }
                pc.appendChild(p);
            }
        }
    }

    // ========== Toast ==========
    function showToast(msg) {
        const toast = document.getElementById('toast');
        const toastMsg = document.getElementById('toastMessage');
        if (!toast || !toastMsg) return;
        toastMsg.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => toast.classList.add('hidden'), 2500);
    }

    // ========== User Storage ==========
    function getUsers() {
        try { return JSON.parse(localStorage.getItem(AUTH_USERS_KEY)) || {}; } catch { return {}; }
    }

    function saveUsers(users) {
        localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
    }

    function setSession(user) {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
    }

    function getSession() {
        try { return JSON.parse(localStorage.getItem(AUTH_SESSION_KEY)); } catch { return null; }
    }

    function clearSession() {
        localStorage.removeItem(AUTH_SESSION_KEY);
    }

    // Expose auth utilities globally
    window.AGAuth = { getSession, clearSession, setSession, showToast };

    // ========== Page Detection ==========
    const pagePath = window.location.pathname;
    const isLogin = pagePath.endsWith('login.html');
    const isSignup = pagePath.endsWith('signup.html');
    const isHome = pagePath.endsWith('home.html');
    const isApp = pagePath.endsWith('index.html') || pagePath.endsWith('/');

    // ========== Auth Guard ==========
    const session = getSession();

    // If on protected page without session, redirect to login
    if ((isHome || isApp) && !session) {
        window.location.href = 'login.html';
        return;
    }

    // If on login/signup with active session, redirect to home
    if ((isLogin || isSignup) && session) {
        window.location.href = 'home.html';
        return;
    }

    // ========== Init Background ==========
    initBackground();

    // ========== Login Page Logic ==========
    if (isLogin) {
        const loginForm = document.getElementById('loginForm');
        const loginBtn = document.getElementById('loginBtn');
        const loginError = document.getElementById('loginError');
        const loginErrorMsg = document.getElementById('loginErrorMsg');
        const loginLoader = document.getElementById('loginLoader');
        const btnText = loginBtn.querySelector('.btn-text');
        const forgotLink = document.getElementById('forgotLink');

        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            loginError.classList.add('hidden');

            const username = document.getElementById('loginUser').value.trim().toLowerCase();
            const password = document.getElementById('loginPass').value;

            if (!username || !password) {
                showError('Please fill in all fields');
                return;
            }

            // Show loading
            btnText.classList.add('hidden');
            loginLoader.classList.remove('hidden');
            loginBtn.disabled = true;

            // Simulate auth delay
            setTimeout(() => {
                const users = getUsers();

                if (users[username] && users[username].password === password) {
                    setSession({
                        username: username,
                        name: users[username].name,
                        loginTime: Date.now()
                    });
                    showToast('ACCESS GRANTED');
                    setTimeout(() => {
                        window.location.href = 'home.html';
                    }, 600);
                } else {
                    btnText.classList.remove('hidden');
                    loginLoader.classList.add('hidden');
                    loginBtn.disabled = false;
                    showError('Invalid username or password');
                }
            }, 1200);
        });

        forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            showToast('RESET FEATURE COMING SOON');
        });

        function showError(msg) {
            loginErrorMsg.textContent = msg;
            loginError.classList.remove('hidden');
        }
    }

    // ========== Signup Page Logic ==========
    if (isSignup) {
        const signupForm = document.getElementById('signupForm');
        const signupBtn = document.getElementById('signupBtn');
        const signupError = document.getElementById('signupError');
        const signupErrorMsg = document.getElementById('signupErrorMsg');
        const signupLoader = document.getElementById('signupLoader');
        const btnText = signupBtn.querySelector('.btn-text');
        const passInput = document.getElementById('signupPass');
        const passStrength = document.getElementById('passStrength');
        const strengthFill = document.getElementById('strengthFill');
        const strengthText = document.getElementById('strengthText');

        // Password strength
        passInput.addEventListener('input', () => {
            const val = passInput.value;
            passStrength.classList.toggle('hidden', val.length === 0);
            let score = 0;
            if (val.length >= 4) score++;
            if (val.length >= 8) score++;
            if (/[A-Z]/.test(val)) score++;
            if (/[0-9]/.test(val)) score++;
            if (/[^A-Za-z0-9]/.test(val)) score++;

            const levels = [
                { w: '20%', c: '#ff2d95', t: 'WEAK' },
                { w: '40%', c: '#ff6b35', t: 'FAIR' },
                { w: '60%', c: '#ffae00', t: 'GOOD' },
                { w: '80%', c: '#00ccff', t: 'STRONG' },
                { w: '100%', c: '#00ff88', t: 'EXCELLENT' },
            ];

            const level = levels[Math.min(score, levels.length) - 1] || levels[0];
            strengthFill.style.width = level.w;
            strengthFill.style.background = level.c;
            strengthText.textContent = level.t;
            strengthText.style.color = level.c;
        });

        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            signupError.classList.add('hidden');

            const name = document.getElementById('signupName').value.trim();
            const username = document.getElementById('signupUser').value.trim().toLowerCase();
            const password = document.getElementById('signupPass').value;
            const confirm = document.getElementById('signupConfirm').value;

            if (!name || !username || !password || !confirm) {
                showSignupError('Please fill in all fields');
                return;
            }

            if (username.length < 3) {
                showSignupError('Username must be at least 3 characters');
                return;
            }

            if (password.length < 4) {
                showSignupError('Password must be at least 4 characters');
                return;
            }

            if (password !== confirm) {
                showSignupError('Passwords do not match');
                return;
            }

            const users = getUsers();
            if (users[username]) {
                showSignupError('Username already taken');
                return;
            }

            // Show loading
            btnText.classList.add('hidden');
            signupLoader.classList.remove('hidden');
            signupBtn.disabled = true;

            setTimeout(() => {
                users[username] = { name, password, created: Date.now() };
                saveUsers(users);
                setSession({ username, name, loginTime: Date.now() });
                showToast('IDENTITY CREATED');
                setTimeout(() => {
                    window.location.href = 'home.html';
                }, 600);
            }, 1000);
        });

        function showSignupError(msg) {
            signupErrorMsg.textContent = msg;
            signupError.classList.remove('hidden');
        }
    }

    // ========== Logout Handler (global) ==========
    document.addEventListener('DOMContentLoaded', () => {
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                clearSession();
                showToast('SESSION TERMINATED');
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 500);
            });
        }
    });

})();
