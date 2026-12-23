// PAGE 10 — REPORTS & EXPORTS (Route: /reports)
window.PPPages = window.PPPages || {};
window.PPPages.reports = function (container, activeDs) {
  if (!activeDs) {
    container.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">No active dataset.</div>';
    return;
  }
  const qual = PPAnalytics.computeDataQuality(activeDs.columns, activeDs.rows);
  const lc = PPAnalytics.analyzeLifecycle(activeDs.columns, activeDs.rows);
  const numCols = activeDs.columns.filter(c => qual.types[c] === 'numeric');
  const cache = PPStore.getCache(activeDs.id);
  const reg = cache.regression || (numCols.length >= 2 ? PPAnalytics.runMultipleRegression(activeDs.rows, numCols[numCols.length - 1], numCols.slice(0, Math.min(3, numCols.length - 1))) : null);

  const cards = [
    { id: 'exec_pdf', icon: '📑', title: 'Executive PDF Report', desc: 'Print-optimized executive brief with KPIs, quality scores, regression diagnostics, and lifecycle summary.', btn: 'Print / Save PDF' },
    { id: 'dataset_csv', icon: '📊', title: 'Working Dataset Report', desc: 'Export the active cleaned working dataset as RFC-4180 CSV or structured JSON.', btn: 'Download CSV' },
    { id: 'quality_json', icon: '🛡️', title: 'Data Quality Report', desc: '4-dimension quality index, missing cells, duplicate count, and column type audit.', btn: 'Download JSON' },
    { id: 'anomaly_csv', icon: '🚨', title: 'Anomaly Report', desc: 'IQR 1.5× outlier scan across the primary numeric variable with fence diagnostics.', btn: 'Download CSV' },
    { id: 'regression_json', icon: '📈', title: 'Regression Report', desc: 'Householder QR OLS coefficients, R², Adjusted R², RMSE, MAE, and multicollinearity flags.', btn: 'Download JSON' },
    { id: 'forecast_json', icon: '🎯', title: 'Forecast Scenarios Report', desc: 'Export saved What-If forecast scenarios and predicted outcomes.', btn: 'Download JSON' },
    { id: 'lifecycle_csv', icon: '♻️', title: 'Lifecycle Stage Report', desc: 'Stage-by-stage volume, revenue/value averages, demand, and risk levels.', btn: 'Download CSV' },
    { id: 'comparison_json', icon: '⚖️', title: 'Dataset Comparison Report', desc: 'Multi-dataset inventory benchmark of row counts, columns, and quality scores.', btn: 'Download JSON' }
  ];

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Reports &amp; Exports Center</h1>
        <p class="text-sm text-slate-400 mt-0.5">Generate executive PDF briefs and granular analytical exports for <strong>${PPAnalytics.escHtml(activeDs.name)}</strong>.</p>
      </div>
      <button id="rep-quick-json" class="btn-outline-neon text-xs">⬇️ Export Active Dataset JSON</button>
    </div>

    <!-- Print-Ready Executive Preview Card -->
    <section class="glass-card p-5 border-cyan-400/30">
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-display text-base font-bold text-white">Executive Summary Preview — ${PPAnalytics.escHtml(activeDs.name)}</h2>
        <span class="text-xs font-mono-code text-slate-400">${new Date().toLocaleDateString()}</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800"><div class="text-slate-400">Records × Cols</div><div class="text-lg font-bold text-white">${activeDs.rows.length} × ${activeDs.columns.length}</div></div>
        <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800"><div class="text-slate-400">Quality Index</div><div class="text-lg font-bold text-emerald-300">${qual.overall}%</div></div>
        <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800"><div class="text-slate-400">Model R²</div><div class="text-lg font-bold text-cyan-300">${reg && !reg.error ? reg.r2.toFixed(4) : 'N/A'}</div></div>
        <div class="p-3 rounded-xl bg-slate-900/70 border border-slate-800"><div class="text-slate-400">Lifecycle Stages</div><div class="text-lg font-bold text-violet-300">${lc.summary.filter(s => s.count > 0).length} Active</div></div>
      </div>
    </section>

    <!-- 8 Report Export Cards -->
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 no-print">
      ${cards.map(c => `
        <div class="glass-card p-4 flex flex-col justify-between gap-3">
          <div>
            <div class="text-xl mb-1">${c.icon}</div>
            <h3 class="font-display font-bold text-sm text-white">${c.title}</h3>
            <p class="text-xs text-slate-400 mt-1 leading-relaxed">${c.desc}</p>
          </div>
          <button data-rep-act="${c.id}" class="btn-primary-neon text-xs w-full">${c.btn}</button>
        </div>
      `).join('')}
    </div>

    <!-- Export History -->
    <section class="glass-card p-5 space-y-3 no-print">
      <h2 class="font-display text-base font-bold text-white">Session Export History (${PPStore.state.exportHistory.length})</h2>
      ${PPStore.state.exportHistory.length ? `
        <div class="overflow-x-auto rounded-xl border border-slate-800">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-900 text-slate-400"><tr><th class="px-3 py-2">Time</th><th class="px-3 py-2">Report Type</th><th class="px-3 py-2">Filename</th><th class="px-3 py-2">Format</th><th class="px-3 py-2">Dataset</th></tr></thead>
            <tbody class="divide-y divide-slate-800/70">
              ${PPStore.state.exportHistory.map(h => `
                <tr>
                  <td class="px-3 py-2 font-mono-code text-slate-500">${PPAnalytics.escHtml(h.time)}</td>
                  <td class="px-3 py-2 font-semibold text-white">${PPAnalytics.escHtml(h.reportType)}</td>
                  <td class="px-3 py-2 font-mono-code text-cyan-300">${PPAnalytics.escHtml(h.filename)}</td>
                  <td class="px-3 py-2"><span class="px-2 py-0.5 rounded bg-slate-800 text-violet-300">${PPAnalytics.escHtml(h.format)}</span></td>
                  <td class="px-3 py-2 text-slate-300">${PPAnalytics.escHtml(h.datasetName)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : '<div class="text-xs text-slate-500 py-4">No exports generated in this session yet. Click any report card above to download.</div>'}
    </section>
  `;

  const base = activeDs.name.replace(/\.\w+$/, '');
  document.getElementById('rep-quick-json').onclick = () => {
    const fn = `${base}.json`;
    PPUI.downloadBlob(JSON.stringify(activeDs.rows, null, 2), fn, 'application/json');
    PPStore.recordExport('Dataset JSON', fn, 'JSON', activeDs.name);
    PPUI.toast(`Exported ${fn}`);
  };

  container.querySelectorAll('[data-rep-act]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-rep-act');
      if (id === 'exec_pdf') {
        PPStore.recordExport('Executive PDF Report', `${base}_executive.pdf`, 'PDF', activeDs.name);
        window.print();
        return;
      }
      if (id === 'dataset_csv') {
        const fn = `${base}_cleaned.csv`;
        PPUI.downloadBlob(PPAnalytics.toCSV(activeDs.columns, activeDs.rows, PPStore.state.settings.csvDelimiter), fn, 'text/csv');
        PPStore.recordExport('Dataset Report', fn, 'CSV', activeDs.name);
      } else if (id === 'quality_json') {
        const fn = `${base}_quality.json`;
        PPUI.downloadBlob(JSON.stringify({ dataset: activeDs.name, quality: { ...qual, duplicateIndices: undefined } }, null, 2), fn, 'application/json');
        PPStore.recordExport('Data Quality Report', fn, 'JSON', activeDs.name);
      } else if (id === 'anomaly_csv') {
        const col = cache.anomalyCol || numCols[0];
        const an = col ? PPAnalytics.detectAnomalies(activeDs.rows, col, 'iqr', 1.5) : { items: [] };
        const fn = `${base}_anomalies.csv`;
        PPUI.downloadBlob(PPAnalytics.toCSV(['rowIndex', 'value', 'score', 'reason'], an.items), fn, 'text/csv');
        PPStore.recordExport('Anomaly Report', fn, 'CSV', activeDs.name);
      } else if (id === 'regression_json') {
        const fn = `${base}_regression.json`;
        PPUI.downloadBlob(JSON.stringify(reg || { note: 'No valid model' }, null, 2), fn, 'application/json');
        PPStore.recordExport('Regression Report', fn, 'JSON', activeDs.name);
      } else if (id === 'forecast_json') {
        const fn = `${base}_forecast_scenarios.json`;
        PPUI.downloadBlob(JSON.stringify({ dataset: activeDs.name, scenarios: window.__ppScenarios || [] }, null, 2), fn, 'application/json');
        PPStore.recordExport('Forecast Report', fn, 'JSON', activeDs.name);
      } else if (id === 'lifecycle_csv') {
        const fn = `${base}_lifecycle.csv`;
        PPUI.downloadBlob(PPAnalytics.toCSV(['stage', 'count', 'avgRev', 'avgDemand', 'avgRisk', 'riskLevel'], lc.summary), fn, 'text/csv');
        PPStore.recordExport('Lifecycle Report', fn, 'CSV', activeDs.name);
      } else if (id === 'comparison_json') {
        const summary = PPStore.state.datasets.map(d => ({
          name: d.name, rows: d.rows.length, cols: d.columns.length,
          quality: PPAnalytics.computeDataQuality(d.columns, d.rows).overall
        }));
        const fn = 'ProductPulse_All_Datasets_Comparison.json';
        PPUI.downloadBlob(JSON.stringify(summary, null, 2), fn, 'application/json');
        PPStore.recordExport('Dataset Comparison Report', fn, 'JSON', 'All Datasets');
      }
      PPUI.toast('Report exported');
    };
  });
};
