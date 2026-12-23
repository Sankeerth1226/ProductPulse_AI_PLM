// PAGE 8 — DATASET VAULT & COMPARISON (Route: /vault)
window.PPPages = window.PPPages || {};
window.PPPages.vault = function (container, activeDs) {
  const datasets = PPStore.state.datasets;
  let searchQ = window.__ppVaultQ || '';
  let idA = window.__ppCmpA && datasets.some(d => d.id === window.__ppCmpA) ? window.__ppCmpA : (datasets[0]?.id || '');
  let idB = window.__ppCmpB && datasets.some(d => d.id === window.__ppCmpB) ? window.__ppCmpB : (datasets[1]?.id || datasets[0]?.id || '');

  const dsA = datasets.find(d => d.id === idA);
  const dsB = datasets.find(d => d.id === idB);
  const qA = dsA ? PPAnalytics.computeDataQuality(dsA.columns, dsA.rows) : null;
  const qB = dsB ? PPAnalytics.computeDataQuality(dsB.columns, dsB.rows) : null;

  const sharedCols = dsA && dsB ? dsA.columns.filter(c => dsB.columns.includes(c)) : [];
  const onlyA = dsA && dsB ? dsA.columns.filter(c => !dsB.columns.includes(c)) : [];
  const onlyB = dsA && dsB ? dsB.columns.filter(c => !dsA.columns.includes(c)) : [];
  const sharedNumeric = sharedCols.filter(c => qA.types[c] === 'numeric' && qB.types[c] === 'numeric');

  const filteredList = datasets.filter(d => !searchQ.trim() || d.name.toLowerCase().includes(searchQ.toLowerCase()) || (d.folder || '').toLowerCase().includes(searchQ.toLowerCase()));

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Dataset Vault &amp; Side-by-Side Comparison</h1>
        <p class="text-sm text-slate-400 mt-0.5">Search stored datasets, switch active context, and benchmark schemas, quality scores, and numeric means.</p>
      </div>
      <input id="vault-search" class="pp-input w-64" placeholder="Search vault datasets..." value="${PPAnalytics.escHtml(searchQ)}" />
    </div>

    <!-- Comparison Studio -->
    <section class="glass-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="font-display text-base font-bold text-white">Side-by-Side Comparison Studio</h2>
        <div class="flex flex-wrap items-center gap-2">
          <select id="cmp-a" class="pp-select text-xs">${datasets.map(d => `<option value="${d.id}" ${d.id === idA ? 'selected' : ''}>A: ${PPAnalytics.escHtml(d.name)}</option>`).join('')}</select>
          <span class="text-xs text-slate-400 font-bold">VS</span>
          <select id="cmp-b" class="pp-select text-xs">${datasets.map(d => `<option value="${d.id}" ${d.id === idB ? 'selected' : ''}>B: ${PPAnalytics.escHtml(d.name)}</option>`).join('')}</select>
          <button id="cmp-export-btn" class="btn-outline-neon text-xs">⬇️ Export Comparison</button>
        </div>
      </div>

      ${dsA && dsB ? `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-6 space-y-3">
            <div class="grid grid-cols-2 gap-3 text-xs">
              <div class="p-3.5 rounded-xl bg-slate-900/75 border border-cyan-400/30">
                <div class="text-cyan-300 font-bold truncate">A: ${PPAnalytics.escHtml(dsA.name)}</div>
                <div class="mt-1.5 text-slate-300">Rows: <strong>${dsA.rows.length}</strong> • Cols: <strong>${dsA.columns.length}</strong></div>
                <div class="text-slate-300">Quality: <strong class="text-emerald-300">${qA.overall}%</strong> • Missing: ${qA.missingCells}</div>
              </div>
              <div class="p-3.5 rounded-xl bg-slate-900/75 border border-violet-400/30">
                <div class="text-violet-300 font-bold truncate">B: ${PPAnalytics.escHtml(dsB.name)}</div>
                <div class="mt-1.5 text-slate-300">Rows: <strong>${dsB.rows.length}</strong> • Cols: <strong>${dsB.columns.length}</strong></div>
                <div class="text-slate-300">Quality: <strong class="text-emerald-300">${qB.overall}%</strong> • Missing: ${qB.missingCells}</div>
              </div>
            </div>

            <div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-1.5">
              <div class="font-semibold text-white">Schema Differences</div>
              <div class="text-emerald-300">Shared Columns (${sharedCols.length}): <span class="text-slate-300">${sharedCols.join(', ') || 'None'}</span></div>
              <div class="text-cyan-300">Only in A (${onlyA.length}): <span class="text-slate-400">${onlyA.join(', ') || 'None'}</span></div>
              <div class="text-violet-300">Only in B (${onlyB.length}): <span class="text-slate-400">${onlyB.join(', ') || 'None'}</span></div>
            </div>

            ${sharedNumeric.length ? `
              <div class="overflow-x-auto rounded-xl border border-slate-800">
                <table class="w-full text-left text-xs">
                  <thead class="bg-slate-900 text-slate-400"><tr><th class="px-3 py-2">Shared Numeric Col</th><th class="px-3 py-2">Mean A</th><th class="px-3 py-2">Mean B</th><th class="px-3 py-2">Delta</th></tr></thead>
                  <tbody class="divide-y divide-slate-800/70 font-mono-code">
                    ${sharedNumeric.map(c => {
                      const mA = qA.colStats[c].mean || 0, mB = qB.colStats[c].mean || 0;
                      const diff = mB - mA;
                      return `<tr><td class="px-3 py-2 text-white font-sans">${PPAnalytics.escHtml(c)}</td><td class="px-3 py-2 text-cyan-300">${mA.toFixed(2)}</td><td class="px-3 py-2 text-violet-300">${mB.toFixed(2)}</td><td class="px-3 py-2 ${diff >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${diff >= 0 ? '+' : ''}${diff.toFixed(2)}</td></tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            ` : '<div class="text-xs text-slate-400">No shared numeric columns between A and B; quality benchmark shown at right.</div>'}
          </div>
          <div class="lg:col-span-6">
            <div class="text-xs text-slate-400 mb-2">Quality Dimension Benchmark (A vs B)</div>
            <div class="relative h-64"><canvas id="vault-cmp-chart"></canvas></div>
          </div>
        </div>
      ` : ''}
    </section>

    <!-- All Stored Datasets Table -->
    <section class="glass-card p-5 space-y-3">
      <h2 class="font-display text-base font-bold text-white">All Stored Datasets (${filteredList.length})</h2>
      <div class="overflow-x-auto rounded-xl border border-slate-800">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-900/90 text-slate-300">
            <tr><th class="px-3 py-2.5">Dataset</th><th class="px-3 py-2.5">Source</th><th class="px-3 py-2.5">Folder</th><th class="px-3 py-2.5">Shape</th><th class="px-3 py-2.5">Quality</th><th class="px-3 py-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            ${filteredList.map(d => {
              const dq = PPAnalytics.computeDataQuality(d.columns, d.rows);
              const isAct = activeDs && d.id === activeDs.id;
              return `
                <tr class="hover:bg-cyan-500/5 ${isAct ? 'bg-cyan-500/10' : ''}">
                  <td class="px-3 py-2.5 font-semibold text-white">${PPAnalytics.escHtml(d.name)}</td>
                  <td class="px-3 py-2.5"><span class="${d.isDemo ? 'badge-demo' : 'badge-uploaded'}">${d.isDemo ? 'DEMO DATA' : 'UPLOADED'}</span></td>
                  <td class="px-3 py-2.5 text-slate-400">${PPAnalytics.escHtml(d.folder)}</td>
                  <td class="px-3 py-2.5 font-mono-code text-slate-300">${d.rows.length} × ${d.columns.length}</td>
                  <td class="px-3 py-2.5 font-mono-code text-emerald-300">${dq.overall}%</td>
                  <td class="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button data-v-switch="${d.id}" class="btn-outline-neon text-xs py-1 px-2">${isAct ? 'Active' : 'Switch'}</button>
                    <button data-v-exp="${d.id}" class="btn-outline-neon text-xs py-1 px-2">CSV</button>
                    <button data-v-del="${d.id}" class="btn-danger-neon text-xs py-1 px-2">Delete</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  if (dsA && dsB && typeof Chart !== 'undefined') {
    PPUI.registerChart(new Chart(document.getElementById('vault-cmp-chart'), {
      type: 'bar',
      data: {
        labels: ['Completeness', 'Uniqueness', 'Validity', 'Consistency', 'Overall'],
        datasets: [
          { label: dsA.name, data: [qA.completeness, qA.uniqueness, qA.validity, qA.consistency, qA.overall], backgroundColor: 'rgba(34,211,238,0.72)', borderRadius: 6 },
          { label: dsB.name, data: [qB.completeness, qB.uniqueness, qB.validity, qB.consistency, qB.overall], backgroundColor: 'rgba(139,92,246,0.72)', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { min: 0, max: 100, grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#94a3b8' } }, x: { ticks: { color: '#e2e8f0' }, grid: { display: false } } },
        plugins: { legend: { labels: { color: '#e2e8f0' } } }
      }
    }));
  }

  document.getElementById('vault-search').oninput = (e) => { window.__ppVaultQ = e.target.value; PPRouter.renderCurrent(); document.getElementById('vault-search')?.focus(); };
  document.getElementById('cmp-a').onchange = (e) => { window.__ppCmpA = e.target.value; PPRouter.renderCurrent(); };
  document.getElementById('cmp-b').onchange = (e) => { window.__ppCmpB = e.target.value; PPRouter.renderCurrent(); };
  document.getElementById('cmp-export-btn').onclick = () => {
    const payload = { datasetA: dsA?.name, datasetB: dsB?.name, qualityA: qA?.overall, qualityB: qB?.overall, sharedCols, onlyA, onlyB };
    const fn = 'ProductPulse_Dataset_Comparison.json';
    PPUI.downloadBlob(JSON.stringify(payload, null, 2), fn, 'application/json');
    PPStore.recordExport('Dataset Comparison Report', fn, 'JSON', `${dsA?.name} vs ${dsB?.name}`);
    PPUI.toast('Exported comparison report');
  };

  container.querySelectorAll('[data-v-switch]').forEach(btn => {
    btn.onclick = () => { PPStore.setActive(btn.getAttribute('data-v-switch')); PPUI.toast('Switched active dataset'); };
  });
  container.querySelectorAll('[data-v-exp]').forEach(btn => {
    btn.onclick = () => {
      const d = datasets.find(x => x.id === btn.getAttribute('data-v-exp'));
      if (!d) return;
      PPUI.downloadBlob(PPAnalytics.toCSV(d.columns, d.rows), d.name, 'text/csv');
      PPStore.recordExport('Dataset CSV Export', d.name, 'CSV', d.name);
      PPUI.toast(`Exported ${d.name}`);
    };
  });
  container.querySelectorAll('[data-v-del]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-v-del');
      if (datasets.length <= 1) { PPUI.toast('Cannot delete the last remaining dataset.', 'warn'); return; }
      PPUI.confirmModal('Delete Dataset?', 'Remove this dataset from Local IndexedDB?', 'Delete', async () => {
        await PPStore.deleteDataset(id);
        PPUI.toast('Deleted dataset');
      });
    };
  });
};
