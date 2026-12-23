// PAGE 4 — SMART SORTING & FILTERING (Route: /data-manager)
window.PPPages = window.PPPages || {};
window.PPPages.dataManager = function (container, activeDs) {
  if (!activeDs) {
    container.innerHTML = '<div class="glass-card p-8 text-center text-slate-400">No active dataset. Load one in Data Hub.</div>';
    return;
  }

  // Per-dataset view state
  if (!window.__ppDmState || window.__ppDmState.dsId !== activeDs.id) {
    window.__ppDmState = {
      dsId: activeDs.id,
      globalQuery: '',
      colQueryCol: activeDs.columns[0] || '',
      colQueryVal: '',
      sorts: [], // [{ col, dir: 'asc'|'desc'|'stage' }]
      filterLogic: 'AND',
      filters: [], // [{ col, op, val }]
      hiddenCols: new Set(),
      page: 1,
      pageSize: PPStore.state.settings.defaultPageSize || 25,
      showColPanel: false
    };
  }
  const st = window.__ppDmState;
  const { types } = PPAnalytics.detectColumnTypes(activeDs.columns, activeDs.rows);
  const dupSet = PPAnalytics.findDuplicateIndices(activeDs.columns, activeDs.rows);
  const numCols = activeDs.columns.filter(c => types[c] === 'numeric');
  const anomalySet = new Set();
  if (numCols.length) {
    numCols.forEach(c => {
      const a = PPAnalytics.detectAnomalies(activeDs.rows, c, 'iqr', 1.5);
      a.indices.forEach(idx => anomalySet.add(idx));
    });
  }

  function applyFilterAndSort() {
    let indexed = activeDs.rows.map((row, idx) => ({ row, idx }));

    // Global & column search
    const gq = st.globalQuery.trim().toLowerCase();
    const cq = st.colQueryVal.trim().toLowerCase();
    if (gq) {
      indexed = indexed.filter(({ row }) => activeDs.columns.some(c => String(row[c] ?? '').toLowerCase().includes(gq)));
    }
    if (cq && st.colQueryCol) {
      indexed = indexed.filter(({ row }) => String(row[st.colQueryCol] ?? '').toLowerCase().includes(cq));
    }

    // Advanced AND/OR filters
    if (st.filters.length) {
      indexed = indexed.filter(({ row, idx }) => {
        const evalCond = (f) => {
          const v = row[f.col];
          if (f.op === 'is_missing') return PPAnalytics.isMissing(v);
          if (f.op === 'not_missing') return !PPAnalytics.isMissing(v);
          if (f.op === 'is_duplicate') return dupSet.has(idx);
          if (f.op === 'is_anomaly') return anomalySet.has(idx);
          const sv = String(v ?? '').toLowerCase();
          const fv = String(f.val ?? '').toLowerCase();
          if (f.op === 'contains') return sv.includes(fv);
          if (f.op === 'equals') return sv === fv;
          const nv = PPAnalytics.toNum(v), nf = PPAnalytics.toNum(f.val);
          if (f.op === 'gt') return !Number.isNaN(nv) && !Number.isNaN(nf) && nv > nf;
          if (f.op === 'lt') return !Number.isNaN(nv) && !Number.isNaN(nf) && nv < nf;
          if (f.op === 'gte') return !Number.isNaN(nv) && !Number.isNaN(nf) && nv >= nf;
          if (f.op === 'lte') return !Number.isNaN(nv) && !Number.isNaN(nf) && nv <= nf;
          return true;
        };
        return st.filterLogic === 'OR' ? st.filters.some(evalCond) : st.filters.every(evalCond);
      });
    }

    // Multi-column smart sort
    const stageRank = { introduction: 1, growth: 2, maturity: 3, decline: 4 };
    if (st.sorts.length) {
      indexed.sort((a, b) => {
        for (const s of st.sorts) {
          const av = a.row[s.col], bv = b.row[s.col];
          const aMiss = PPAnalytics.isMissing(av), bMiss = PPAnalytics.isMissing(bv);
          if (aMiss && bMiss) continue;
          if (aMiss) return 1;
          if (bMiss) return -1;
          let cmp = 0;
          if (s.dir === 'stage') {
            cmp = (stageRank[String(av).toLowerCase()] || 99) - (stageRank[String(bv).toLowerCase()] || 99);
          } else if (types[s.col] === 'numeric') {
            cmp = PPAnalytics.toNum(av) - PPAnalytics.toNum(bv);
          } else if (types[s.col] === 'date') {
            cmp = Date.parse(av) - Date.parse(bv);
          } else {
            cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
          }
          if (cmp !== 0) return s.dir === 'desc' ? -cmp : cmp;
        }
        return a.idx - b.idx;
      });
    }
    return indexed;
  }

  function highlightCell(val, query) {
    const raw = PPAnalytics.isMissing(val) ? 'MISSING' : String(val);
    const esc = PPAnalytics.escHtml(raw);
    if (!query || !query.trim()) return esc;
    const q = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return esc.replace(new RegExp(`(${q})`, 'gi'), '<mark class="search-hl">$1</mark>');
  }

  const processed = applyFilterAndSort();
  const visibleCols = activeDs.columns.filter(c => !st.hiddenCols.has(c));
  const totalPages = Math.max(1, Math.ceil(processed.length / st.pageSize));
  if (st.page > totalPages) st.page = totalPages;
  const pageSlice = processed.slice((st.page - 1) * st.pageSize, st.page * st.pageSize);
  const activeSortCols = new Set(st.sorts.map(s => s.col));

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="font-display text-2xl font-bold text-white">Smart Sorting &amp; Filtering</h1>
          <span class="${activeDs.isDemo ? 'badge-demo' : 'badge-uploaded'}">${activeDs.isDemo ? 'DEMO DATA' : 'UPLOADED'}</span>
        </div>
        <p class="text-sm text-slate-400 mt-0.5">Showing <strong class="text-cyan-300">${processed.length}</strong> of ${activeDs.rows.length} records in <strong>${PPAnalytics.escHtml(activeDs.name)}</strong>.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button id="dm-col-toggle" class="btn-outline-neon text-xs">🧩 Columns (${visibleCols.length}/${activeDs.columns.length})</button>
        <button id="dm-export-sorted" class="btn-outline-neon text-xs">⬇️ Export Sorted CSV</button>
        <button id="dm-export-filtered" class="btn-outline-neon text-xs">⬇️ Export Filtered CSV</button>
        <button id="dm-apply-working" class="btn-primary-neon text-xs">✓ Apply View to Analytics</button>
        <button id="dm-save-new" class="btn-outline-neon text-xs">+ Save View as Dataset</button>
      </div>
    </div>

    <!-- Search, Multi-Column Sort & Filter Bar -->
    <div class="glass-card p-4 space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div class="md:col-span-5">
          <label class="block text-[11px] text-slate-400 mb-1">Global Instant Search (Highlighted)</label>
          <div class="flex gap-1.5">
            <input id="dm-global-q" class="pp-input w-full" placeholder="Search across all columns..." value="${PPAnalytics.escHtml(st.globalQuery)}" />
            <button id="dm-clear-search" class="btn-outline-neon text-xs px-2.5">✕</button>
          </div>
        </div>
        <div class="md:col-span-4">
          <label class="block text-[11px] text-slate-400 mb-1">Column-Specific Search</label>
          <div class="flex gap-1.5">
            <select id="dm-col-q-select" class="pp-select w-36">
              ${activeDs.columns.map(c => `<option value="${PPAnalytics.escHtml(c)}" ${st.colQueryCol === c ? 'selected' : ''}>${PPAnalytics.escHtml(c)}</option>`).join('')}
            </select>
            <input id="dm-col-q-val" class="pp-input w-full" placeholder="Match in column..." value="${PPAnalytics.escHtml(st.colQueryVal)}" />
          </div>
        </div>
        <div class="md:col-span-3">
          <label class="block text-[11px] text-slate-400 mb-1">Add Smart Sort Column</label>
          <div class="flex gap-1.5">
            <select id="dm-sort-col" class="pp-select w-full">
              ${activeDs.columns.map(c => `<option value="${PPAnalytics.escHtml(c)}">${PPAnalytics.escHtml(c)} (${types[c]})</option>`).join('')}
            </select>
            <select id="dm-sort-dir" class="pp-select w-24">
              <option value="asc">Asc ↑</option>
              <option value="desc">Desc ↓</option>
              <option value="stage">Stage</option>
            </select>
            <button id="dm-add-sort" class="btn-primary-neon text-xs px-2.5">+</button>
          </div>
        </div>
      </div>

      <!-- Active Sort Chips -->
      ${st.sorts.length ? `
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <span class="text-xs text-slate-400">Active Sorts:</span>
          ${st.sorts.map((s, i) => `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-xs text-cyan-200">
              ${i + 1}. ${PPAnalytics.escHtml(s.col)} (${s.dir.toUpperCase()})
              <button data-rm-sort="${i}" class="text-rose-300 hover:text-white font-bold">×</button>
            </span>
          `).join('')}
          <button id="dm-reset-sort" class="text-xs text-rose-300 hover:underline ml-1">Reset Sorting</button>
        </div>
      ` : ''}

      <!-- Advanced AND/OR Filter Builder -->
      <div class="pt-2 border-t border-slate-800/80 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-white">Advanced Filters</span>
            <select id="dm-filter-logic" class="pp-select text-xs py-1">
              <option value="AND" ${st.filterLogic === 'AND' ? 'selected' : ''}>Match ALL (AND)</option>
              <option value="OR" ${st.filterLogic === 'OR' ? 'selected' : ''}>Match ANY (OR)</option>
            </select>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <select id="dm-f-col" class="pp-select text-xs py-1">
              ${activeDs.columns.map(c => `<option value="${PPAnalytics.escHtml(c)}">${PPAnalytics.escHtml(c)}</option>`).join('')}
            </select>
            <select id="dm-f-op" class="pp-select text-xs py-1">
              <option value="contains">Contains</option>
              <option value="equals">Equals</option>
              <option value="gt">&gt; Greater</option>
              <option value="lt">&lt; Less</option>
              <option value="gte">&gt;= At least</option>
              <option value="lte">&lt;= At most</option>
              <option value="is_missing">Is Missing</option>
              <option value="not_missing">Not Missing</option>
              <option value="is_duplicate">Is Duplicate Row</option>
              <option value="is_anomaly">Is Flagged Anomaly</option>
            </select>
            <input id="dm-f-val" class="pp-input text-xs py-1 w-32" placeholder="Value..." />
            <button id="dm-add-filter" class="btn-outline-neon text-xs py-1">+ Add Condition</button>
          </div>
        </div>
        ${st.filters.length ? `
          <div class="flex flex-wrap items-center gap-1.5">
            ${st.filters.map((f, i) => `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-xs text-violet-200">
                ${PPAnalytics.escHtml(f.col)} <strong>${PPAnalytics.escHtml(f.op)}</strong> ${PPAnalytics.escHtml(f.val)}
                <button data-rm-filter="${i}" class="text-rose-300 hover:text-white font-bold">×</button>
              </span>
            `).join('')}
            <button id="dm-clear-filters" class="text-xs text-rose-300 hover:underline ml-1">Clear Filters</button>
          </div>
        ` : ''}
      </div>
    </div>

    <!-- Column Manager (Visibility, Reordering, Renaming) -->
    ${st.showColPanel ? `
      <div class="glass-card p-4 space-y-3 border-cyan-400/40">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-sm font-bold text-white">Column Manager — Visibility, Reordering &amp; Renaming</h3>
          <button id="dm-close-colpanel" class="text-xs text-slate-400 hover:text-white">Close ✕</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          ${activeDs.columns.map((c, idx) => `
            <div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
              <label class="flex items-center gap-2 min-w-0 cursor-pointer">
                <input type="checkbox" data-vis-col="${PPAnalytics.escHtml(c)}" ${!st.hiddenCols.has(c) ? 'checked' : ''} />
                <span class="truncate text-slate-200">${PPAnalytics.escHtml(c)}</span>
                <span class="text-[10px] font-mono-code text-cyan-400">${types[c]}</span>
              </label>
              <div class="flex items-center gap-1 shrink-0">
                <button data-mv-left="${idx}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700" title="Move Left" ${idx === 0 ? 'disabled' : ''}>←</button>
                <button data-mv-right="${idx}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700" title="Move Right" ${idx === activeDs.columns.length - 1 ? 'disabled' : ''}>→</button>
                <button data-ren-col="${PPAnalytics.escHtml(c)}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-cyan-700 text-cyan-300" title="Rename Column">✎</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Interactive Data Table -->
    <div class="glass-card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-900/95 text-slate-300 border-b border-slate-800">
            <tr>
              <th class="px-3 py-2.5 font-mono-code text-slate-500">#</th>
              ${visibleCols.map(c => {
                const sortObj = st.sorts.find(s => s.col === c);
                const arrow = sortObj ? (sortObj.dir === 'asc' ? ' ↑' : sortObj.dir === 'desc' ? ' ↓' : ' ◈') : '';
                return `
                  <th data-th-sort="${PPAnalytics.escHtml(c)}" class="px-3 py-2.5 whitespace-nowrap cursor-pointer select-none hover:bg-cyan-500/10 ${activeSortCols.has(c) ? 'sorted-col' : ''}">
                    <div class="flex items-center gap-1.5">
                      <span class="font-semibold">${PPAnalytics.escHtml(c)}${arrow}</span>
                      <span class="text-[9px] font-mono-code px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 uppercase">${types[c].slice(0, 3)}</span>
                    </div>
                  </th>
                `;
              }).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/60">
            ${pageSlice.length ? pageSlice.map(({ row, idx }) => {
              const isDup = dupSet.has(idx);
              const isAnom = anomalySet.has(idx);
              return `
                <tr class="hover:bg-cyan-500/5 transition-colors ${isAnom ? 'bg-rose-500/5' : isDup ? 'bg-amber-500/5' : ''}">
                  <td class="px-3 py-2 font-mono-code text-slate-500 whitespace-nowrap">
                    ${idx + 1}
                    ${isAnom ? '<span title="Flagged Anomaly" class="ml-1 text-rose-400">●</span>' : ''}
                    ${isDup ? '<span title="Duplicate Row" class="ml-1 text-amber-400">◆</span>' : ''}
                  </td>
                  ${visibleCols.map(c => {
                    const q = st.globalQuery || (st.colQueryCol === c ? st.colQueryVal : '');
                    const miss = PPAnalytics.isMissing(row[c]);
                    return `<td class="px-3 py-2 whitespace-nowrap ${miss ? 'text-amber-400 italic' : 'text-slate-200'}">${highlightCell(row[c], q)}</td>`;
                  }).join('')}
                </tr>
              `;
            }).join('') : `
              <tr><td colspan="${visibleCols.length + 1}" class="px-6 py-10 text-center text-slate-400">No records match the current search or filter criteria.</td></tr>
            `}
          </tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-950/60 border-t border-slate-800 text-xs">
        <div class="flex items-center gap-2 text-slate-400">
          <span>Rows per page:</span>
          <select id="dm-pagesize" class="pp-select text-xs py-1">
            ${[10, 25, 50, 100].map(n => `<option value="${n}" ${st.pageSize === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
          <span>• Legend: <span class="text-rose-400">● Anomaly</span> <span class="text-amber-400 ml-1">◆ Duplicate</span></span>
        </div>
        <div class="flex items-center gap-2">
          <button id="dm-prev-page" class="btn-outline-neon text-xs py-1 px-2.5" ${st.page <= 1 ? 'disabled' : ''}>← Prev</button>
          <span class="font-mono-code text-slate-300">Page ${st.page} / ${totalPages}</span>
          <button id="dm-next-page" class="btn-outline-neon text-xs py-1 px-2.5" ${st.page >= totalPages ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    </div>
  `;

  // Wire controls
  const rerender = () => window.PPPages.dataManager(container, PPStore.getActive());

  document.getElementById('dm-global-q').oninput = (e) => { st.globalQuery = e.target.value; st.page = 1; rerender(); document.getElementById('dm-global-q')?.focus(); };
  document.getElementById('dm-clear-search').onclick = () => { st.globalQuery = ''; st.colQueryVal = ''; st.page = 1; rerender(); };
  document.getElementById('dm-col-q-select').onchange = (e) => { st.colQueryCol = e.target.value; rerender(); };
  document.getElementById('dm-col-q-val').oninput = (e) => { st.colQueryVal = e.target.value; st.page = 1; rerender(); document.getElementById('dm-col-q-val')?.focus(); };

  document.getElementById('dm-add-sort').onclick = () => {
    const col = document.getElementById('dm-sort-col').value;
    const dir = document.getElementById('dm-sort-dir').value;
    st.sorts = st.sorts.filter(s => s.col !== col);
    st.sorts.push({ col, dir });
    rerender();
  };
  container.querySelectorAll('[data-th-sort]').forEach(th => {
    th.onclick = () => {
      const col = th.getAttribute('data-th-sort');
      const existing = st.sorts.find(s => s.col === col);
      if (!existing) st.sorts.push({ col, dir: 'asc' });
      else if (existing.dir === 'asc') existing.dir = 'desc';
      else st.sorts = st.sorts.filter(s => s.col !== col);
      rerender();
    };
  });
  container.querySelectorAll('[data-rm-sort]').forEach(btn => {
    btn.onclick = () => { st.sorts.splice(Number(btn.getAttribute('data-rm-sort')), 1); rerender(); };
  });
  const resetSortBtn = document.getElementById('dm-reset-sort');
  if (resetSortBtn) resetSortBtn.onclick = () => { st.sorts = []; rerender(); };

  document.getElementById('dm-filter-logic').onchange = (e) => { st.filterLogic = e.target.value; rerender(); };
  document.getElementById('dm-add-filter').onclick = () => {
    const col = document.getElementById('dm-f-col').value;
    const op = document.getElementById('dm-f-op').value;
    const val = document.getElementById('dm-f-val').value;
    st.filters.push({ col, op, val });
    st.page = 1;
    rerender();
  };
  container.querySelectorAll('[data-rm-filter]').forEach(btn => {
    btn.onclick = () => { st.filters.splice(Number(btn.getAttribute('data-rm-filter')), 1); rerender(); };
  });
  const clearFiltersBtn = document.getElementById('dm-clear-filters');
  if (clearFiltersBtn) clearFiltersBtn.onclick = () => { st.filters = []; rerender(); };

  // Column visibility, reordering, renaming
  document.getElementById('dm-col-toggle').onclick = () => { st.showColPanel = !st.showColPanel; rerender(); };
  const closeColBtn = document.getElementById('dm-close-colpanel');
  if (closeColBtn) closeColBtn.onclick = () => { st.showColPanel = false; rerender(); };

  container.querySelectorAll('[data-vis-col]').forEach(cb => {
    cb.onchange = () => {
      const c = cb.getAttribute('data-vis-col');
      if (cb.checked) st.hiddenCols.delete(c);
      else if (visibleCols.length > 1) st.hiddenCols.add(c);
      rerender();
    };
  });
  container.querySelectorAll('[data-mv-left]').forEach(btn => {
    btn.onclick = async () => {
      const idx = Number(btn.getAttribute('data-mv-left'));
      if (idx <= 0) return;
      await PPStore.mutateActive(ds => {
        const tmp = ds.columns[idx - 1];
        ds.columns[idx - 1] = ds.columns[idx];
        ds.columns[idx] = tmp;
      }, 'Reordered columns');
      PPUI.toast('Column moved left');
    };
  });
  container.querySelectorAll('[data-mv-right]').forEach(btn => {
    btn.onclick = async () => {
      const idx = Number(btn.getAttribute('data-mv-right'));
      if (idx >= activeDs.columns.length - 1) return;
      await PPStore.mutateActive(ds => {
        const tmp = ds.columns[idx + 1];
        ds.columns[idx + 1] = ds.columns[idx];
        ds.columns[idx] = tmp;
      }, 'Reordered columns');
      PPUI.toast('Column moved right');
    };
  });
  container.querySelectorAll('[data-ren-col]').forEach(btn => {
    btn.onclick = () => {
      const oldName = btn.getAttribute('data-ren-col');
      PPUI.promptModal('Rename Column', `Rename "${oldName}" to:`, oldName, async (newName) => {
        if (newName === oldName || activeDs.columns.includes(newName)) {
          PPUI.toast('Column name already exists or unchanged.', 'warn');
          return;
        }
        await PPStore.mutateActive(ds => {
          ds.columns = ds.columns.map(c => c === oldName ? newName : c);
          ds.rows.forEach(r => { r[newName] = r[oldName]; delete r[oldName]; });
        }, `Renamed column ${oldName} -> ${newName}`);
        PPUI.toast(`Renamed column to "${newName}"`);
      });
    };
  });

  // Pagination
  document.getElementById('dm-pagesize').onchange = (e) => { st.pageSize = Number(e.target.value); st.page = 1; rerender(); };
  document.getElementById('dm-prev-page').onclick = () => { if (st.page > 1) { st.page--; rerender(); } };
  document.getElementById('dm-next-page').onclick = () => { if (st.page < totalPages) { st.page++; rerender(); } };

  // Exports & View-to-Working controls
  document.getElementById('dm-export-sorted').onclick = () => {
    const csv = PPAnalytics.toCSV(visibleCols, processed.map(p => p.row), PPStore.state.settings.csvDelimiter);
    const fn = activeDs.name.replace(/\.\w+$/, '') + '_sorted.csv';
    PPUI.downloadBlob(csv, fn, 'text/csv');
    PPStore.recordExport('Sorted Records CSV', fn, 'CSV', activeDs.name);
    PPUI.toast(`Exported ${processed.length} sorted rows`);
  };
  document.getElementById('dm-export-filtered').onclick = () => {
    const csv = PPAnalytics.toCSV(visibleCols, processed.map(p => p.row), PPStore.state.settings.csvDelimiter);
    const fn = activeDs.name.replace(/\.\w+$/, '') + '_filtered.csv';
    PPUI.downloadBlob(csv, fn, 'text/csv');
    PPStore.recordExport('Filtered Records CSV', fn, 'CSV', activeDs.name);
    PPUI.toast(`Exported ${processed.length} filtered rows`);
  };
  document.getElementById('dm-apply-working').onclick = () => {
    if (!processed.length) { PPUI.toast('Cannot apply an empty subset.', 'warn'); return; }
    PPUI.confirmModal('Apply View to Working Dataset?', `Replace the active working dataset with these ${processed.length} sorted/filtered rows for Analytics Lab & Reports? (Undoable in Data Hub)`, 'Apply View', async () => {
      await PPStore.mutateActive(ds => {
        ds.rows = processed.map(p => ({ ...p.row }));
      }, `Applied Data Manager view (${processed.length} rows)`);
      st.filters = [];
      st.globalQuery = '';
      st.colQueryVal = '';
      PPUI.toast(`Applied ${processed.length} rows to working dataset`);
    });
  };
  document.getElementById('dm-save-new').onclick = () => {
    if (!processed.length) { PPUI.toast('No rows in current view.', 'warn'); return; }
    PPUI.promptModal('Save View as New Dataset', 'Dataset filename', activeDs.name.replace(/\.\w+$/, '') + '_subset.csv', async (name) => {
      await PPStore.addDataset({
        name: name.endsWith('.csv') ? name : name + '.csv',
        label: name.replace(/\.\w+$/, ''),
        folder: activeDs.folder,
        tags: [...(activeDs.tags || []), 'Subset'],
        isDemo: activeDs.isDemo,
        description: `Subset saved from ${activeDs.name} (${processed.length} rows).`,
        columns: [...visibleCols],
        rows: processed.map(p => {
          const o = {};
          visibleCols.forEach(c => { o[c] = p.row[c]; });
          return o;
        })
      });
      PPUI.toast(`Saved new dataset "${name}"`);
    });
  };
};
