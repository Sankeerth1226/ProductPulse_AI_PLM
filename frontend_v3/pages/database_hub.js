// PAGE 3 — DATABASE HUB (Route: /database)
window.PPPages = window.PPPages || {};
window.PPPages.databaseHub = function (container, activeDs) {
  let selectedFolder = window.__ppDbFolder || 'All';
  let selectedTag = window.__ppDbTag || 'All';

  const datasets = PPStore.state.datasets;
  const folders = ['All', ...Array.from(new Set(datasets.map(d => d.folder || 'Uncategorized')))];
  const tags = ['All', ...Array.from(new Set(datasets.flatMap(d => d.tags || [])))];
  const filtered = datasets.filter(d => {
    const okFolder = selectedFolder === 'All' || d.folder === selectedFolder;
    const okTag = selectedTag === 'All' || (d.tags || []).includes(selectedTag);
    return okFolder && okTag;
  });

  const kbUsed = (PPStore.getStorageBytes() / 1024).toFixed(1);
  const pgConnected = PPStore.state.settings.backendConnected;

  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="font-display text-2xl font-bold text-white">Database Hub — Storage &amp; Organization</h1>
        <p class="text-sm text-slate-400 mt-0.5">Persistent Local IndexedDB workspace with folder organization, tagging, duplication, and honest backend status.</p>
      </div>
      <div class="flex gap-2">
        <button class="btn-outline-neon" onclick="PPRouter.navigate('/settings')">⚙️ Configure Backend</button>
        <button class="btn-primary-neon" onclick="PPRouter.navigate('/data-hub')">+ Import Dataset</button>
      </div>
    </div>

    <!-- Honest Database Connection Status Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="glass-card p-4 border-emerald-400/35">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">Local IndexedDB</span>
          <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">● Connected</span>
        </div>
        <div class="font-display text-xl font-bold text-white mt-2">${kbUsed} KB Used</div>
        <div class="text-xs text-slate-400 mt-1">${datasets.length} datasets persisted • Last query ${PPStore.state.dbLatencyMs} ms</div>
      </div>

      <div class="glass-card p-4 ${pgConnected ? 'border-emerald-400/35' : 'border-amber-400/30'}">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold uppercase tracking-wider text-slate-400">PostgreSQL / FastAPI</span>
          <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${pgConnected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300 border border-amber-400/35'}">
            ${pgConnected ? '● Connected' : '○ Not Connected'}
          </span>
        </div>
        <div class="font-display text-base font-bold text-white mt-2">${PPAnalytics.escHtml(PPStore.state.settings.backendStatusText)}</div>
        <div class="text-xs text-slate-400 mt-1">All saves run transparently against browser IndexedDB until a live API responds.</div>
      </div>

      <div class="glass-card p-4">
        <div class="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Dataset History</div>
        <div class="font-display text-xl font-bold text-cyan-300 mt-2">${activeDs ? activeDs.history.length : 0} Events</div>
        <div class="text-xs text-slate-400 mt-1 truncate">Latest: ${activeDs && activeDs.history[0] ? PPAnalytics.escHtml(activeDs.history[0].event) : 'None'}</div>
      </div>
    </div>

    <!-- Folders + Dataset Cards -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div class="lg:col-span-3 glass-card p-4 space-y-4">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Folders</div>
          <div class="space-y-1">
            ${folders.map(f => `
              <button data-folder="${PPAnalytics.escHtml(f)}" class="w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between ${selectedFolder === f ? 'bg-cyan-500/20 text-white border border-cyan-400/40' : 'text-slate-300 hover:bg-slate-800/70'}">
                <span>📁 ${PPAnalytics.escHtml(f)}</span>
                <span class="font-mono-code text-[11px] text-slate-400">${f === 'All' ? datasets.length : datasets.filter(d => d.folder === f).length}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Tags</div>
          <div class="flex flex-wrap gap-1.5">
            ${tags.map(t => `
              <button data-tag="${PPAnalytics.escHtml(t)}" class="px-2.5 py-1 rounded-full text-[11px] border ${selectedTag === t ? 'bg-violet-500/25 border-violet-400/60 text-white' : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:border-cyan-400/40'}">
                #${PPAnalytics.escHtml(t)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="lg:col-span-9 space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${filtered.map(d => {
            const isAct = activeDs && d.id === activeDs.id;
            return `
              <div class="glass-card p-4 flex flex-col justify-between gap-3 ${isAct ? 'border-cyan-400/60' : ''}">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-display font-bold text-white text-sm truncate">${PPAnalytics.escHtml(d.name)}</div>
                      <div class="text-[11px] text-slate-400 mt-0.5">📁 ${PPAnalytics.escHtml(d.folder)} • ${d.rows.length} rows × ${d.columns.length} cols</div>
                    </div>
                    <span class="${d.isDemo ? 'badge-demo' : 'badge-uploaded'} shrink-0">${d.isDemo ? 'DEMO DATA' : 'UPLOADED'}</span>
                  </div>
                  <div class="flex flex-wrap gap-1 mt-2">
                    ${(d.tags || []).map(t => `<span class="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] text-cyan-300">#${PPAnalytics.escHtml(t)}</span>`).join('')}
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/80">
                  <button data-act-ds="${d.id}" class="btn-primary-neon text-xs py-1 px-2.5">${isAct ? '✓ Active' : 'Retrieve'}</button>
                  <button data-ren-ds="${d.id}" class="btn-outline-neon text-xs py-1 px-2.5">Rename</button>
                  <button data-dup-ds="${d.id}" class="btn-outline-neon text-xs py-1 px-2.5">Duplicate</button>
                  <button data-tag-ds="${d.id}" class="btn-outline-neon text-xs py-1 px-2.5">+ Tag</button>
                  <button data-del-ds="${d.id}" class="btn-danger-neon text-xs py-1 px-2.5 ml-auto">Delete</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Active Dataset Transformation History -->
        ${activeDs ? `
          <div class="glass-card p-4">
            <h3 class="font-display text-sm font-bold text-white mb-2">Transformation History — ${PPAnalytics.escHtml(activeDs.name)}</h3>
            <div class="space-y-1.5 max-h-40 overflow-y-auto">
              ${activeDs.history.map(h => `
                <div class="flex justify-between text-xs px-3 py-1.5 rounded-lg bg-slate-900/60">
                  <span class="text-slate-200">${PPAnalytics.escHtml(h.event)}</span>
                  <span class="font-mono-code text-slate-500">${PPAnalytics.escHtml(h.time)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-folder]').forEach(btn => {
    btn.onclick = () => { window.__ppDbFolder = btn.getAttribute('data-folder'); PPRouter.renderCurrent(); };
  });
  container.querySelectorAll('[data-tag]').forEach(btn => {
    btn.onclick = () => { window.__ppDbTag = btn.getAttribute('data-tag'); PPRouter.renderCurrent(); };
  });
  container.querySelectorAll('[data-act-ds]').forEach(btn => {
    btn.onclick = () => { PPStore.setActive(btn.getAttribute('data-act-ds')); PPUI.toast('Dataset activated across all pages'); };
  });
  container.querySelectorAll('[data-ren-ds]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-ren-ds');
      const ds = PPStore.state.datasets.find(x => x.id === id);
      PPUI.promptModal('Rename Dataset', 'New filename', ds ? ds.name : '', async (val) => {
        await PPStore.updateMetadata(id, { name: val });
        PPUI.toast(`Renamed to ${val}`);
      });
    };
  });
  container.querySelectorAll('[data-dup-ds]').forEach(btn => {
    btn.onclick = async () => {
      const copy = await PPStore.duplicateDataset(btn.getAttribute('data-dup-ds'));
      if (copy) PPUI.toast(`Duplicated as ${copy.name}`);
    };
  });
  container.querySelectorAll('[data-tag-ds]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-tag-ds');
      const ds = PPStore.state.datasets.find(x => x.id === id);
      PPUI.promptModal('Add Dataset Tag', 'Tag name (e.g., Q4, Verified, Production)', '', async (tag) => {
        const nextTags = Array.from(new Set([...(ds.tags || []), tag]));
        await PPStore.updateMetadata(id, { tags: nextTags });
        PPUI.toast(`Added tag #${tag}`);
      });
    };
  });
  container.querySelectorAll('[data-del-ds]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-del-ds');
      const ds = PPStore.state.datasets.find(x => x.id === id);
      if (PPStore.state.datasets.length <= 1) { PPUI.toast('At least one dataset must remain.', 'warn'); return; }
      PPUI.confirmModal('Delete Dataset?', `Permanently delete "${ds ? ds.name : ''}" from Local IndexedDB?`, 'Delete', async () => {
        await PPStore.deleteDataset(id);
        PPUI.toast('Dataset deleted');
      });
    };
  });
};
