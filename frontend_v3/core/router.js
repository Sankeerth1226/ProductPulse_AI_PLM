// ProductPulse v3.0 — Modular Hash Router, UI Helpers, Chart Lifecycle & Modals
window.PPUI = (function () {
  const activeCharts = [];

  function registerChart(chartInstance) {
    if (chartInstance) activeCharts.push(chartInstance);
    return chartInstance;
  }

  function destroyCharts() {
    while (activeCharts.length) {
      const c = activeCharts.pop();
      try { c.destroy(); } catch (_) {}
    }
  }

  function toast(message, type) {
    const host = document.getElementById('pp-toast-container');
    if (!host) return;
    const t = document.createElement('div');
    const border = type === 'error' ? 'border-rose-400/60 text-rose-100 bg-rose-950/90'
      : type === 'warn' ? 'border-amber-400/60 text-amber-100 bg-amber-950/90'
      : 'border-cyan-400/60 text-cyan-50 bg-slate-900/95';
    t.className = `px-4 py-2.5 rounded-xl border text-xs font-medium shadow-xl backdrop-blur-md transition-all duration-300 ${border}`;
    t.textContent = message;
    host.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateY(8px)';
      setTimeout(() => t.remove(), 260);
    }, 3000);
  }

  function confirmModal(title, message, confirmLabel, onConfirm) {
    const overlay = document.getElementById('pp-modal-overlay');
    const box = document.getElementById('pp-modal-box');
    if (!overlay || !box) return;
    box.innerHTML = `
      <h3 class="font-display text-lg font-bold text-white mb-2">${PPAnalytics.escHtml(title)}</h3>
      <p class="text-sm text-slate-300 mb-5">${PPAnalytics.escHtml(message)}</p>
      <div class="flex justify-end gap-2">
        <button id="pp-modal-cancel" class="btn-outline-neon">Cancel</button>
        <button id="pp-modal-ok" class="btn-danger-neon">${PPAnalytics.escHtml(confirmLabel || 'Confirm')}</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    const close = () => { overlay.classList.add('hidden'); overlay.classList.remove('flex'); };
    document.getElementById('pp-modal-cancel').onclick = close;
    document.getElementById('pp-modal-ok').onclick = () => { close(); if (onConfirm) onConfirm(); };
  }

  function promptModal(title, label, initialVal, onSubmit) {
    const overlay = document.getElementById('pp-modal-overlay');
    const box = document.getElementById('pp-modal-box');
    if (!overlay || !box) return;
    box.innerHTML = `
      <h3 class="font-display text-lg font-bold text-white mb-2">${PPAnalytics.escHtml(title)}</h3>
      <label class="block text-xs text-slate-400 mb-1.5">${PPAnalytics.escHtml(label)}</label>
      <input id="pp-modal-input" class="pp-input w-full mb-5" value="${PPAnalytics.escHtml(initialVal || '')}" />
      <div class="flex justify-end gap-2">
        <button id="pp-modal-cancel" class="btn-outline-neon">Cancel</button>
        <button id="pp-modal-ok" class="btn-primary-neon">Save</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
    const inp = document.getElementById('pp-modal-input');
    setTimeout(() => inp.focus(), 40);
    const close = () => { overlay.classList.add('hidden'); overlay.classList.remove('flex'); };
    document.getElementById('pp-modal-cancel').onclick = close;
    document.getElementById('pp-modal-ok').onclick = () => {
      const val = inp.value.trim();
      close();
      if (val && onSubmit) onSubmit(val);
    };
  }

  function showLoadingEffect(title, subtitle, doneCb) {
    const ov = document.getElementById('pp-loading-overlay');
    const tEl = document.getElementById('pp-loading-title');
    const sEl = document.getElementById('pp-loading-sub');
    const bar = document.getElementById('pp-loading-bar');
    if (!ov) { if (doneCb) doneCb(); return; }
    tEl.textContent = title || 'Ingesting Dataset...';
    sEl.textContent = subtitle || 'Validating schema & indexing records';
    bar.style.width = '12%';
    ov.classList.remove('hidden');
    ov.classList.add('flex');
    const delay = document.body.classList.contains('reduced-motion') ? 90 : 380;
    setTimeout(() => { bar.style.width = '68%'; }, delay * 0.4);
    setTimeout(() => { bar.style.width = '100%'; }, delay * 0.85);
    setTimeout(() => {
      ov.classList.add('hidden');
      ov.classList.remove('flex');
      if (doneCb) doneCb();
    }, delay);
  }

  function renderMagicWords(container, text) {
    if (!container) return;
    const words = String(text || '').split(/\s+/).filter(Boolean);
    container.innerHTML = '';
    const reduced = document.body.classList.contains('reduced-motion');
    words.forEach((w, idx) => {
      const span = document.createElement('span');
      span.className = 'magic-word';
      span.style.animationDelay = reduced ? '0ms' : `${Math.min(idx * 42, 950)}ms`;
      span.textContent = w;
      container.appendChild(span);
    });
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  return { registerChart, destroyCharts, toast, confirmModal, promptModal, showLoadingEffect, renderMagicWords, downloadBlob };
})();

window.PPRouter = (function () {
  const routes = {};
  let currentPath = '/';

  function register(path, config) {
    routes[path] = config;
  }

  function getPathFromHash() {
    const h = window.location.hash || '#/';
    const clean = h.replace(/^#/, '') || '/';
    return clean.startsWith('/') ? clean : '/' + clean;
  }

  function navigate(path) {
    const target = path.startsWith('/') ? path : '/' + path;
    if (window.location.hash !== '#' + target) {
      window.location.hash = '#' + target;
    } else {
      renderCurrent();
    }
  }

  function updateNavActive(path) {
    document.querySelectorAll('[data-route-link]').forEach(el => {
      const r = el.getAttribute('data-route-link');
      el.classList.toggle('active', r === path);
    });
    const drawer = document.getElementById('mobile-drawer-overlay');
    if (drawer) drawer.classList.add('hidden');
  }

  function renderCurrent() {
    const path = getPathFromHash();
    currentPath = path;
    const view = document.getElementById('pp-page-view');
    const titleEl = document.getElementById('topbar-page-title');
    const crumbEl = document.getElementById('topbar-breadcrumb');
    if (!view) return;

    // Adapt Deep Space 3D Universe intensity per route & unmount dashboard hero when leaving
    if (window.PPUniverseBG) window.PPUniverseBG.setRoute(path);
    if (path !== '/') window.PPHero3D.unmount();
    window.PPUI.destroyCharts();

    updateNavActive(path);
    const route = routes[path];
    if (!route) {
      if (titleEl) titleEl.textContent = 'Page Not Found';
      if (crumbEl) crumbEl.textContent = `ProductPulse / 404`;
      view.innerHTML = `
        <div class="page-enter max-w-xl mx-auto mt-16 glass-card p-8 text-center">
          <div class="text-5xl font-display font-bold text-cyan-400 mb-3">404</div>
          <h2 class="font-display text-xl font-bold text-white mb-2">Route Not Found</h2>
          <p class="text-sm text-slate-400 mb-6">The route <code class="text-cyan-300 font-mono-code">${PPAnalytics.escHtml(path)}</code> does not exist in ProductPulse v3.0.</p>
          <button class="btn-primary-neon" onclick="PPRouter.navigate('/')">Return to Dashboard</button>
        </div>
      `;
      return;
    }

    if (titleEl) titleEl.textContent = route.title;
    if (crumbEl) crumbEl.textContent = `ProductPulse / ${route.title}`;

    view.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'page-enter space-y-6';
    view.appendChild(wrapper);
    route.render(wrapper, window.PPStore.getActive());
    if (window.PPMotion) window.PPMotion.animatePageEntrance(wrapper, path);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function init() {
    window.addEventListener('hashchange', renderCurrent);
    renderCurrent();
  }

  return { register, navigate, renderCurrent, init, getCurrentPath: () => currentPath };
})();
