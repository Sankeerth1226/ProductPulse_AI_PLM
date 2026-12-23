// PAGE 7 — PRODUCT LIFECYCLE (Route: /lifecycle)
window.PPPages = window.PPPages || {};
window.PPPages.lifecycle = function (container, activeDs) {
  if (!activeDs) {
    container.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">No active dataset.</div>';
    return;
  }
  const lc = PPAnalytics.analyzeLifecycle(activeDs.columns, activeDs.rows);
  const stageMeta = {
    Introduction: { color: 'text-sky-300', border: 'border-sky-400/35', icon: '🚀' },
    Growth: { color: 'text-emerald-300', border: 'border-emerald-400/35', icon: '📈' },
    Maturity: { color: 'text-violet-300', border: 'border-violet-400/35', icon: '🏛️' },
    Decline: { color: 'text-rose-300', border: 'border-rose-400/35', icon: '📉' }
  };

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Product Lifecycle Analytics</h1>
        <p class="text-sm text-slate-400 mt-0.5">Stage grouping: <strong class="text-cyan-300">${PPAnalytics.escHtml(lc.stageCol)}</strong> • Value metric: <strong>${PPAnalytics.escHtml(lc.revCol || 'N/A')}</strong> • Demand metric: <strong>${PPAnalytics.escHtml(lc.demandCol || 'N/A')}</strong>.</p>
      </div>
      <button id="lc-export-btn" class="btn-outline-neon text-xs">⬇️ Export Lifecycle Summary CSV</button>
    </div>

    ${lc.isDerived ? `
      <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
        ℹ️ Active dataset has no explicit Lifecycle_Stage column, so ProductPulse transparently grouped records into performance quartiles based on <strong>${PPAnalytics.escHtml(lc.revCol || 'order')}</strong>. Switch to <strong>Product_Lifecycle_DEMO.csv</strong> for native stage tags.
      </div>
    ` : ''}

    <!-- 4 Lifecycle Stage Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      ${lc.summary.map(s => {
        const m = stageMeta[s.stage];
        return `
          <div class="glass-card p-5 ${m.border}">
            <div class="flex items-center justify-between">
              <span class="font-display font-bold text-base ${m.color}">${m.icon} ${s.stage}</span>
              <span class="text-[11px] font-mono-code px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">${s.count} items</span>
            </div>
            <div class="mt-3 space-y-1.5 text-xs">
              <div class="flex justify-between"><span class="text-slate-400">Avg ${PPAnalytics.escHtml(lc.revCol || 'Value')}:</span><strong class="text-white font-mono-code">${s.avgRev.toLocaleString()}</strong></div>
              <div class="flex justify-between"><span class="text-slate-400">Avg ${PPAnalytics.escHtml(lc.demandCol || 'Demand')}:</span><strong class="text-cyan-300 font-mono-code">${s.avgDemand.toLocaleString()}</strong></div>
              ${s.avgRisk !== null ? `<div class="flex justify-between"><span class="text-slate-400">Avg ${PPAnalytics.escHtml(lc.riskCol)}:</span><strong class="text-amber-300 font-mono-code">${s.avgRisk}</strong></div>` : ''}
              <div class="flex justify-between pt-1 border-t border-slate-800/80">
                <span class="text-slate-400">Lifecycle Risk:</span>
                <span class="font-semibold ${s.riskLevel === 'High' ? 'text-rose-400' : s.riskLevel === 'Elevated' ? 'text-amber-300' : 'text-emerald-300'}">${s.riskLevel}</span>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <!-- Charts: Revenue Trend & Demand Comparison -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div class="glass-card p-5">
        <h2 class="font-display text-base font-bold text-white mb-3">Revenue / Value Trajectory by Stage</h2>
        <div class="relative h-64"><canvas id="lc-rev-chart"></canvas></div>
      </div>
      <div class="glass-card p-5">
        <h2 class="font-display text-base font-bold text-white mb-3">Demand Volume &amp; Record Distribution</h2>
        <div class="relative h-64"><canvas id="lc-dem-chart"></canvas></div>
      </div>
    </div>

    <!-- Visual Product Stage Timeline -->
    <div class="glass-card p-5">
      <h2 class="font-display text-base font-bold text-white mb-4">Product Stage Evolution Timeline</h2>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-3 relative">
        ${lc.summary.map((s, idx) => `
          <div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 relative">
            <div class="text-[11px] font-mono-code text-cyan-400 mb-1">PHASE 0${idx + 1}</div>
            <div class="font-display font-bold text-white text-sm">${s.stage}</div>
            <p class="text-xs text-slate-400 mt-1.5 leading-relaxed">
              ${s.stage === 'Introduction' ? 'High R&D & launch investment; monitor early defect rates and customer adoption.'
                : s.stage === 'Growth' ? 'Accelerating demand & scaling efficiency; optimize supply capacity and marketing ROI.'
                : s.stage === 'Maturity' ? 'Peak volume & margin defense; focus on quality consistency and cost control.'
                : 'Contracting demand; flag high-risk SKUs for sunsetting, redesign, or bundling.'}
            </p>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  if (typeof Chart !== 'undefined') {
    const labels = lc.summary.map(s => s.stage);
    PPUI.registerChart(new Chart(document.getElementById('lc-rev-chart'), {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: `Avg ${lc.revCol || 'Value'}`,
          data: lc.summary.map(s => s.avgRev),
          borderColor: '#22d3ee',
          backgroundColor: 'rgba(34,211,238,0.18)',
          fill: true,
          tension: 0.35,
          pointRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#e2e8f0' } }
        },
        plugins: { legend: { labels: { color: '#e2e8f0' } } }
      }
    }));

    PPUI.registerChart(new Chart(document.getElementById('lc-dem-chart'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: `Avg ${lc.demandCol || 'Demand'}`, data: lc.summary.map(s => s.avgDemand), backgroundColor: 'rgba(139,92,246,0.75)', borderRadius: 8 },
          { label: 'Record Count', data: lc.summary.map(s => s.count), backgroundColor: 'rgba(52,211,153,0.7)', borderRadius: 8 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#e2e8f0' } }
        },
        plugins: { legend: { labels: { color: '#e2e8f0' } } }
      }
    }));
  }

  document.getElementById('lc-export-btn').onclick = () => {
    const csv = PPAnalytics.toCSV(['stage', 'count', 'avgRev', 'avgDemand', 'avgRisk', 'riskLevel'], lc.summary);
    const fn = activeDs.name.replace(/\.\w+$/, '') + '_lifecycle.csv';
    PPUI.downloadBlob(csv, fn, 'text/csv');
    PPStore.recordExport('Lifecycle Report CSV', fn, 'CSV', activeDs.name);
    PPUI.toast('Exported Lifecycle summary');
  };
};
