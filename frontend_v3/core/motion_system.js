// ProductPulse v3.2 — Typography, Letter Effects & Complete Motion System
window.PPMotion = (function () {
  let activeObserver = null;

  function getMode() {
    const mode = (window.PPStore && PPStore.state.settings.motionMode) || 'full';
    if (document.body.classList.contains('reduced-motion')) return 'reduced';
    return mode;
  }

  function clearObserver() {
    if (activeObserver) {
      try { activeObserver.disconnect(); } catch (_) {}
      activeObserver = null;
    }
  }

  // Accessible text splitter — preserves full screen-reader text via aria-label
  function splitToSpans(el, unit) {
    if (!el || el.dataset.ppSplitDone) return [];
    const text = el.textContent || '';
    const hasGrad = el.classList.contains('pp-gradient-flow');
    if (hasGrad) {
      // Remove transparent clip from parent so child inline-block spans render razor-sharp
      el.classList.remove('pp-gradient-flow');
      el.style.color = '#EAF6FF';
    }
    el.setAttribute('aria-label', text.trim());
    el.dataset.ppSplitDone = '1';
    el.textContent = '';

    const spans = [];
    const gradPalette = ['#EAF6FF', '#7CEEFF', '#00D9FF', '#397BFF', '#8057FF'];
    if (unit === 'word') {
      const words = text.split(/(\s+)/);
      let wIdx = 0;
      words.forEach(tok => {
        if (/^\s+$/.test(tok)) {
          el.appendChild(document.createTextNode(tok));
        } else if (tok) {
          const s = document.createElement('span');
          s.className = 'pp-anim-unit' + (hasGrad ? ' pp-gradient-flow' : '');
          s.setAttribute('aria-hidden', 'true');
          s.textContent = tok;
          el.appendChild(s);
          spans.push(s);
          wIdx++;
        }
      });
    } else {
      const words = text.split(/(\s+)/);
      let charCounter = 0;
      const totalChars = Math.max(1, text.replace(/\s+/g, '').length);
      words.forEach(tok => {
        if (/^\s+$/.test(tok)) {
          el.appendChild(document.createTextNode(tok));
        } else if (tok) {
          const wordWrap = document.createElement('span');
          wordWrap.className = 'inline-block whitespace-nowrap';
          wordWrap.setAttribute('aria-hidden', 'true');
          for (const ch of tok) {
            const s = document.createElement('span');
            s.className = 'pp-anim-unit';
            if (hasGrad) {
              const pIdx = Math.min(gradPalette.length - 1, Math.floor((charCounter / totalChars) * gradPalette.length));
              s.style.color = gradPalette[pIdx];
            }
            s.textContent = ch;
            wordWrap.appendChild(s);
            spans.push(s);
            charCounter++;
          }
          el.appendChild(wordWrap);
        }
      });
    }
    return spans;
  }

  // A. Character-by-character reveal (upward + opacity + blur-to-sharp)
  function letterReveal(el, opts) {
    if (!el) return;
    const mode = getMode();
    if (mode === 'reduced') { el.style.opacity = '1'; return; }
    if (mode === 'balanced') { fadeUp(el); return; }

    const spans = splitToSpans(el, 'char');
    const glow = opts && opts.glow;
    const shine = opts && opts.shine;
    if (glow) el.classList.add('pp-glow-enter');

    if (typeof gsap !== 'undefined' && spans.length) {
      gsap.fromTo(spans,
        { opacity: 0, y: 10, filter: 'blur(3px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.34,
          stagger: Math.min(0.014, 0.38 / Math.max(1, spans.length)),
          ease: 'power3.out',
          clearProps: 'transform,filter',
          onComplete: () => {
            if (shine) triggerShine(el);
            if (glow) setTimeout(() => el.classList.remove('pp-glow-enter'), 650);
          }
        }
      );
    }
  }

  // B. Word-by-word reveal
  function wordReveal(el, opts) {
    if (!el) return;
    const mode = getMode();
    if (mode === 'reduced') { el.style.opacity = '1'; return; }
    const spans = splitToSpans(el, 'word');
    if (typeof gsap !== 'undefined' && spans.length) {
      gsap.fromTo(spans,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: mode === 'balanced' ? 0.03 : 0.055,
          ease: 'power2.out',
          clearProps: 'transform',
          onComplete: () => { if (opts && opts.shine) triggerShine(el); }
        }
      );
    }
  }

  // C. Blur-to-sharp reveal
  function blurReveal(el) {
    if (!el) return;
    if (getMode() === 'reduced') return;
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(el,
        { opacity: 0, filter: 'blur(8px)', y: 6 },
        { opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.5, ease: 'power2.out', clearProps: 'transform,filter' }
      );
    }
  }

  // D. Typewriter effect (used strictly for hero intro or newly generated AI message)
  function typewriter(el, fullText, speedMs, onDone) {
    if (!el) return;
    const text = String(fullText || '');
    el.setAttribute('aria-label', text);
    if (getMode() === 'reduced') {
      el.textContent = text;
      if (onDone) onDone();
      return;
    }
    el.textContent = '';
    let i = 0;
    const step = Math.max(1, Math.ceil(text.length / 85));
    const timer = setInterval(() => {
      i += step;
      el.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(timer);
        if (onDone) onDone();
      }
    }, speedMs || 14);
  }

  // F. One-shot subtle cyan highlight sweep
  function triggerShine(el) {
    if (!el || getMode() === 'reduced') return;
    el.classList.remove('pp-shine-once');
    void el.offsetWidth;
    el.classList.add('pp-shine-once');
  }

  // G. Split heading reveal (2 sections staggered)
  function splitReveal(el) {
    if (!el || getMode() === 'reduced') return;
    const text = (el.textContent || '').trim();
    const parts = text.split('—');
    if (parts.length < 2) { wordReveal(el); return; }
    el.setAttribute('aria-label', text);
    el.innerHTML = `<span class="pp-anim-unit" aria-hidden="true">${PPAnalytics.escHtml(parts[0].trim())}</span> <span class="pp-anim-unit text-cyan-300" aria-hidden="true">— ${PPAnalytics.escHtml(parts.slice(1).join('—').trim())}</span>`;
    const units = el.querySelectorAll('.pp-anim-unit');
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(units,
        { opacity: 0, x: -14 },
        { opacity: 1, x: 0, duration: 0.42, stagger: 0.14, ease: 'power3.out', clearProps: 'transform' }
      );
    }
  }

  // I. Text scramble effect (sparingly on special hero eyebrow label)
  function textScramble(el) {
    if (!el || getMode() !== 'full') return;
    const finalText = el.textContent || '';
    el.setAttribute('aria-label', finalText);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789◈•';
    let frame = 0;
    const totalFrames = 16;
    const timer = setInterval(() => {
      frame++;
      const progress = frame / totalFrames;
      const revealCount = Math.floor(progress * finalText.length);
      let out = '';
      for (let i = 0; i < finalText.length; i++) {
        const ch = finalText[i];
        if (i < revealCount || ch === ' ' || ch === '•') out += ch;
        else out += chars[(i + frame * 3) % chars.length];
      }
      el.textContent = out;
      if (frame >= totalFrames) {
        clearInterval(timer);
        el.textContent = finalText;
      }
    }, 28);
  }

  function fadeUp(el) {
    if (!el || getMode() === 'reduced') return;
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(el, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out', clearProps: 'transform' });
    }
  }

  function slideFade(el) {
    if (!el || getMode() === 'reduced') return;
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(el, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.42, ease: 'power2.out', clearProps: 'transform' });
    }
  }

  function scaleFade(el) {
    if (!el || getMode() === 'reduced') return;
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(el, { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.38, ease: 'power2.out', clearProps: 'transform' });
    }
  }

  function minimalFade(el) {
    if (!el || getMode() === 'reduced') return;
    if (typeof gsap !== 'undefined') {
      gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out' });
    }
  }

  // Distinct Page Title Choreography per Route (Spec Section 4)
  function animatePageEntrance(root, path) {
    if (!root) return;
    clearObserver();
    const mode = getMode();

    // 1. Page Title Effect (unique per page)
    const h1 = root.querySelector('h1');
    if (h1) {
      if (path === '/') {
        const heroTitle = root.querySelector('#pp-hero-title') || h1;
        letterReveal(heroTitle, { glow: true, shine: true });
        const eyebrow = root.querySelector('#pp-hero-eyebrow');
        if (eyebrow) textScramble(eyebrow);
      } else if (path === '/data-hub') {
        wordReveal(h1);
      } else if (path === '/database') {
        splitReveal(h1);
      } else if (path === '/data-manager') {
        letterReveal(h1);
      } else if (path === '/data-quality') {
        blurReveal(h1);
      } else if (path === '/analytics') {
        wordReveal(h1, { shine: true });
      } else if (path === '/lifecycle') {
        slideFade(h1);
      } else if (path === '/vault') {
        scaleFade(h1);
      } else if (path === '/ai-assistant') {
        letterReveal(h1, { glow: true });
      } else if (path === '/reports') {
        fadeUp(h1);
      } else if (path === '/settings') {
        minimalFade(h1);
      } else {
        fadeUp(h1);
      }
    }

    // 2. Staggered Glass Card Entrance (gentle, non-blocking)
    if (mode !== 'reduced' && typeof gsap !== 'undefined') {
      const cards = root.querySelectorAll('.glass-card');
      if (cards.length) {
        gsap.fromTo(cards,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.36, stagger: mode === 'balanced' ? 0.025 : 0.045, ease: 'power2.out', clearProps: 'transform' }
        );
      }
    }

    // 3. One-shot IntersectionObserver for Section Headings + Accent Underlines
    const sectionHeads = root.querySelectorAll('section h2, [data-section-heading]');
    if (sectionHeads.length) {
      sectionHeads.forEach(sh => {
        if (!sh.querySelector('.pp-accent-line')) {
          const line = document.createElement('span');
          line.className = 'pp-accent-line';
          sh.classList.add('pp-sec-head');
          sh.appendChild(line);
        }
      });

      if (mode === 'reduced' || typeof IntersectionObserver === 'undefined') {
        sectionHeads.forEach(sh => sh.classList.add('pp-revealed'));
      } else {
        activeObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              const target = entry.target;
              target.classList.add('pp-revealed');
              if (typeof gsap !== 'undefined') {
                gsap.fromTo(target, { opacity: 0.2, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', clearProps: 'transform' });
              }
              activeObserver.unobserve(target);
            }
          });
        }, { threshold: 0.15 });
        sectionHeads.forEach(sh => activeObserver.observe(sh));
      }
    }

    // 4. KPI Number Counters (count smoothly from 0 to actual value once)
    animateKPIs(root);

    // 5. Gentle 3D Tilt ONLY on selected [data-tilt-card] visual cards (Full Motion only)
    if (mode === 'full') {
      root.querySelectorAll('[data-tilt-card]').forEach(card => {
        card.addEventListener('pointermove', (e) => {
          const rect = card.getBoundingClientRect();
          const rx = (((e.clientY - rect.top) / rect.height) - 0.5) * -5;
          const ry = (((e.clientX - rect.left) / rect.width) - 0.5) * 5;
          card.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
        });
        card.addEventListener('pointerleave', () => {
          card.style.transform = '';
        });
      });
    }
  }

  function animateKPIs(root) {
    const els = root.querySelectorAll('[data-kpi-val]');
    const mode = getMode();
    els.forEach(el => {
      const target = Number(el.getAttribute('data-kpi-val'));
      const decimals = Number(el.getAttribute('data-kpi-decimals') || 0);
      const suffix = el.getAttribute('data-kpi-suffix') || '';
      if (!Number.isFinite(target)) return;
      if (mode === 'reduced') {
        el.textContent = (decimals > 0 ? target.toFixed(decimals) : Math.round(target).toLocaleString()) + suffix;
        return;
      }
      const duration = mode === 'balanced' ? 420 : 720;
      const start = performance.now();
      function step(now) {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const cur = target * eased;
        el.textContent = (decimals > 0 ? cur.toFixed(decimals) : Math.round(cur).toLocaleString()) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  return {
    getMode,
    letterReveal,
    wordReveal,
    blurReveal,
    typewriter,
    triggerShine,
    splitReveal,
    textScramble,
    animatePageEntrance,
    animateKPIs
  };
})();
