// PAGE 5 — DATA QUALITY (Route: /data-quality)
window.PPPages = window.PPPages || {};
window.PPPages.dataQuality = function (container, activeDs) {
  if (!activeDs) {
    container.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">No active dataset.</div>';
    return;
  }
  const q = PPAnalytics.computeDataQuality(activeDs.columns, activeDs.rows);

  const dims = [
    { label: 'Completeness (40%)', val: q.completeness, desc: 'Share of non-missing cells across all records.' },
    { label: 'Uniqueness (25%)', val: q.uniqueness, desc: 'Share of non-duplicate rows in the dataset.' },
    { label: 'Validity (20%)', val: q.validity, desc: 'Non-missing cells matching inferred column type.' },
    { label: 'Consistency (15%)', val: q.consistency, desc: 'Share of columns with zero mixed-type anomalies.' }
  ];

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Data Quality Intelligence</h1>
        <p class="text-sm text-slate-400 mt-0.5">Auditing <strong>${PPAnalytics.escHtml(activeDs.name)}</strong> (${activeDs.rows.length} rows × ${activeDs.columns.length} columns).</p>
      </div>
      <div class="flex gap-2">
        <button class="btn-outline-neon text-xs" onclick="PPRouter.navigate('/data-hub')">🧹 Clean in Data Hub</button>
        <button id="dq-export-btn" class="btn-primary-neon text-xs">⬇️ Export Quality Report (JSON)</button>
      </div>
    </div>

    <!-- Overall Score + 4 Dimension Cards -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div class="lg:col-span-4 glass-card p-6 flex flex-col justify-between border-cyan-400/35">
        <div>
          <div class="text-xs uppercase tracking-wider text-cyan-300 font-semibold">Overall Quality Index</div>
          <div class="font-display text-5xl font-bold mt-2 ${q.overall >= 90 ? 'text-emerald-400' : q.overall >= 75 ? 'text-amber-300' : 'text-rose-400'}">${q.overall}%</div>
          <p class="text-xs text-slate-400 mt-2 leading-relaxed">
            <strong>Scoring Methodology:</strong> Weighted composite of Completeness (40%), Uniqueness (25%), Validity (20%), and Type Consistency (15%).
          </p>
        </div>
        <div class="mt-4 pt-3 border-t border-slate-800 grid grid-cols-3 gap-2 text-center text-xs">
          <div><div class="text-amber-300 font-bold text-base">${q.missingCells}</div><div class="text-slate-500">Missing</div></div>
          <div><div class="text-rose-300 font-bold text-base">${q.duplicateRows}</div><div class="text-slate-500">Duplicates</div></div>
          <div><div class="text-violet-300 font-bold text-base">${q.mixedCells}</div><div class="text-slate-500">Mixed Types</div></div>
        </div>
      </div>

      <div class="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
        ${dims.map(d => `
          <div class="glass-card p-4 flex flex-col justify-between">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-white">${d.label}</span>
              <span class="font-mono-code text-sm font-bold text-cyan-300">${d.val}%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-800 overflow-hidden my-3">
              <div class="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500" style="width:${Math.min(100, d.val)}%"></div>
            </div>
            <p class="text-xs text-slate-400">${d.desc}</p>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Recommendations & Chart -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-5 glass-card p-5 space-y-3">
        <h2 class="font-display text-base font-bold text-white">Actionable Recommendations</h2>
        <div class="space-y-2">
          ${q.recommendations.map(rec => `
            <div class="p-3 rounded-xl bg-slate-900/75 border border-cyan-400/20 text-xs text-slate-200 leading-relaxed">
              ✦ ${PPAnalytics.escHtml(rec)}
            </div>
          `).join('')}
        </div>
      </div>
      <div class="lg:col-span-7 glass-card p-5">
        <h2 class="font-display text-base font-bold text-white mb-3">Quality Dimensions Breakdown</h2>
        <div class="relative h-60"><canvas id="dq-bar-chart"></canvas></div>
      </div>
    </div>

    <!-- Column Type Consistency & Missing Report Table -->
    <div class="glass-card p-5 space-y-3">
      <h2 class="font-display text-base font-bold text-white">Column Schema, Missing Values &amp; Type Consistency Report</h2>
      <div class="overflow-x-auto rounded-xl border border-slate-800">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-900/90 text-slate-300">
            <tr>
              <th class="px-3 py-2.5">Column</th>
              <th class="px-3 py-2.5">Detected Type</th>
              <th class="px-3 py-2.5">Missing</th>
              <th class="px-3 py-2.5">Missing %</th>
              <th class="px-3 py-2.5">Unique Values</th>
              <th class="px-3 py-2.5">Mixed-Type Cells</th>
              <th class="px-3 py-2.5">Range / Mean</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            ${activeDs.columns.map(c => {
              const s = q.colStats[c];
              return `
                <tr class="hover:bg-cyan-500/5">
                  <td class="px-3 py-2 font-semibold text-white">${PPAnalytics.escHtml(c)}</td>
                  <td class="px-3 py-2"><span class="px-2 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono-code text-[11px]">${s.type}</span></td>
                  <td class="px-3 py-2 ${s.missing > 0 ? 'text-amber-300 font-semibold' : 'text-slate-400'}">${s.missing}</td>
                  <td class="px-3 py-2 text-slate-300">${s.missingPct.toFixed(1)}%</td>
                  <td class="px-3 py-2 text-slate-300">${s.uniqueCount}</td>
                  <td class="px-3 py-2 ${s.mixedTypeCount > 0 ? 'text-rose-400 font-semibold' : 'text-emerald-400'}">${s.mixedTypeCount}</td>
                  <td class="px-3 py-2 font-mono-code text-slate-400">${s.min !== null ? `${s.min.toFixed(1)} – ${s.max.toFixed(1)} (μ=${s.mean.toFixed(1)})` : '—'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Render Chart.js horizontal bar
  const ctx = document.getElementById('dq-bar-chart');
  if (ctx && typeof Chart !== 'undefined') {
    PPUI.registerChart(new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Completeness', 'Uniqueness', 'Validity', 'Consistency', 'Overall'],
        datasets: [{
          label: 'Score (%)',
          data: [q.completeness, q.uniqueness, q.validity, q.consistency, q.overall],
          backgroundColor: ['rgba(34,211,238,0.7)', 'rgba(139,92,246,0.7)', 'rgba(56,189,248,0.7)', 'rgba(52,211,153,0.7)', 'rgba(244,114,182,0.8)'],
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { min: 0, max: 100, grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#e2e8f0' } }
        },
        plugins: { legend: { display: false } }
      }
    }));
  }

  document.getElementById('dq-export-btn').onclick = () => {
    const payload = { dataset: activeDs.name, generatedAt: new Date().toISOString(), quality: { ...q, duplicateIndices: undefined } };
    const fn = activeDs.name.replace(/\.\w+$/, '') + '_quality_report.json';
    PPUI.downloadBlob(JSON.stringify(payload, null, 2), fn, 'application/json');
    PPStore.recordExport('Data Quality Report', fn, 'JSON', activeDs.name);
    PPUI.toast('Exported Data Quality Report');
  };
};
