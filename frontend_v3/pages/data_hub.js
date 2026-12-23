// PAGE 2 — DATA HUB (Route: /data-hub)
window.PPPages = window.PPPages || {};
window.PPPages.dataHub = function (container, activeDs) {
  const qual = activeDs ? PPAnalytics.computeDataQuality(activeDs.columns, activeDs.rows) : null;
  const demoList = window.PPSampleDatasets.getAll();

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Data Hub — Upload &amp; Cleaning Pipeline</h1>
        <p class="text-sm text-slate-400 mt-0.5">Ingest CSV, JSON, or TSV files, load realistic DEMO DATA, and clean missing values or duplicates with full Undo/Redo.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button id="dh-undo-btn" class="btn-outline-neon" ${!activeDs || !activeDs.undoStack.length ? 'disabled' : ''}>↶ Undo (${activeDs ? activeDs.undoStack.length : 0})</button>
        <button id="dh-redo-btn" class="btn-outline-neon" ${!activeDs || !activeDs.redoStack.length ? 'disabled' : ''}>↷ Redo (${activeDs ? activeDs.redoStack.length : 0})</button>
        <button id="dh-reset-btn" class="btn-outline-neon">↺ Reset Original</button>
        <button id="dh-new-btn" class="btn-primary-neon">+ Create Custom Dataset</button>
      </div>
    </div>

    <!-- Upload & Sample Datasets Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-6 glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-white">Multi-Format File Upload</h2>
          <span class="text-xs font-mono-code text-cyan-300">CSV • JSON • TSV (Max 15 MB)</span>
        </div>
        <div id="dh-dropzone" class="border-2 border-dashed border-cyan-400/35 rounded-2xl p-7 text-center bg-slate-950/60 hover:border-cyan-400/75 transition-colors cursor-pointer">
          <div class="text-3xl mb-2">📂</div>
          <div class="text-sm font-semibold text-white">Drag &amp; drop one or multiple datasets here</div>
          <div class="text-xs text-slate-400 mt-1">RFC-4180 quoted CSV, TSV, and JSON arrays supported with automatic schema validation</div>
          <input type="file" id="dh-file-input" class="hidden" accept=".csv,.json,.tsv,.txt" multiple />
          <button id="dh-choose-btn" class="btn-primary-neon mt-4">Choose Files</button>
        </div>
        <div id="dh-magic-box" class="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-400/25">
          <div class="text-[11px] font-mono-code text-cyan-300 uppercase tracking-wider mb-1">Active File Intelligence</div>
          <div id="dh-magic-desc" class="text-xs text-slate-200 leading-relaxed"></div>
        </div>
      </div>

      <div class="lg:col-span-6 glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-white">Ready-to-Use Sample Datasets</h2>
          <span class="badge-demo">DEMO DATA</span>
        </div>
        <p class="text-xs text-slate-400">Load or switch to any of the 8 pre-built industry datasets (all clearly labeled DEMO DATA):</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${demoList.map(d => `
            <button data-load-demo="${d.id}" class="p-2.5 rounded-xl bg-slate-900/75 border ${activeDs && activeDs.id === d.id ? 'border-cyan-400/60 bg-cyan-500/10' : 'border-slate-800 hover:border-cyan-400/40'} text-left transition-all cursor-pointer">
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-semibold text-white truncate">${PPAnalytics.escHtml(d.label)}</span>
                <span class="text-[10px] font-mono-code text-violet-300">${d.rows.length} rows</span>
              </div>
              <div class="text-[11px] text-slate-400 truncate mt-0.5">${PPAnalytics.escHtml(d.folder)}</div>
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <!-- Data Cleaning Pipeline -->
    <section class="glass-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-white">Data Cleaning &amp; Preprocessing Pipeline</h2>
          <p class="text-xs text-slate-400">All operations update the shared active dataset across Data Manager, Quality, Analytics Lab, Lifecycle, and Reports.</p>
        </div>
        <div class="flex items-center gap-3 text-xs font-mono-code">
          <span class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-400/30">Missing: ${qual ? qual.missingCells : 0}</span>
          <span class="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-400/30">Duplicates: ${qual ? qual.duplicateRows : 0}</span>
          <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">Quality: ${qual ? qual.overall : 0}%</span>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
          <div class="text-xs font-semibold text-cyan-300 uppercase">1. Missing Values</div>
          <select id="dh-missing-strategy" class="pp-select w-full">
            <option value="mean">Impute Numeric Mean / Text Mode</option>
            <option value="median">Impute Numeric Median / Text Mode</option>
            <option value="zero">Fill Missing with 0 / "Unknown"</option>
            <option value="drop">Drop Rows with Missing Values</option>
          </select>
          <button id="dh-apply-missing" class="btn-primary-neon w-full text-xs">Apply Missing-Value Fix</button>
        </div>

        <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
          <div class="text-xs font-semibold text-violet-300 uppercase">2. Exact Duplicates</div>
          <p class="text-xs text-slate-400">Currently detected <strong class="text-white">${qual ? qual.duplicateRows : 0}</strong> exact duplicate record(s) in active dataset.</p>
          <button id="dh-remove-dups" class="btn-outline-neon w-full text-xs">Remove Duplicate Rows</button>
        </div>

        <div class="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
          <div class="text-xs font-semibold text-emerald-300 uppercase">3. Quick Full Clean</div>
          <p class="text-xs text-slate-400">Trim whitespace, deduplicate rows, and impute remaining missing cells in one step.</p>
          <button id="dh-quick-clean" class="btn-primary-neon w-full text-xs">Run Auto-Clean Pipeline</button>
        </div>
      </div>
    </section>

    <!-- Dataset Preview & Metadata -->
    <section class="glass-card p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 class="font-display text-base font-bold text-white">Dataset Preview (First 12 Rows)</h2>
          ${activeDs ? `<span class="${activeDs.isDemo ? 'badge-demo' : 'badge-uploaded'}">${activeDs.isDemo ? 'DEMO DATA' : 'UPLOADED'}</span>` : ''}
        </div>
        <button class="btn-outline-neon text-xs" onclick="PPRouter.navigate('/data-manager')">Open Full Interactive Table →</button>
      </div>
      <div class="overflow-x-auto rounded-xl border border-slate-800">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-900/90 text-slate-300">
            <tr>
              <th class="px-3 py-2 font-mono-code text-slate-500">#</th>
              ${(activeDs ? activeDs.columns : []).map(c => `<th class="px-3 py-2 whitespace-nowrap font-semibold">${PPAnalytics.escHtml(c)}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            ${(activeDs ? activeDs.rows.slice(0, 12) : []).map((r, i) => `
              <tr class="hover:bg-cyan-500/5">
                <td class="px-3 py-2 font-mono-code text-slate-500">${i + 1}</td>
                ${activeDs.columns.map(c => {
                  const miss = PPAnalytics.isMissing(r[c]);
                  return `<td class="px-3 py-2 whitespace-nowrap ${miss ? 'text-amber-400 italic' : 'text-slate-200'}">${miss ? 'MISSING' : PPAnalytics.escHtml(r[c])}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  // Magic word-by-word description reveal
  if (activeDs) {
    PPUI.renderMagicWords(document.getElementById('dh-magic-desc'), `${activeDs.name}: ${activeDs.description}`);
  }

  // File Upload handlers
  const fileInput = document.getElementById('dh-file-input');
  const dropzone = document.getElementById('dh-dropzone');
  document.getElementById('dh-choose-btn').onclick = (e) => { e.stopPropagation(); fileInput.click(); };
  dropzone.onclick = () => fileInput.click();
  dropzone.ondragover = (e) => { e.preventDefault(); dropzone.classList.add('border-cyan-400'); };
  dropzone.ondragleave = () => dropzone.classList.remove('border-cyan-400');
  dropzone.ondrop = (e) => {
    e.preventDefault();
    dropzone.classList.remove('border-cyan-400');
    handleFiles(e.dataTransfer.files);
  };
  fileInput.onchange = () => handleFiles(fileInput.files);

  function handleFiles(fileList) {
    if (!fileList || !fileList.length) return;
    Array.from(fileList).forEach(file => {
      if (file.size > 15 * 1024 * 1024) {
        PPUI.toast(`${file.name} exceeds 15 MB limit.`, 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        PPUI.showLoadingEffect(`Processing ${file.name}`, 'Parsing records, inferring column types & saving to IndexedDB', async () => {
          try {
            const txt = String(reader.result || '');
            const lower = file.name.toLowerCase();
            let parsed;
            if (lower.endsWith('.json')) parsed = PPAnalytics.parseJSONText(txt);
            else if (lower.endsWith('.tsv')) parsed = PPAnalytics.parseDelimited(txt, '\t');
            else parsed = PPAnalytics.parseDelimited(txt, ',');

            await PPStore.addDataset({
              name: file.name,
              label: file.name.replace(/\.\w+$/, ''),
              folder: 'Uploaded',
              tags: ['Uploaded', lower.endsWith('.json') ? 'JSON' : lower.endsWith('.tsv') ? 'TSV' : 'CSV'],
              isDemo: false,
              description: `Uploaded ${parsed.rows.length} rows across ${parsed.columns.length} columns (${(file.size / 1024).toFixed(1)} KB).`,
              columns: parsed.columns,
              rows: parsed.rows
            });
            PPUI.toast(`Loaded ${file.name} (${parsed.rows.length} rows)`);
          } catch (err) {
            PPUI.toast(`Failed to parse ${file.name}: ${err.message}`, 'error');
          }
        });
      };
      reader.readAsText(file);
    });
  }

  // Demo buttons
  container.querySelectorAll('[data-load-demo]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.getAttribute('data-load-demo');
      const existing = PPStore.state.datasets.find(d => d.id === id);
      PPUI.showLoadingEffect('Loading DEMO DATA', 'Switching active workspace & recalculating metrics', async () => {
        if (existing) {
          PPStore.setActive(id);
        } else {
          const fresh = window.PPSampleDatasets.getById(id);
          if (fresh) await PPStore.addDataset(fresh);
        }
        PPUI.toast('Switched to DEMO DATA dataset');
      });
    };
  });

  // Cleaning actions
  document.getElementById('dh-apply-missing').onclick = async () => {
    if (!activeDs) return;
    const strat = document.getElementById('dh-missing-strategy').value;
    await PPStore.mutateActive(ds => {
      const { types } = PPAnalytics.detectColumnTypes(ds.columns, ds.rows);
      if (strat === 'drop') {
        ds.rows = ds.rows.filter(r => ds.columns.every(c => !PPAnalytics.isMissing(r[c])));
        return;
      }
      ds.columns.forEach(col => {
        if (types[col] === 'numeric') {
          const vals = ds.rows.map(r => PPAnalytics.toNum(r[col])).filter(v => !Number.isNaN(v)).sort((a, b) => a - b);
          const fill = strat === 'zero' ? 0
            : strat === 'median' ? (vals.length ? vals[Math.floor(vals.length / 2)] : 0)
            : (vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0);
          ds.rows.forEach(r => { if (PPAnalytics.isMissing(r[col])) r[col] = fill; });
        } else {
          const freq = {};
          ds.rows.forEach(r => { if (!PPAnalytics.isMissing(r[col])) freq[r[col]] = (freq[r[col]] || 0) + 1; });
          const mode = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown';
          const fill = strat === 'zero' ? 'Unknown' : mode;
          ds.rows.forEach(r => { if (PPAnalytics.isMissing(r[col])) r[col] = fill; });
        }
      });
    }, `Missing-value clean (${strat})`);
    PPUI.toast(`Applied missing-value cleaning (${strat})`);
  };

  document.getElementById('dh-remove-dups').onclick = async () => {
    if (!activeDs) return;
    const dups = PPAnalytics.findDuplicateIndices(activeDs.columns, activeDs.rows);
    if (!dups.size) { PPUI.toast('No exact duplicate rows found.', 'warn'); return; }
    await PPStore.mutateActive(ds => {
      ds.rows = ds.rows.filter((_, idx) => !dups.has(idx));
    }, `Removed ${dups.size} duplicate row(s)`);
    PPUI.toast(`Removed ${dups.size} duplicate row(s)`);
  };

  document.getElementById('dh-quick-clean').onclick = async () => {
    if (!activeDs) return;
    await PPStore.mutateActive(ds => {
      // Trim strings
      ds.rows.forEach(r => ds.columns.forEach(c => { if (typeof r[c] === 'string') r[c] = r[c].trim(); }));
      // Deduplicate
      const dups = PPAnalytics.findDuplicateIndices(ds.columns, ds.rows);
      ds.rows = ds.rows.filter((_, idx) => !dups.has(idx));
      // Impute mean / mode
      const { types } = PPAnalytics.detectColumnTypes(ds.columns, ds.rows);
      ds.columns.forEach(col => {
        if (types[col] === 'numeric') {
          const vals = ds.rows.map(r => PPAnalytics.toNum(r[col])).filter(v => !Number.isNaN(v));
          const mean = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0;
          ds.rows.forEach(r => { if (PPAnalytics.isMissing(r[col])) r[col] = mean; });
        } else {
          const freq = {};
          ds.rows.forEach(r => { if (!PPAnalytics.isMissing(r[col])) freq[r[col]] = (freq[r[col]] || 0) + 1; });
          const mode = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown';
          ds.rows.forEach(r => { if (PPAnalytics.isMissing(r[col])) r[col] = mode; });
        }
      });
    }, 'Ran Auto-Clean Pipeline');
    PPUI.toast('Auto-Clean pipeline completed');
  };

  document.getElementById('dh-undo-btn').onclick = async () => {
    if (await PPStore.undoActive()) PPUI.toast('Undid last transformation');
  };
  document.getElementById('dh-redo-btn').onclick = async () => {
    if (await PPStore.redoActive()) PPUI.toast('Redid transformation');
  };
  document.getElementById('dh-reset-btn').onclick = () => {
    PPUI.confirmModal('Reset Dataset to Original?', 'This restores all original rows and columns for the active dataset (undoable).', 'Reset Dataset', async () => {
      await PPStore.resetActive();
      PPUI.toast('Dataset restored to original snapshot');
    });
  };
  document.getElementById('dh-new-btn').onclick = () => {
    PPUI.promptModal('Create Custom Dataset', 'Enter dataset filename (e.g., Q4_Launch_Plan.csv)', 'Custom_PLM_Dataset.csv', async (name) => {
      await PPStore.addDataset({
        name: name.endsWith('.csv') ? name : name + '.csv',
        label: name.replace(/\.\w+$/, ''),
        folder: 'Uploaded',
        tags: ['Custom'],
        isDemo: false,
        description: 'User-created starter PLM dataset ready for editing and analysis.',
        columns: ['Product_ID', 'Lifecycle_Stage', 'Marketing_Spend', 'Units_Sold', 'Revenue_USD'],
        rows: [
          { Product_ID: 'CUST-01', Lifecycle_Stage: 'Introduction', Marketing_Spend: 12000, Units_Sold: 240, Revenue_USD: 36000 },
          { Product_ID: 'CUST-02', Lifecycle_Stage: 'Growth', Marketing_Spend: 24000, Units_Sold: 620, Revenue_USD: 93000 },
          { Product_ID: 'CUST-03', Lifecycle_Stage: 'Maturity', Marketing_Spend: 18000, Units_Sold: 540, Revenue_USD: 78000 },
          { Product_ID: 'CUST-04', Lifecycle_Stage: 'Decline', Marketing_Spend: 6500, Units_Sold: 150, Revenue_USD: 19500 }
        ]
      });
      PPUI.toast(`Created custom dataset "${name}"`);
    });
  };
};
