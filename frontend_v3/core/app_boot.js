// ProductPulse v3.0 — Application Bootstrap & Global Shell Wiring
(async function bootProductPulseV3() {
  // Register all 11 dedicated routes
  PPRouter.register('/', { title: 'Dashboard', render: PPPages.dashboard });
  PPRouter.register('/data-hub', { title: 'Data Hub', render: PPPages.dataHub });
  PPRouter.register('/database', { title: 'Database Hub', render: PPPages.databaseHub });
  PPRouter.register('/data-manager', { title: 'Data Manager', render: PPPages.dataManager });
  PPRouter.register('/data-quality', { title: 'Data Quality', render: PPPages.dataQuality });
  PPRouter.register('/analytics', { title: 'Analytics Lab', render: PPPages.analyticsLab });
  PPRouter.register('/lifecycle', { title: 'Product Lifecycle', render: PPPages.lifecycle });
  PPRouter.register('/vault', { title: 'Vault & Compare', render: PPPages.vault });
  PPRouter.register('/ai-assistant', { title: 'AI Insights Assistant', render: PPPages.aiAssistant });
  PPRouter.register('/reports', { title: 'Reports & Exports', render: PPPages.reports });
  PPRouter.register('/settings', { title: 'Settings', render: PPPages.settings });

  // Sidebar collapse toggle
  const sidebar = document.getElementById('desktop-sidebar');
  const collapseBtn = document.getElementById('btn-sidebar-collapse');
  if (collapseBtn && sidebar) {
    collapseBtn.onclick = () => sidebar.classList.toggle('collapsed');
  }

  // Mobile drawer toggle
  const drawer = document.getElementById('mobile-drawer-overlay');
  const openDrawerBtn = document.getElementById('btn-mobile-drawer');
  const closeDrawerBtn = document.getElementById('btn-close-drawer');
  if (openDrawerBtn && drawer) openDrawerBtn.onclick = () => drawer.classList.remove('hidden');
  if (closeDrawerBtn && drawer) closeDrawerBtn.onclick = () => drawer.classList.add('hidden');
  if (drawer) {
    drawer.onclick = (e) => { if (e.target === drawer) drawer.classList.add('hidden'); };
  }

  // Motion toggle button
  const motionBtn = document.getElementById('topbar-motion-btn');
  if (motionBtn) {
    motionBtn.onclick = () => {
      const cur = PPStore.state.settings.motionMode || 'full';
      const next = cur === 'full' ? 'balanced' : cur === 'balanced' ? 'reduced' : 'full';
      PPStore.updateSettings({ motionMode: next, reducedMotion: next === 'reduced', animations: next !== 'reduced' });
      PPUI.toast(`Motion Mode: ${next.charAt(0).toUpperCase() + next.slice(1)}`);
    };
  }

  // Sync global shell chrome whenever PPStore state changes
  function syncShell() {
    const ds = PPStore.getActive();
    const datasets = PPStore.state.datasets;
    const optsHtml = datasets.map(d => `<option value="${d.id}" ${ds && d.id === ds.id ? 'selected' : ''}>${PPAnalytics.escHtml(d.name)} (${d.rows.length})</option>`).join('');

    const topSel = document.getElementById('global-ds-switcher');
    const mobSel = document.getElementById('mobile-ds-switcher');
    if (topSel) {
      topSel.innerHTML = optsHtml;
      topSel.onchange = (e) => { PPStore.setActive(e.target.value); PPUI.toast('Switched active dataset'); };
    }
    if (mobSel) {
      mobSel.innerHTML = optsHtml;
      mobSel.onchange = (e) => { PPStore.setActive(e.target.value); PPUI.toast('Switched active dataset'); };
    }

    const sideDs = document.getElementById('sidebar-active-ds');
    const sideDb = document.getElementById('sidebar-db-status');
    if (sideDs) sideDs.textContent = ds ? `${ds.name} (${ds.rows.length})` : 'No Dataset';
    if (sideDb) sideDb.textContent = `IndexedDB • ${datasets.length} sets`;

    const pill = document.getElementById('topbar-db-pill');
    if (pill) {
      pill.textContent = PPStore.state.settings.backendConnected
        ? 'PostgreSQL + IndexedDB'
        : `Local IndexedDB (${datasets.length} sets)`;
    }

    if (motionBtn) {
      const m = PPStore.state.settings.motionMode || (PPStore.state.settings.reducedMotion ? 'reduced' : 'full');
      motionBtn.textContent = m === 'full' ? 'Motion: Full' : m === 'balanced' ? 'Motion: Balanced' : 'Motion: Reduced';
    }
  }

  let initialized = false;
  PPStore.subscribe(() => {
    syncShell();
    if (initialized) PPRouter.renderCurrent();
  });

  await PPStore.init();
  if (window.PPUniverseBG) window.PPUniverseBG.init();
  syncShell();
  initialized = true;
  PPRouter.init();
})();
