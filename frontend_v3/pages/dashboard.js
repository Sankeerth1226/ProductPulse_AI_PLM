// PAGE 1 — HOME / DASHBOARD (Route: /)
window.PPPages = window.PPPages || {};
window.PPPages.dashboard = function (container, activeDs) {
  const datasets = PPStore.state.datasets;
  const totalRecords = datasets.reduce((acc, d) => acc + d.rows.length, 0);
  const qual = activeDs ? PPAnalytics.computeDataQuality(activeDs.columns, activeDs.rows) : { overall: 0, missingCells: 0, duplicateRows: 0 };
  const cache = activeDs ? PPStore.getCache(activeDs.id) : {};
  const lastR2 = cache.regression && !cache.regression.error ? cache.regression.r2.toFixed(3) : 'Ready';

  const modules = [
    { route: '/data-hub', icon: '⬆️', title: 'Data Hub', desc: 'Upload CSV/JSON/TSV, validate schemas, clean missing values & duplicates.' },
    { route: '/database', icon: '🗄️', title: 'Database Hub', desc: 'Organize datasets by folders & tags with Local IndexedDB persistence.' },
    { route: '/data-manager', icon: '⚡', title: 'Smart Sorting & Filtering', desc: 'Multi-column sort, AND/OR filters, highlighted search & column controls.' },
    { route: '/data-quality', icon: '🛡️', title: 'Data Quality', desc: 'Completeness, uniqueness, validity & consistency diagnostics.' },
    { route: '/analytics', icon: '📊', title: 'Analytics Lab', desc: 'Anomaly detection, normalization, correlation, QR regression & forecasting.' },
    { route: '/lifecycle', icon: '♻️', title: 'Product Lifecycle', desc: 'Introduction, Growth, Maturity & Decline stage performance & risk.' },
    { route: '/vault', icon: '⚖️', title: 'Vault & Compare', desc: 'Side-by-side schema diffs, quality benchmarks & numeric deltas.' },
    { route: '/ai-assistant', icon: '🤖', title: 'AI Insights Assistant', desc: 'Deterministic local statistical interpreter grounded in active metrics.' },
    { route: '/reports', icon: '📄', title: 'Reports & Exports', desc: 'Executive PDF, quality, anomaly, regression & lifecycle exports.' }
  ];

  container.innerHTML = `
    <!-- Cinematic 3D Hero -->
    <section class="glass-card p-6 lg:p-8 relative overflow-hidden">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div class="lg:col-span-7 space-y-4">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-medium">
            <span class="animate-pulse text-cyan-400">●</span> <span id="pp-hero-eyebrow">AI-PLM ENTERPRISE SUITE • V3.2</span>
          </div>
          <h1 id="pp-hero-title" class="font-display text-3xl sm:text-4xl font-bold leading-tight pp-gradient-flow">
            AI-POWERED PRODUCT LIFECYCLE DATA ANALYTICS
          </h1>
          <p class="text-sm text-slate-300 leading-relaxed max-w-2xl">
            Manage multi-format datasets in persistent local IndexedDB storage, audit data quality, run Householder QR multiple regression, detect anomalies, and forecast lifecycle performance across dedicated workspaces.
          </p>
          <div class="flex flex-wrap gap-2.5 pt-1">
            <button class="btn-primary-neon" onclick="PPRouter.navigate('/data-hub')">⬆️ Upload or Clean Data</button>
            <button class="btn-outline-neon" onclick="PPRouter.navigate('/data-manager')">⚡ Open Data Manager</button>
            <button class="btn-outline-neon" onclick="PPRouter.navigate('/analytics')">📊 Launch Analytics Lab</button>
            <button class="btn-outline-neon" onclick="PPRouter.navigate('/ai-assistant')">🤖 Ask Insights Assistant</button>
          </div>
        </div>
        <div class="lg:col-span-5">
          <div class="rounded-2xl border border-cyan-400/25 bg-slate-950/70 p-3 relative">
            <div class="flex items-center justify-between text-[11px] font-mono-code text-cyan-300/80 mb-1 px-1">
              <span>HOLOGRAPHIC AI DATA CORE</span>
              <span>4 LIFECYCLE NODES</span>
            </div>
            <div id="hero-3d-canvas" class="w-full h-64 sm:h-72 rounded-xl overflow-hidden"></div>
            <div class="flex items-center justify-between text-[11px] font-mono-code text-slate-400 mt-1 px-1">
              <span>Active: <strong class="text-cyan-300">${PPAnalytics.escHtml(activeDs ? activeDs.name : 'None')}</strong></span>
              <span>QR-OLS Ready</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- KPI Overview Row -->
    <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="glass-card p-5">
        <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold">Total Datasets</div>
        <div class="font-display text-3xl font-bold text-cyan-300 mt-1" data-kpi-val="${datasets.length}" data-kpi-decimals="0">${datasets.length}</div>
        <div class="text-xs text-slate-400 mt-1">${datasets.filter(d => d.isDemo).length} DEMO DATA • ${datasets.filter(d => !d.isDemo).length} Uploaded</div>
      </div>
      <div class="glass-card p-5">
        <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold">Total Stored Records</div>
        <div class="font-display text-3xl font-bold text-white mt-1" data-kpi-val="${totalRecords}" data-kpi-decimals="0">${totalRecords.toLocaleString()}</div>
        <div class="text-xs text-slate-400 mt-1">Active set: ${activeDs ? activeDs.rows.length.toLocaleString() : 0} rows × ${activeDs ? activeDs.columns.length : 0} cols</div>
      </div>
      <div class="glass-card p-5">
        <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold">Active Data Quality</div>
        <div class="font-display text-3xl font-bold ${qual.overall >= 90 ? 'text-emerald-400' : 'text-amber-300'} mt-1" data-kpi-val="${qual.overall}" data-kpi-decimals="1" data-kpi-suffix="%">${qual.overall}%</div>
        <div class="text-xs text-slate-400 mt-1">${qual.missingCells} missing • ${qual.duplicateRows} duplicates</div>
      </div>
      <div class="glass-card p-5">
        <div class="text-xs uppercase tracking-wider text-slate-400 font-semibold">Recent Analytics</div>
        <div class="font-display text-3xl font-bold text-violet-300 mt-1">${lastR2}</div>
        <div class="text-xs text-slate-400 mt-1">${cache.regression ? 'Latest Regression R²' : 'Run model in Analytics Lab'}</div>
      </div>
    </section>

    <!-- Quick Access Modules Grid -->
    <section>
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-display text-lg font-bold text-white">Workspace Modules</h2>
        <span class="text-xs text-slate-400">All pages share the active dataset in real time</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        ${modules.map(m => `
          <button onclick="PPRouter.navigate('${m.route}')" data-tilt-card class="glass-card glass-card-hover p-4 text-left flex items-start gap-3.5 cursor-pointer">
            <div class="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-lg shrink-0">${m.icon}</div>
            <div class="min-w-0">
              <div class="font-display font-semibold text-white text-sm flex items-center gap-1.5">${m.title} <span class="text-cyan-400 text-xs">→</span></div>
              <p class="text-xs text-slate-400 mt-1 leading-relaxed">${m.desc}</p>
            </div>
          </button>
        `).join('')}
      </div>
    </section>

    <!-- Bottom 2-Column Summary: Recent Datasets & Activity -->
    <section class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="glass-card p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-display text-base font-bold text-white">Recent Datasets</h3>
          <button class="text-xs text-cyan-300 hover:underline" onclick="PPRouter.navigate('/database')">Manage All →</button>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
          ${datasets.slice(0, 6).map(d => `
            <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/70 border ${activeDs && d.id === activeDs.id ? 'border-cyan-400/50' : 'border-slate-800'}">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-white truncate">${PPAnalytics.escHtml(d.name)}</span>
                  <span class="${d.isDemo ? 'badge-demo' : 'badge-uploaded'}">${d.isDemo ? 'DEMO DATA' : 'UPLOADED'}</span>
                </div>
                <div class="text-[11px] text-slate-400 mt-0.5">${d.rows.length} rows • ${d.columns.length} cols • ${PPAnalytics.escHtml(d.folder)}</div>
              </div>
              <button class="btn-outline-neon text-xs py-1 px-2.5 shrink-0" onclick="PPStore.setActive('${d.id}'); PPUI.toast('Activated ${PPAnalytics.escHtml(d.name)}');">
                ${activeDs && d.id === activeDs.id ? 'Active' : 'Select'}
              </button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="glass-card p-5">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-display text-base font-bold text-white">Recent Activity</h3>
          <span class="text-xs font-mono-code text-cyan-300">${PPStore.state.dbStatus}</span>
        </div>
        <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
          ${PPStore.state.activityLog.slice(0, 8).map(ev => `
            <div class="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-900/55 border border-slate-800/80 text-xs">
              <div>
                <span class="font-semibold text-cyan-300">${PPAnalytics.escHtml(ev.action)}</span>
                <span class="text-slate-300 ml-1.5">${PPAnalytics.escHtml(ev.detail)}</span>
              </div>
              <span class="font-mono-code text-[11px] text-slate-500 shrink-0">${PPAnalytics.escHtml(ev.time)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </section>
  `;

  // Mount 3D Holographic AI Data Core exclusively on Dashboard
  setTimeout(() => window.PPHero3D.mount('hero-3d-canvas'), 40);
};
