// PAGE 6 — ANALYTICS LAB (Route: /analytics)
window.PPPages = window.PPPages || {};
window.PPPages.analyticsLab = function (container, activeDs) {
  if (!activeDs) {
    container.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">No active dataset.</div>';
    return;
  }
  const { types } = PPAnalytics.detectColumnTypes(activeDs.columns, activeDs.rows);
  const numCols = activeDs.columns.filter(c => types[c] === 'numeric');

  if (!window.__ppLabTab) window.__ppLabTab = 'anomaly';
  const activeTab = window.__ppLabTab;

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Analytics Lab — Statistical Modeling Engine</h1>
        <p class="text-sm text-slate-400 mt-0.5">Active Dataset: <strong class="text-cyan-300">${PPAnalytics.escHtml(activeDs.name)}</strong> (${activeDs.rows.length} rows • ${numCols.length} numeric variables).</p>
      </div>
      <div class="flex flex-wrap gap-1.5 bg-slate-950/75 p-1.5 rounded-xl border border-slate-800">
        <button data-lab-tab="anomaly" class="lab-tab ${activeTab === 'anomaly' ? 'active' : ''}">1. Anomaly Detection</button>
        <button data-lab-tab="normalize" class="lab-tab ${activeTab === 'normalize' ? 'active' : ''}">2. Normalization</button>
        <button data-lab-tab="correlation" class="lab-tab ${activeTab === 'correlation' ? 'active' : ''}">3. Correlation</button>
        <button data-lab-tab="regression" class="lab-tab ${activeTab === 'regression' ? 'active' : ''}">4. Regression (QR-OLS)</button>
        <button data-lab-tab="forecast" class="lab-tab ${activeTab === 'forecast' ? 'active' : ''}">5. Forecast Simulator</button>
      </div>
    </div>

    <div id="lab-tab-body" class="space-y-5"></div>
  `;

  container.querySelectorAll('[data-lab-tab]').forEach(btn => {
    btn.onclick = () => {
      window.__ppLabTab = btn.getAttribute('data-lab-tab');
      PPUI.destroyCharts();
      window.PPPages.analyticsLab(container, PPStore.getActive());
    };
  });

  const body = document.getElementById('lab-tab-body');
  if (numCols.length < 1) {
    body.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">Active dataset has no numeric columns to analyze.</div>';
    return;
  }

  // TAB 1: ANOMALY DETECTION
  if (activeTab === 'anomaly') {
    let selCol = window.__ppAnomCol && numCols.includes(window.__ppAnomCol) ? window.__ppAnomCol : numCols[0];
    let selMethod = window.__ppAnomMethod || 'iqr';

    const renderAnom = () => {
      PPUI.destroyCharts();
      const res = PPAnalytics.detectAnomalies(activeDs.rows, selCol, selMethod, selMethod === 'iqr' ? 1.5 : 2.5);
      PPStore.setCache(activeDs.id, 'anomalyCol', selCol);
      PPStore.setCache(activeDs.id, 'anomalies', res);

      body.innerHTML = `
        <div class="glass-card p-5 space-y-4">
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="flex flex-wrap gap-3">
              <div>
                <label class="block text-xs text-slate-400 mb-1">Numeric Variable</label>
                <select id="an-col" class="pp-select">${numCols.map(c => `<option value="${PPAnalytics.escHtml(c)}" ${c === selCol ? 'selected' : ''}>${PPAnalytics.escHtml(c)}</option>`).join('')}</select>
              </div>
              <div>
                <label class="block text-xs text-slate-400 mb-1">Detection Method</label>
                <select id="an-method" class="pp-select">
                  <option value="iqr" ${selMethod === 'iqr' ? 'selected' : ''}>IQR Fence (1.5 × IQR)</option>
                  <option value="zscore" ${selMethod === 'zscore' ? 'selected' : ''}>Z-Score (|z| &gt; 2.5)</option>
                </select>
              </div>
            </div>
            <div class="flex gap-2">
              <button id="an-remove-btn" class="btn-danger-neon text-xs" ${!res.items.length ? 'disabled' : ''}>Remove ${res.items.length} Outlier(s)</button>
              <button id="an-export-btn" class="btn-outline-neon text-xs">⬇️ Export Anomalies CSV</button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">Flagged Outliers</div><div class="text-xl font-bold text-rose-400 mt-0.5">${res.items.length}</div></div>
            <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">Lower Bound</div><div class="text-xl font-bold text-cyan-300 mt-0.5">${res.lower !== null ? res.lower.toFixed(2) : '—'}</div></div>
            <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">Upper Bound</div><div class="text-xl font-bold text-cyan-300 mt-0.5">${res.upper !== null ? res.upper.toFixed(2) : '—'}</div></div>
            <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">Mean ± Std</div><div class="text-base font-bold text-white mt-1">${res.mean.toFixed(2)} ± ${res.std.toFixed(2)}</div></div>
          </div>

          <div class="relative h-72"><canvas id="an-chart"></canvas></div>

          ${res.items.length ? `
            <div class="overflow-x-auto rounded-xl border border-slate-800">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-900/90 text-slate-300"><tr><th class="px-3 py-2">Row #</th><th class="px-3 py-2">${PPAnalytics.escHtml(selCol)}</th><th class="px-3 py-2">Score</th><th class="px-3 py-2">Diagnostic Reason</th></tr></thead>
                <tbody class="divide-y divide-slate-800/70">
                  ${res.items.slice(0, 20).map(it => `<tr><td class="px-3 py-2 font-mono-code text-slate-400">#${it.rowIndex + 1}</td><td class="px-3 py-2 font-bold text-rose-300">${it.value}</td><td class="px-3 py-2 font-mono-code">${it.score}</td><td class="px-3 py-2 text-slate-300">${PPAnalytics.escHtml(it.reason)}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="text-xs text-emerald-300 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30">No statistical anomalies detected for this variable under the selected threshold.</div>'}
        </div>
      `;

      const ptsNormal = [], ptsOut = [];
      activeDs.rows.forEach((r, idx) => {
        const v = PPAnalytics.toNum(r[selCol]);
        if (Number.isNaN(v)) return;
        if (res.indices.has(idx)) ptsOut.push({ x: idx + 1, y: v });
        else ptsNormal.push({ x: idx + 1, y: v });
      });
      const ctx = document.getElementById('an-chart');
      if (ctx && typeof Chart !== 'undefined') {
        PPUI.registerChart(new Chart(ctx, {
          type: 'scatter',
          data: {
            datasets: [
              { label: 'Normal Records', data: ptsNormal, backgroundColor: 'rgba(34,211,238,0.65)', pointRadius: 4 },
              { label: 'Flagged Anomalies', data: ptsOut, backgroundColor: 'rgba(244,63,94,0.95)', pointRadius: 7, pointStyle: 'triangle' }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { title: { display: true, text: 'Row Index', color: '#94a3b8' }, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
              y: { title: { display: true, text: selCol, color: '#94a3b8' }, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } }
            },
            plugins: { legend: { labels: { color: '#e2e8f0' } } }
          }
        }));
      }

      document.getElementById('an-col').onchange = (e) => { selCol = window.__ppAnomCol = e.target.value; renderAnom(); };
      document.getElementById('an-method').onchange = (e) => { selMethod = window.__ppAnomMethod = e.target.value; renderAnom(); };
      document.getElementById('an-remove-btn').onclick = () => {
        PPUI.confirmModal('Remove Flagged Outliers?', `Remove ${res.items.length} outlier row(s) from ${activeDs.name}? (Undoable in Data Hub)`, 'Remove Outliers', async () => {
          await PPStore.mutateActive(ds => {
            ds.rows = ds.rows.filter((_, idx) => !res.indices.has(idx));
          }, `Removed ${res.items.length} anomalies in ${selCol}`);
          PPUI.toast(`Removed ${res.items.length} outlier row(s)`);
        });
      };
      document.getElementById('an-export-btn').onclick = () => {
        const outRows = res.items.map(it => ({ Row_Index: it.rowIndex + 1, Column: selCol, Value: it.value, Score: it.score, Reason: it.reason }));
        const csv = PPAnalytics.toCSV(['Row_Index', 'Column', 'Value', 'Score', 'Reason'], outRows);
        const fn = activeDs.name.replace(/\.\w+$/, '') + '_anomalies.csv';
        PPUI.downloadBlob(csv, fn, 'text/csv');
        PPStore.recordExport('Anomaly Detection CSV', fn, 'CSV', activeDs.name);
        PPUI.toast('Exported anomalies report');
      };
    };
    renderAnom();
    return;
  }

  // TAB 2: NORMALIZATION
  if (activeTab === 'normalize') {
    body.innerHTML = `
      <div class="glass-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-base font-bold text-white">Feature Scaling &amp; Normalization</h2>
            <p class="text-xs text-slate-400">Scale numeric features to comparable ranges before regression or distance-based modeling (undoable).</p>
          </div>
          <div class="flex gap-2">
            <select id="norm-method" class="pp-select">
              <option value="minmax">Min-Max Scaling [0, 1]</option>
              <option value="zscore">Z-Score Standardization (μ=0, σ=1)</option>
            </select>
            <button id="norm-apply-btn" class="btn-primary-neon text-xs">Apply Normalization</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${numCols.map(c => `
            <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-xs text-slate-200 cursor-pointer">
              <input type="checkbox" class="norm-col-cb" value="${PPAnalytics.escHtml(c)}" checked />
              ${PPAnalytics.escHtml(c)}
            </label>
          `).join('')}
        </div>
        <div class="text-xs text-slate-300 p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-400/20">
          <strong>Statistical Rationale:</strong> Min-Max maps values via <code>(x - min) / (max - min)</code>; Z-Score centers via <code>(x - μ) / σ</code> so variables on large dollar scales do not dominate smaller rate metrics.
        </div>
      </div>
    `;
    document.getElementById('norm-apply-btn').onclick = async () => {
      const cols = Array.from(container.querySelectorAll('.norm-col-cb:checked')).map(el => el.value);
      if (!cols.length) { PPUI.toast('Select at least one column.', 'warn'); return; }
      const method = document.getElementById('norm-method').value;
      await PPStore.mutateActive(ds => {
        const res = PPAnalytics.normalizeDataset(ds.rows, cols, method);
        ds.rows = res.rows;
      }, `Normalized ${cols.length} column(s) (${method})`);
      PPUI.toast(`Applied ${method} normalization to ${cols.length} column(s)`);
    };
    return;
  }

  // TAB 3: PEARSON CORRELATION
  if (activeTab === 'correlation') {
    if (numCols.length < 2) {
      body.innerHTML = '<div class="glass-card p-6 text-slate-400 text-sm">Need at least 2 numeric columns for Pearson correlation.</div>';
      return;
    }
    const corr = PPAnalytics.computeCorrelationMatrix(activeDs.rows, numCols);
    PPStore.setCache(activeDs.id, 'correlation', corr);

    body.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 glass-card p-5">
          <div class="flex items-center justify-between mb-2">
            <h2 class="font-display text-base font-bold text-white">Pearson Correlation Heatmap</h2>
            <button id="corr-export-btn" class="btn-outline-neon text-xs">⬇️ Export Matrix CSV</button>
          </div>
          <div id="corr-plotly" class="w-full h-80"></div>
        </div>
        <div class="lg:col-span-5 glass-card p-5 space-y-3">
          <h2 class="font-display text-base font-bold text-white">Strongest Variable Pairs</h2>
          <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
            ${corr.pairs.slice(0, 12).map(p => `
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/75 border border-slate-800 text-xs">
                <span class="text-slate-200 font-medium">${PPAnalytics.escHtml(p.a)} ↔ ${PPAnalytics.escHtml(p.b)}</span>
                <span class="font-mono-code font-bold ${p.r >= 0.5 ? 'text-cyan-300' : p.r <= -0.5 ? 'text-rose-400' : 'text-slate-400'}">r = ${p.r.toFixed(3)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    if (typeof Plotly !== 'undefined') {
      Plotly.newPlot('corr-plotly', [{
        z: corr.matrix,
        x: corr.cols,
        y: corr.cols,
        type: 'heatmap',
        colorscale: [[0, '#be123c'], [0.5, '#0f172a'], [1, '#22d3ee']],
        zmin: -1,
        zmax: 1
      }], {
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { color: '#cbd5e1', size: 11 },
        margin: { t: 10, l: 100, r: 20, b: 80 }
      }, { responsive: true, displayModeBar: false });
    }

    document.getElementById('corr-export-btn').onclick = () => {
      const rows = corr.pairs.map(p => ({ Variable_A: p.a, Variable_B: p.b, Pearson_r: p.r, Sample_N: p.n }));
      const fn = activeDs.name.replace(/\.\w+$/, '') + '_correlation.csv';
      PPUI.downloadBlob(PPAnalytics.toCSV(['Variable_A', 'Variable_B', 'Pearson_r', 'Sample_N'], rows), fn, 'text/csv');
      PPStore.recordExport('Correlation Matrix CSV', fn, 'CSV', activeDs.name);
      PPUI.toast('Exported correlation matrix');
    };
    return;
  }

  // TAB 4: MULTIPLE LINEAR REGRESSION (Householder QR OLS)
  if (activeTab === 'regression') {
    if (numCols.length < 2) {
      body.innerHTML = '<div class="glass-card p-6 text-slate-400 text-sm">Need at least 2 numeric columns for Multiple Linear Regression.</div>';
      return;
    }
    let targetCol = window.__ppRegTarget && numCols.includes(window.__ppRegTarget) ? window.__ppRegTarget : numCols[numCols.length - 1];
    let featureCols = (window.__ppRegFeatures || []).filter(c => numCols.includes(c) && c !== targetCol);
    if (!featureCols.length) featureCols = numCols.filter(c => c !== targetCol).slice(0, Math.min(3, numCols.length - 1));

    const renderReg = () => {
      const reg = PPAnalytics.runMultipleRegression(activeDs.rows, targetCol, featureCols);
      if (!reg.error) PPStore.setCache(activeDs.id, 'regression', reg);

      body.innerHTML = `
        <div class="glass-card p-5 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div class="md:col-span-4">
              <label class="block text-xs text-slate-400 mb-1">Target Variable (Y)</label>
              <select id="reg-target" class="pp-select w-full">
                ${numCols.map(c => `<option value="${PPAnalytics.escHtml(c)}" ${c === targetCol ? 'selected' : ''}>${PPAnalytics.escHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="md:col-span-8">
              <label class="block text-xs text-slate-400 mb-1">Predictor Features (X₁ … Xₖ)</label>
              <div class="flex flex-wrap gap-2">
                ${numCols.filter(c => c !== targetCol).map(c => `
                  <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 cursor-pointer">
                    <input type="checkbox" class="reg-feat-cb" value="${PPAnalytics.escHtml(c)}" ${featureCols.includes(c) ? 'checked' : ''} />
                    ${PPAnalytics.escHtml(c)}
                  </label>
                `).join('')}
              </div>
            </div>
          </div>

          ${reg.error ? `
            <div class="p-4 rounded-xl bg-rose-950/50 border border-rose-400/40 text-xs text-rose-200">${PPAnalytics.escHtml(reg.error)}</div>
          ` : `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div class="p-3 rounded-xl bg-slate-900/75 border border-cyan-400/30"><div class="text-slate-400">R² Score</div><div class="text-2xl font-bold text-cyan-300 mt-0.5">${reg.r2.toFixed(4)}</div></div>
              <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">Adjusted R²</div><div class="text-2xl font-bold text-violet-300 mt-0.5">${reg.adjR2.toFixed(4)}</div></div>
              <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">RMSE</div><div class="text-2xl font-bold text-white mt-0.5">${reg.rmse.toLocaleString()}</div></div>
              <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800"><div class="text-slate-400">MAE (n=${reg.n})</div><div class="text-2xl font-bold text-emerald-300 mt-0.5">${reg.mae.toLocaleString()}</div></div>
            </div>

            ${reg.highCollinear.length ? `
              <div class="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200">
                ⚠️ High multicollinearity detected (|r| ≥ 0.85): ${reg.highCollinear.map(p => `${p.a} ↔ ${p.b} (r=${p.r})`).join(', ')}. Consider removing one redundant predictor.
              </div>
            ` : ''}

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div class="lg:col-span-5 space-y-2">
                <div class="flex items-center justify-between">
                  <h3 class="font-display text-sm font-bold text-white">Model Coefficients (Householder QR)</h3>
                  <button id="reg-export-btn" class="btn-outline-neon text-xs py-1 px-2">⬇️ Export JSON</button>
                </div>
                <div class="rounded-xl border border-slate-800 overflow-hidden">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-900 text-slate-400"><tr><th class="px-3 py-2">Term</th><th class="px-3 py-2 text-right">Coefficient (β)</th></tr></thead>
                    <tbody class="divide-y divide-slate-800/70 font-mono-code">
                      <tr><td class="px-3 py-2 text-slate-300">Intercept (β₀)</td><td class="px-3 py-2 text-right text-cyan-300">${reg.intercept.toFixed(4)}</td></tr>
                      ${reg.featureCols.map(f => `<tr><td class="px-3 py-2 text-white">${PPAnalytics.escHtml(f)}</td><td class="px-3 py-2 text-right ${reg.weights[f] >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${reg.weights[f].toFixed(4)}</td></tr>`).join('')}
                    </tbody>
                  </table>
                </div>
                <button class="btn-primary-neon w-full text-xs mt-2" onclick="window.__ppLabTab='forecast'; PPRouter.renderCurrent();">Open in Forecast Simulator →</button>
              </div>
              <div class="lg:col-span-7">
                <div class="text-xs text-slate-400 mb-1">Actual vs. Predicted (${PPAnalytics.escHtml(targetCol)})</div>
                <div id="reg-plotly" class="w-full h-72"></div>
              </div>
            </div>
          `}
        </div>
      `;

      if (!reg.error && typeof Plotly !== 'undefined') {
        const minV = Math.min(...reg.yActual, ...reg.yPred);
        const maxV = Math.max(...reg.yActual, ...reg.yPred);
        Plotly.newPlot('reg-plotly', [
          { x: reg.yActual, y: reg.yPred, mode: 'markers', type: 'scatter', name: 'Observations', marker: { color: '#22d3ee', size: 6, opacity: 0.8 } },
          { x: [minV, maxV], y: [minV, maxV], mode: 'lines', name: 'Ideal Fit (y=x)', line: { color: '#a78bfa', dash: 'dash' } }
        ], {
          paper_bgcolor: 'rgba(0,0,0,0)',
          plot_bgcolor: 'rgba(0,0,0,0)',
          font: { color: '#cbd5e1', size: 11 },
          xaxis: { title: 'Actual', gridcolor: 'rgba(148,163,184,0.12)' },
          yaxis: { title: 'Predicted', gridcolor: 'rgba(148,163,184,0.12)' },
          margin: { t: 10, l: 55, r: 15, b: 45 }
        }, { responsive: true, displayModeBar: false });
      }

      document.getElementById('reg-target').onchange = (e) => {
        targetCol = window.__ppRegTarget = e.target.value;
        featureCols = numCols.filter(c => c !== targetCol).slice(0, Math.min(3, numCols.length - 1));
        window.__ppRegFeatures = featureCols;
        renderReg();
      };
      body.querySelectorAll('.reg-feat-cb').forEach(cb => {
        cb.onchange = () => {
          featureCols = Array.from(body.querySelectorAll('.reg-feat-cb:checked')).map(el => el.value);
          window.__ppRegFeatures = featureCols;
          renderReg();
        };
      });
      const expBtn = document.getElementById('reg-export-btn');
      if (expBtn && !reg.error) {
        expBtn.onclick = () => {
          const fn = activeDs.name.replace(/\.\w+$/, '') + '_regression.json';
          PPUI.downloadBlob(JSON.stringify({ dataset: activeDs.name, ...reg }, null, 2), fn, 'application/json');
          PPStore.recordExport('Regression Model JSON', fn, 'JSON', activeDs.name);
          PPUI.toast('Exported regression model');
        };
      }
    };
    renderReg();
    return;
  }

  // TAB 5: FORECAST SIMULATOR
  if (activeTab === 'forecast') {
    let cache = PPStore.getCache(activeDs.id);
    let reg = cache.regression;
    if (!reg || reg.error) {
      if (numCols.length >= 2) {
        reg = PPAnalytics.runMultipleRegression(activeDs.rows, numCols[numCols.length - 1], numCols.slice(0, Math.min(3, numCols.length - 1)));
        if (!reg.error) PPStore.setCache(activeDs.id, 'regression', reg);
      }
    }
    if (!reg || reg.error) {
      body.innerHTML = '<div class="glass-card p-6 text-slate-400 text-sm">Fit a valid Multiple Linear Regression model first to run What-If forecasts.</div>';
      return;
    }
    if (!window.__ppScenarios) window.__ppScenarios = [];
    const currentVals = {};
    reg.featureCols.forEach(f => { currentVals[f] = reg.featureStats[f].mean; });

    const computePred = () => {
      let y = reg.intercept;
      reg.featureCols.forEach(f => { y += reg.weights[f] * currentVals[f]; });
      return y;
    };

    body.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 glass-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-display text-base font-bold text-white">Interactive What-If Sliders</h2>
            <span class="text-xs font-mono-code text-cyan-300">Target: ${PPAnalytics.escHtml(reg.targetCol)} (R²=${reg.r2})</span>
          </div>
          <div class="space-y-4">
            ${reg.featureCols.map(f => {
              const s = reg.featureStats[f];
              const step = Math.max(0.01, (s.max - s.min) / 100);
              return `
                <div>
                  <div class="flex justify-between text-xs mb-1">
                    <span class="text-slate-200 font-medium">${PPAnalytics.escHtml(f)}</span>
                    <span id="fc-val-${PPAnalytics.escHtml(f)}" class="font-mono-code text-cyan-300">${s.mean.toFixed(2)}</span>
                  </div>
                  <input type="range" data-fc-slider="${PPAnalytics.escHtml(f)}" min="${s.min}" max="${s.max}" step="${step}" value="${s.mean}" class="w-full accent-cyan-400 cursor-pointer" />
                </div>
              `;
            }).join('')}
          </div>
          <div class="p-4 rounded-xl bg-gradient-to-r from-cyan-500/15 to-violet-500/15 border border-cyan-400/35 flex items-center justify-between">
            <div>
              <div class="text-xs text-slate-300 uppercase">Predicted ${PPAnalytics.escHtml(reg.targetCol)}</div>
              <div id="fc-pred-out" class="font-display text-3xl font-bold text-white mt-0.5">${computePred().toFixed(2)}</div>
            </div>
            <button id="fc-save-scenario" class="btn-primary-neon text-xs">+ Save Scenario</button>
          </div>
        </div>

        <div class="lg:col-span-5 glass-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-display text-base font-bold text-white">Saved Forecast Scenarios</h2>
            <button id="fc-clear-scenarios" class="text-xs text-rose-300 hover:underline">Clear</button>
          </div>
          <div id="fc-scenarios-list" class="space-y-2 max-h-72 overflow-y-auto"></div>
        </div>
      </div>
    `;

    const renderScenarios = () => {
      const host = document.getElementById('fc-scenarios-list');
      if (!window.__ppScenarios.length) {
        host.innerHTML = '<div class="text-xs text-slate-500 py-8 text-center">Adjust sliders and click "+ Save Scenario" to compare forecasts.</div>';
        return;
      }
      host.innerHTML = window.__ppScenarios.map((sc, i) => `
        <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-800 text-xs">
          <div class="flex justify-between font-semibold text-white">
            <span>Scenario #${i + 1}</span>
            <span class="font-mono-code text-cyan-300">${sc.predicted.toFixed(2)}</span>
          </div>
          <div class="text-[11px] text-slate-400 mt-1">${Object.entries(sc.inputs).map(([k, v]) => `${k}: ${v.toFixed(1)}`).join(' • ')}</div>
        </div>
      `).join('');
    };
    renderScenarios();

    body.querySelectorAll('[data-fc-slider]').forEach(sl => {
      sl.oninput = () => {
        const f = sl.getAttribute('data-fc-slider');
        currentVals[f] = Number(sl.value);
        document.getElementById(`fc-val-${f}`).textContent = currentVals[f].toFixed(2);
        document.getElementById('fc-pred-out').textContent = computePred().toFixed(2);
      };
    });
    document.getElementById('fc-save-scenario').onclick = () => {
      window.__ppScenarios.unshift({ inputs: { ...currentVals }, predicted: computePred(), target: reg.targetCol });
      PPStore.setCache(activeDs.id, 'scenarios', window.__ppScenarios);
      renderScenarios();
      PPUI.toast('Forecast scenario saved');
    };
    document.getElementById('fc-clear-scenarios').onclick = () => {
      window.__ppScenarios = [];
      renderScenarios();
    };
  }
};
