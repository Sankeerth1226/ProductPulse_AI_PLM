// PAGE 11 — SETTINGS (Route: /settings)
window.PPPages = window.PPPages || {};
window.PPPages.settings = function (container) {
  const s = PPStore.state.settings;

  container.innerHTML = `
    <div>
      <h1 class="font-display text-2xl font-bold text-white">Application Settings</h1>
      <p class="text-sm text-slate-400 mt-0.5">Configure visual theme, motion preferences, storage defaults, export delimiters, and backend connection endpoints.</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- Appearance & Motion -->
      <section class="glass-card p-5 space-y-4">
        <h2 class="font-display text-base font-bold text-white">Appearance &amp; Motion</h2>
        <div>
          <label class="block text-xs text-slate-400 mb-2">Accent Theme</label>
          <div class="flex flex-wrap gap-2">
            ${[
              { id: 'cyan', label: 'Cyber Cyan (Default)' },
              { id: 'violet', label: 'Royal Violet' },
              { id: 'emerald', label: 'Emerald Matrix' }
            ].map(t => `
              <button data-set-theme="${t.id}" class="${s.theme === t.id ? 'btn-primary-neon' : 'btn-outline-neon'} text-xs">${t.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="pt-2 border-t border-slate-800 space-y-2.5">
          <div class="text-xs text-slate-400">Global Motion Mode (Respects OS Reduced Motion)</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            ${[
              { id: 'full', title: 'Full Motion', desc: 'Full 3D universe, letter reveals, parallax & hover tilt.' },
              { id: 'balanced', title: 'Balanced', desc: 'Subtle 3D depth, clean heading fades, lighter hover.' },
              { id: 'reduced', title: 'Reduced', desc: 'Static 3D frame, no letter splits, opacity only.' }
            ].map(m => `
              <button data-motion-mode="${m.id}" class="p-3 rounded-xl text-left border transition-all cursor-pointer ${(s.motionMode || 'full') === m.id ? 'bg-cyan-500/15 border-cyan-400/60 text-white' : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-cyan-400/35'}">
                <div class="text-xs font-bold">${m.title}</div>
                <div class="text-[11px] text-slate-400 mt-0.5 leading-snug">${m.desc}</div>
              </button>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- Storage & Export Preferences -->
      <section class="glass-card p-5 space-y-4">
        <h2 class="font-display text-base font-bold text-white">Storage &amp; Export Preferences</h2>
        <div class="flex items-center justify-between">
          <div>
            <div class="text-sm font-medium text-white">Auto-Save to Local IndexedDB</div>
            <div class="text-xs text-slate-400">Persist uploads and cleaning edits automatically in browser storage.</div>
          </div>
          <input type="checkbox" id="set-autosave" class="w-4 h-4 accent-cyan-400" ${s.autoSaveIDB ? 'checked' : ''} />
        </div>
        <div class="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
          <div>
            <label class="block text-xs text-slate-400 mb-1">Default Table Page Size</label>
            <select id="set-pagesize" class="pp-select w-full">
              ${[10, 25, 50, 100].map(n => `<option value="${n}" ${s.defaultPageSize === n ? 'selected' : ''}>${n} rows</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1">CSV Export Delimiter</label>
            <select id="set-delim" class="pp-select w-full">
              <option value="," ${s.csvDelimiter === ',' ? 'selected' : ''}>Comma (,)</option>
              <option value=";" ${s.csvDelimiter === ';' ? 'selected' : ''}>Semicolon (;)</option>
              <option value="\t" ${s.csvDelimiter === '\t' ? 'selected' : ''}>Tab (TSV)</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Honest Database Backend Configuration -->
      <section class="glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-white">Database Backend Configuration</h2>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${s.backendConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300 border border-amber-400/35'}">
            ${s.backendConnected ? 'Connected' : 'Local IndexedDB Mode'}
          </span>
        </div>
        <p class="text-xs text-slate-400 leading-relaxed">
          Provide a public HTTPS FastAPI / PostgreSQL health endpoint if deployed remotely. ProductPulse never simulates a fake backend connection—if unreachable, it operates transparently in Local IndexedDB mode.
        </p>
        <div class="flex gap-2">
          <input id="set-backend-url" class="pp-input flex-1" placeholder="https://your-fastapi-host.example/health" value="${PPAnalytics.escHtml(s.backendUrl || '')}" />
          <button id="set-test-db" class="btn-outline-neon text-xs">Test Connection</button>
        </div>
        <div id="set-db-msg" class="text-xs font-mono-code text-slate-400">${PPAnalytics.escHtml(s.backendStatusText)}</div>
      </section>

      <!-- Danger Zone: Clear Local Data -->
      <section class="glass-card p-5 space-y-4 border-rose-500/30">
        <h2 class="font-display text-base font-bold text-rose-300">Reset &amp; Clear Local Data</h2>
        <p class="text-xs text-slate-400 leading-relaxed">
          Clears all locally saved datasets, edits, and transformation history from browser IndexedDB and restores the 8 factory <strong>DEMO DATA</strong> datasets.
        </p>
        <button id="set-clear-all" class="btn-danger-neon text-xs">🗑️ Clear Local IndexedDB &amp; Restore Demo Data</button>
      </section>
    </div>
  `;

  container.querySelectorAll('[data-set-theme]').forEach(btn => {
    btn.onclick = () => {
      PPStore.updateSettings({ theme: btn.getAttribute('data-set-theme') });
      PPUI.toast('Theme updated');
    };
  });
  container.querySelectorAll('[data-motion-mode]').forEach(btn => {
    btn.onclick = () => {
      const m = btn.getAttribute('data-motion-mode');
      PPStore.updateSettings({ motionMode: m, reducedMotion: m === 'reduced', animations: m !== 'reduced' });
      PPUI.toast(`Motion mode set to ${m}`);
    };
  });
  document.getElementById('set-autosave').onchange = (e) => PPStore.updateSettings({ autoSaveIDB: e.target.checked });
  document.getElementById('set-pagesize').onchange = (e) => PPStore.updateSettings({ defaultPageSize: Number(e.target.value) });
  document.getElementById('set-delim').onchange = (e) => PPStore.updateSettings({ csvDelimiter: e.target.value });

  document.getElementById('set-test-db').onclick = async () => {
    const url = document.getElementById('set-backend-url').value.trim();
    if (!url || !url.startsWith('https://')) {
      PPStore.updateSettings({
        backendUrl: url,
        backendConnected: false,
        backendStatusText: 'Not Connected — Enter a valid public HTTPS endpoint (Local IndexedDB active)'
      });
      PPUI.toast('Enter a public HTTPS API URL; Local IndexedDB remains active.', 'warn');
      return;
    }
    try {
      const resp = await fetch(url, { method: 'GET' });
      if (resp.ok) {
        PPStore.updateSettings({ backendUrl: url, backendConnected: true, backendStatusText: `Connected to ${url} (HTTP ${resp.status})` });
        PPUI.toast('Backend connection verified');
      } else {
        throw new Error(`HTTP ${resp.status}`);
      }
    } catch (err) {
      PPStore.updateSettings({
        backendUrl: url,
        backendConnected: false,
        backendStatusText: `Connection failed (${err.message || 'Unreachable'}) — Using Local IndexedDB`
      });
      PPUI.toast('Backend unreachable; staying in Local IndexedDB mode.', 'warn');
    }
  };

  document.getElementById('set-clear-all').onclick = () => {
    PPUI.confirmModal(
      'Clear All Local Data?',
      'This deletes all custom uploads and edits from browser IndexedDB and restores the 8 default DEMO DATA datasets.',
      'Clear & Reset',
      async () => {
        await PPStore.clearAndReseed();
        PPUI.toast('Local storage cleared and DEMO DATA restored');
      }
    );
  };
};
