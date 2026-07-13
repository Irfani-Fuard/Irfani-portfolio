/* ============================================================
   MAIN.JS — Portfolio interactions (vanilla JS, no dependencies)
   ============================================================ */
(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ----------------------------------------------------------
     1. NAVBAR — scroll blur, hide-on-scroll-down, active link
  ---------------------------------------------------------- */
  (function navbar() {
    const nav = document.getElementById('navbar');
    const toggle = document.getElementById('navToggle');
    const links = document.getElementById('navLinks');
    if (!nav) return;

    let ticking = false;

    function onScroll() {
      const y = window.scrollY;
      nav.classList.toggle('scrolled', y > 20);
      nav.classList.toggle('nav-visible', y > 60);
      ticking = false;
    }

    onScroll();

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(onScroll);
        ticking = true;
      }
    }, { passive: true });

    if (toggle && links) {
      toggle.addEventListener('click', () => {
        const isOpen = links.classList.toggle('open');
        toggle.classList.toggle('open', isOpen);
        toggle.setAttribute('aria-expanded', String(isOpen));
      });
      links.querySelectorAll('a').forEach((a) => {
        a.addEventListener('click', () => {
          links.classList.remove('open');
          toggle.classList.remove('open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Active-link highlighting via IntersectionObserver
    const sections = document.querySelectorAll('main section[id]');
    const navLinkMap = new Map();
    document.querySelectorAll('.nav-link[href^="#"]').forEach((a) => {
      navLinkMap.set(a.getAttribute('href').slice(1), a);
    });
    if (sections.length && 'IntersectionObserver' in window) {
      const navObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const link = navLinkMap.get(entry.target.id);
          if (!link) return;
          if (entry.isIntersecting) {
            navLinkMap.forEach((l) => l.classList.remove('active'));
            link.classList.add('active');
          }
        });
      }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
      sections.forEach((s) => navObserver.observe(s));
    }
  })();

  /* ----------------------------------------------------------
     2. SCROLL PROGRESS BAR
  ---------------------------------------------------------- */
  (function scrollProgress() {
    const bar = document.getElementById('scrollProgress');
    if (!bar) return;
    function update() {
      const h = document.documentElement;
      const scrollTop = h.scrollTop || document.body.scrollTop;
      const scrollHeight = (h.scrollHeight || document.body.scrollHeight) - h.clientHeight;
      const pct = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
      bar.style.width = pct + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  })();

  /* ----------------------------------------------------------
     3. CURSOR GLOW (desktop only, mouse-follow)
  ---------------------------------------------------------- */
  (function cursorGlow() {
    const glow = document.getElementById('cursorGlow');
    if (!glow || prefersReducedMotion || window.matchMedia('(pointer: coarse)').matches) {
      if (glow) glow.style.display = 'none';
      return;
    }
    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let cx = mx, cy = my;
    window.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    function loop() {
      cx += (mx - cx) * 0.12;
      cy += (my - cy) * 0.12;
      glow.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  })();

  /* ----------------------------------------------------------
     4. PARTICLES CANVAS (lightweight, capped particle count)
  ---------------------------------------------------------- */
  (function particles() {
    const canvas = document.getElementById('particlesCanvas');
    if (!canvas || prefersReducedMotion) return;
    const ctx = canvas.getContext('2d');
    let w, h, particlesArr;
    const COUNT = window.innerWidth < 700 ? 26 : 55;

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    function makeParticle() {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        a: Math.random() * 0.5 + 0.15,
      };
    }
    function init() {
      resize();
      particlesArr = Array.from({ length: COUNT }, makeParticle);
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      particlesArr.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(129, 140, 248, ${p.a})`;
        ctx.fill();
      });
      requestAnimationFrame(tick);
    }
    init();
    tick();
    window.addEventListener('resize', () => { resize(); }, { passive: true });
  })();

  /* ----------------------------------------------------------
     5. INTERSECTION OBSERVER — reveal-on-scroll (fires once)
  ---------------------------------------------------------- */
  (function revealOnScroll() {
    const targets = document.querySelectorAll('.reveal, .stack-panel, .timeline-item, .process-card, .edu-item');
    if (!('IntersectionObserver' in window) || !targets.length) {
      targets.forEach((t) => t.classList.add('in-view'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
    targets.forEach((t) => obs.observe(t));
  })();

  /* ----------------------------------------------------------
     6. STAGGERED REVEAL for elements sharing a parent
        (adds incremental transition-delay before observing)
  ---------------------------------------------------------- */
  (function staggerGroups() {
    document.querySelectorAll('[data-stagger]').forEach((group) => {
      const children = group.querySelectorAll('.reveal');
      children.forEach((child, i) => {
        child.style.transitionDelay = prefersReducedMotion ? '0ms' : `${i * 90}ms`;
      });
    });
    // stagger tech chips within each panel via CSS var
    document.querySelectorAll('.stack-panel').forEach((panel) => {
      panel.querySelectorAll('.tech-chip').forEach((chip, i) => {
        chip.style.setProperty('--chip-i', i);
      });
    });
  })();

  /* ----------------------------------------------------------
     7. EXPERIENCE TIMELINE progress fill
  ---------------------------------------------------------- */
  (function timelineFill() {
    const track = document.querySelector('.timeline-track-fill');
    const timeline = document.querySelector('.timeline');
    if (!track || !timeline) return;
    function update() {
      const rect = timeline.getBoundingClientRect();
      const viewH = window.innerHeight;
      const total = rect.height;
      const visible = Math.min(Math.max(viewH * 0.75 - rect.top, 0), total);
      const pct = total > 0 ? (visible / total) * 100 : 0;
      track.style.height = pct + '%';
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  })();

  /* ----------------------------------------------------------
     8. TILT + MOUSE-GLOW for glass panels (tech stack, hero code)
  ---------------------------------------------------------- */
  (function tiltPanels() {
    if (prefersReducedMotion) return;
    const panels = document.querySelectorAll('.stack-panel');
    panels.forEach((panel) => {
      const inner = panel.querySelector('.stack-panel-inner');
      panel.addEventListener('mousemove', (e) => {
        const rect = panel.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateX = (0.5 - py) * 6;
        const rotateY = (px - 0.5) * 6;
        panel.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
        if (inner) {
          inner.style.setProperty('--mx', `${px * 100}%`);
          inner.style.setProperty('--my', `${py * 100}%`);
        }
      });
      panel.addEventListener('mouseleave', () => {
        panel.style.transform = 'perspective(900px) rotateX(0) rotateY(0) translateY(0)';
      });
    });
  })();

  /* ----------------------------------------------------------
     9. MAGNETIC BUTTONS
  ---------------------------------------------------------- */
  (function magneticButtons() {
    if (prefersReducedMotion || window.matchMedia('(pointer: coarse)').matches) return;
    document.querySelectorAll('.btn').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;
        btn.style.transform = `translate(${x * 0.18}px, ${y * 0.3}px)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });
  })();

  /* ----------------------------------------------------------
     9b. HERO CINEMATIC VIDEO CONTROLS
  ---------------------------------------------------------- */
  (function heroVideoControls() {
    const bgVideo = document.getElementById('heroBgVideo');
    const fgVideo = document.getElementById('heroFgVideo');
    const playBtn = document.getElementById('heroPlayToggle');
    const muteBtn = document.getElementById('heroMuteToggle');
    const playIcon = document.getElementById('heroPlayIcon');
    const muteIcon = document.getElementById('heroMuteIcon');
    const soundHint = document.getElementById('heroSoundHint');
    if (!bgVideo || !fgVideo || !playBtn || !muteBtn) return;

    let isPlaying = true;
    let isMuted = true;

    const PAUSE_ICON = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
    const PLAY_ICON = '<polygon points="5 3 19 12 5 21 5 3"/>';
    const MUTED_ICON = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    const UNMUTED_ICON = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';

    function syncVideos(action) {
      [fgVideo, bgVideo].forEach((v) => {
        if (!v) return;
        if (action === 'play') v.play().catch(() => {});
        else v.pause();
      });
    }

    function hideHint() {
      if (soundHint) soundHint.classList.add('is-hidden');
    }

    playBtn.addEventListener('click', () => {
      isPlaying = !isPlaying;
      syncVideos(isPlaying ? 'play' : 'pause');
      playIcon.innerHTML = isPlaying ? PAUSE_ICON : PLAY_ICON;
      playBtn.setAttribute('aria-label', isPlaying ? 'Pause video' : 'Play video');
    });

    muteBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      fgVideo.muted = isMuted;
      bgVideo.muted = true; // background layer stays muted, it's ambient only
      muteIcon.innerHTML = isMuted ? MUTED_ICON : UNMUTED_ICON;
      muteBtn.setAttribute('aria-label', isMuted ? 'Unmute video' : 'Mute video');
      hideHint();
    });

    setTimeout(hideHint, 4200);
  })();

  /* ----------------------------------------------------------
     10. TYPED-TEXT EFFECT (hero role rotation)
  ---------------------------------------------------------- */
  (function typedText() {
    const el = document.getElementById('typedText');
    if (!el) return;
    const phrases = [
      'Software Engineer',
      'Full-Stack Developer',
      'Travel Platform Specialist',
      'API & Payment Integration Expert',
    ];
    if (prefersReducedMotion) {
      el.textContent = phrases[0];
      return;
    }
    let pIndex = 0, charIndex = 0, deleting = false;

    function tick() {
      const current = phrases[pIndex];
      if (!deleting) {
        charIndex++;
        el.textContent = current.slice(0, charIndex);
        if (charIndex === current.length) {
          deleting = true;
          setTimeout(tick, 1700);
          return;
        }
      } else {
        charIndex--;
        el.textContent = current.slice(0, charIndex);
        if (charIndex === 0) {
          deleting = false;
          pIndex = (pIndex + 1) % phrases.length;
        }
      }
      setTimeout(tick, deleting ? 35 : 55);
    }
    tick();
  })();

  /* ----------------------------------------------------------
     11. ANIMATED STAT COUNTERS (fires once, in view)
  ---------------------------------------------------------- */
  (function counters() {
    const nums = document.querySelectorAll('.stat-number[data-count]');
    if (!nums.length) return;
    function animateCount(el) {
      const target = parseInt(el.getAttribute('data-count'), 10) || 0;
      if (prefersReducedMotion) { el.textContent = target + '+'; return; }
      const duration = 1400;
      const start = performance.now();
      function step(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(eased * target) + (progress === 1 ? '+' : '');
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.6 });
      nums.forEach((n) => obs.observe(n));
    } else {
      nums.forEach(animateCount);
    }
  })();

  /* ----------------------------------------------------------
     12. BACK TO TOP
  ---------------------------------------------------------- */
  (function backToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 700);
    }, { passive: true });
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  })();

  /* ----------------------------------------------------------
     13. CONTACT FORM — validation + success state
  ---------------------------------------------------------- */
  (function contactForm() {
    const form = document.getElementById('contactForm');
    const note = document.getElementById('formNote');
    if (!form || !note) return;

    const RECIPIENT_EMAIL = 'idtfvr@gmail.com';
    const CSRF_ENDPOINT = 'php/csrf.php';
    const SEND_ENDPOINT = 'php/send-mail.php';

    const submitBtn = document.getElementById('contactSubmitBtn');
    const csrfInput = document.getElementById('csrfToken');
    const nameField = form.querySelector('#name');
    const emailField = form.querySelector('#email');
    const messageField = form.querySelector('#message');

    /* ---------- CSRF token bootstrap ---------- */
    function fetchCsrfToken() {
      fetch(CSRF_ENDPOINT, { credentials: 'same-origin' })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.csrf_token && csrfInput) csrfInput.value = data.csrf_token;
        })
        .catch(() => { /* token will be re-requested on submit if missing */ });
    }
    fetchCsrfToken();

    /* ---------- Validation rules ---------- */
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function setFieldError(field, message) {
      const group = field.closest('.form-group');
      const errorEl = document.getElementById(field.id + 'Error');
      const hasError = Boolean(message);
      group.classList.toggle('error', hasError);
      if (errorEl) errorEl.textContent = message || '';
      field.setAttribute('aria-invalid', hasError ? 'true' : 'false');
      return !hasError;
    }

    function validateName() {
      const value = nameField.value.trim();
      if (!value) return setFieldError(nameField, 'Name is required.');
      if (value.length < 3) return setFieldError(nameField, 'Name must be at least 3 characters.');
      return setFieldError(nameField, '');
    }

    function validateEmail() {
      const value = emailField.value.trim();
      if (!value) return setFieldError(emailField, 'Email is required.');
      if (!EMAIL_RE.test(value)) return setFieldError(emailField, 'Please enter a valid email address.');
      return setFieldError(emailField, '');
    }

    function validateMessage() {
      const value = messageField.value.trim();
      if (!value) return setFieldError(messageField, 'Message is required.');
      if (value.length < 10) return setFieldError(messageField, 'Message must be at least 10 characters.');
      return setFieldError(messageField, '');
    }

    function validateAll() {
      const validName = validateName();
      const validEmail = validateEmail();
      const validMessage = validateMessage();
      return validName && validEmail && validMessage;
    }

    nameField.addEventListener('blur', validateName);
    emailField.addEventListener('blur', validateEmail);
    messageField.addEventListener('blur', validateMessage);
    nameField.addEventListener('input', () => { if (nameField.closest('.form-group').classList.contains('error')) validateName(); });
    emailField.addEventListener('input', () => { if (emailField.closest('.form-group').classList.contains('error')) validateEmail(); });
    messageField.addEventListener('input', () => { if (messageField.closest('.form-group').classList.contains('error')) validateMessage(); });

    /* ---------- SweetAlert2 popups ---------- */
    function showSuccess() {
      if (window.Swal) {
        window.Swal.fire({
          icon: 'success',
          title: 'Message Sent!',
          text: 'Thank you for contacting me. I will get back to you as soon as possible.',
          confirmButtonText: 'Awesome!',
          confirmButtonColor: '#6366f1',
          background: '#0d0d15',
          color: '#f4f4f6',
        }).then(() => {
          form.reset();
          form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('error'));
          form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
          fetchCsrfToken();
        });
      } else {
        note.textContent = 'Message sent! I\u2019ll get back to you soon.';
        note.classList.remove('error-text');
        form.reset();
        fetchCsrfToken();
      }
    }

    function showError(msg) {
      if (window.Swal) {
        window.Swal.fire({
          icon: 'error',
          title: 'Oops!',
          text: msg || 'Something went wrong. Please try again later.',
          confirmButtonColor: '#6366f1',
          background: '#0d0d15',
          color: '#f4f4f6',
        });
      } else {
        note.textContent = msg || 'Something went wrong. Please try again later.';
        note.classList.add('error-text');
      }
    }

    /* ---------- Loading state ---------- */
    function setLoading(isLoading) {
      if (!submitBtn) return;
      submitBtn.disabled = isLoading;
      submitBtn.classList.toggle('is-loading', isLoading);
      const label = submitBtn.querySelector('.btn-label');
      if (label) label.textContent = isLoading ? 'Sending…' : 'Send Message';
    }

    async function ensureCsrfToken() {
      if (csrfInput && csrfInput.value) return csrfInput.value;
      try {
        const res = await fetch(CSRF_ENDPOINT, { credentials: 'same-origin' });
        const data = await res.json();
        if (data && data.csrf_token && csrfInput) {
          csrfInput.value = data.csrf_token;
          return data.csrf_token;
        }
      } catch (_) { /* handled below */ }
      return csrfInput ? csrfInput.value : '';
    }

    /* ---------- Submit handler (AJAX / Fetch) ---------- */
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      note.textContent = '';
      note.classList.remove('error-text');

      if (!validateAll()) {
        note.textContent = 'Please check the highlighted fields.';
        note.classList.add('error-text');
        return;
      }

      setLoading(true);

      try {
        const csrfToken = await ensureCsrfToken();
        if (!csrfToken) {
          showError('Your session expired. Please refresh the page and try again.');
          return;
        }

        const payload = {
          name: nameField.value.trim(),
          email: emailField.value.trim(),
          message: messageField.value.trim(),
          website: form.querySelector('#website') ? form.querySelector('#website').value : '',
          csrf_token: csrfToken,
        };

        const res = await fetch(SEND_ENDPOINT, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const text = await res.text();
        let data;
        try {
          data = JSON.parse(text);
        } catch (_) {
          throw new Error('The server returned an unexpected response. Please try again later.');
        }

        if (res.ok && data && data.success) {
          showSuccess();
        } else {
          showError(data && data.message ? data.message : undefined);
          fetchCsrfToken();
        }
      } catch (_) {
        showError(`Something went wrong. Please try again later, or email me directly at ${RECIPIENT_EMAIL}.`);
        fetchCsrfToken();
      } finally {
        setLoading(false);
      }
    });
  })();

  /* ----------------------------------------------------------
     14. FOOTER YEAR
  ---------------------------------------------------------- */
  (function footerYear() {
    const y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  })();
})();
