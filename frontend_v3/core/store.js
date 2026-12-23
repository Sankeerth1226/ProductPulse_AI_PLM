// ProductPulse v3.0 — Centralized Dataset Store, IndexedDB Persistence & Global State
window.PPStore = (function () {
  const DB_NAME = 'ProductPulseDB_v3';
  const DB_VERSION = 1;
  const STORE_NAME = 'datasets';
  const SETTINGS_KEY = 'pp_v3_settings';

  let dbPromise = null;
  const listeners = new Set();

  const defaultSettings = {
    theme: 'cyan',
    motionMode: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'reduced' : 'full',
    animations: true,
    reducedMotion: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? true : false,
    autoSaveIDB: true,
    defaultPageSize: 25,
    defaultExportFormat: 'csv',
    csvDelimiter: ',',
    backendUrl: '',
    backendConnected: false,
    backendStatusText: 'Not Configured (Local IndexedDB Mode)'
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return { ...defaultSettings, ...JSON.parse(raw), backendConnected: false };
    } catch (_) {}
    return { ...defaultSettings };
  }

  function saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (_) {}
  }

  const state = {
    datasets: [],
    activeId: null,
    dbStatus: 'Initializing...',
    dbLatencyMs: 0,
    activityLog: [],
    exportHistory: [],
    analyticsCache: {}, // keyed by datasetId
    settings: loadSettings()
  };

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        if (!window.indexedDB) { resolve(null); return; }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function idbGetAll() {
    const t0 = performance.now();
    const db = await openDB();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          state.dbLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
          resolve(req.result || []);
        };
        req.onerror = () => resolve([]);
      } catch (_) { resolve([]); }
    });
  }

  async function idbPut(ds) {
    if (!state.settings.autoSaveIDB) return;
    const t0 = performance.now();
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(ds);
        tx.oncomplete = () => {
          state.dbLatencyMs = Math.round((performance.now() - t0) * 10) / 10;
          resolve(true);
        };
        tx.onerror = () => resolve(false);
      } catch (_) { resolve(false); }
    });
  }

  async function idbDelete(id) {
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) { resolve(false); }
    });
  }

  async function idbClear() {
    const db = await openDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_) { resolve(false); }
    });
  }

  function notify() {
    listeners.forEach(fn => { try { fn(state); } catch (_) {} });
  }

  function logActivity(action, detail) {
    state.activityLog.unshift({
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      action,
      detail
    });
    if (state.activityLog.length > 40) state.activityLog.pop();
  }

  function hydrateDataset(raw) {
    const rows = Array.isArray(raw.rows) ? raw.rows : [];
    const columns = Array.isArray(raw.columns) ? raw.columns : (rows[0] ? Object.keys(rows[0]) : []);
    return {
      id: raw.id || `ds_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: raw.name || 'Untitled_Dataset.csv',
      label: raw.label || raw.name || 'Untitled',
      folder: raw.folder || (raw.isDemo ? 'PLM & Lifecycle' : 'Uploaded'),
      tags: Array.isArray(raw.tags) ? raw.tags : (raw.isDemo ? ['DEMO DATA'] : ['Uploaded']),
      isDemo: Boolean(raw.isDemo),
      description: raw.description || `${rows.length} rows × ${columns.length} columns.`,
      columns: [...columns],
      rows: rows.map(r => ({ ...r })),
      originalColumns: raw.originalColumns ? [...raw.originalColumns] : [...columns],
      originalRows: raw.originalRows ? raw.originalRows.map(r => ({ ...r })) : rows.map(r => ({ ...r })),
      undoStack: Array.isArray(raw.undoStack) ? raw.undoStack : [],
      redoStack: Array.isArray(raw.redoStack) ? raw.redoStack : [],
      history: Array.isArray(raw.history) ? raw.history : [{ time: new Date().toLocaleTimeString(), event: 'Initialized dataset' }],
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || new Date().toISOString()
    };
  }

  async function init() {
    applySettingsToDOM();
    const saved = await idbGetAll();
    if (saved && saved.length > 0) {
      state.datasets = saved.map(hydrateDataset);
      state.dbStatus = 'Local IndexedDB Connected';
    } else {
      const demos = window.PPSampleDatasets.getAll().map(hydrateDataset);
      state.datasets = demos;
      for (const d of demos) await idbPut(d);
      state.dbStatus = 'Local IndexedDB Connected';
    }
    state.activeId = state.datasets[0] ? state.datasets[0].id : null;
    logActivity('Session Ready', `Loaded ${state.datasets.length} datasets into Local IndexedDB`);
    notify();
  }

  function applySettingsToDOM() {
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'cyan');
    let mode = state.settings.motionMode || (state.settings.reducedMotion ? 'reduced' : 'full');
    if (state.settings.reducedMotion || !state.settings.animations) mode = 'reduced';
    document.body.setAttribute('data-motion', mode);
    document.body.classList.toggle('reduced-motion', mode === 'reduced');
  }

  function getActive() {
    return state.datasets.find(d => d.id === state.activeId) || state.datasets[0] || null;
  }

  function setActive(id) {
    if (state.datasets.some(d => d.id === id)) {
      state.activeId = id;
      const ds = getActive();
      logActivity('Switched Dataset', ds.name);
      notify();
    }
  }

  async function addDataset(raw) {
    const ds = hydrateDataset(raw);
    state.datasets.unshift(ds);
    state.activeId = ds.id;
    await idbPut(ds);
    logActivity('Dataset Added', `${ds.name} (${ds.rows.length} rows)`);
    notify();
    return ds;
  }

  async function mutateActive(mutatorFn, historyLabel) {
    const ds = getActive();
    if (!ds) return;
    ds.undoStack.push({
      columns: [...ds.columns],
      rows: ds.rows.map(r => ({ ...r }))
    });
    if (ds.undoStack.length > 15) ds.undoStack.shift();
    ds.redoStack = [];
    mutatorFn(ds);
    ds.updatedAt = new Date().toISOString();
    ds.history.unshift({ time: new Date().toLocaleTimeString(), event: historyLabel });
    if (ds.history.length > 25) ds.history.pop();
    delete state.analyticsCache[ds.id];
    await idbPut(ds);
    logActivity(historyLabel, ds.name);
    notify();
  }

  async function undoActive() {
    const ds = getActive();
    if (!ds || !ds.undoStack.length) return false;
    ds.redoStack.push({ columns: [...ds.columns], rows: ds.rows.map(r => ({ ...r })) });
    const prev = ds.undoStack.pop();
    ds.columns = prev.columns;
    ds.rows = prev.rows;
    ds.updatedAt = new Date().toISOString();
    ds.history.unshift({ time: new Date().toLocaleTimeString(), event: 'Undo applied' });
    delete state.analyticsCache[ds.id];
    await idbPut(ds);
    logActivity('Undo', ds.name);
    notify();
    return true;
  }

  async function redoActive() {
    const ds = getActive();
    if (!ds || !ds.redoStack.length) return false;
    ds.undoStack.push({ columns: [...ds.columns], rows: ds.rows.map(r => ({ ...r })) });
    const next = ds.redoStack.pop();
    ds.columns = next.columns;
    ds.rows = next.rows;
    ds.updatedAt = new Date().toISOString();
    ds.history.unshift({ time: new Date().toLocaleTimeString(), event: 'Redo applied' });
    delete state.analyticsCache[ds.id];
    await idbPut(ds);
    logActivity('Redo', ds.name);
    notify();
    return true;
  }

  async function resetActive() {
    await mutateActive(ds => {
      ds.columns = [...ds.originalColumns];
      ds.rows = ds.originalRows.map(r => ({ ...r }));
    }, 'Reset to original');
  }

  async function updateMetadata(id, patch) {
    const ds = state.datasets.find(d => d.id === id);
    if (!ds) return;
    if (patch.name) ds.name = patch.name.trim();
    if (patch.folder) ds.folder = patch.folder;
    if (patch.tags) ds.tags = patch.tags;
    ds.updatedAt = new Date().toISOString();
    ds.history.unshift({ time: new Date().toLocaleTimeString(), event: 'Updated metadata' });
    await idbPut(ds);
    logActivity('Updated Metadata', ds.name);
    notify();
  }

  async function duplicateDataset(id) {
    const src = state.datasets.find(d => d.id === id);
    if (!src) return null;
    const copy = hydrateDataset({
      ...src,
      id: `ds_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: src.name.replace(/(\.\w+)?$/, '_copy$1'),
      history: [{ time: new Date().toLocaleTimeString(), event: `Duplicated from ${src.name}` }]
    });
    state.datasets.unshift(copy);
    state.activeId = copy.id;
    await idbPut(copy);
    logActivity('Duplicated Dataset', copy.name);
    notify();
    return copy;
  }

  async function deleteDataset(id) {
    if (state.datasets.length <= 1) return false;
    const ds = state.datasets.find(d => d.id === id);
    state.datasets = state.datasets.filter(d => d.id !== id);
    if (state.activeId === id) state.activeId = state.datasets[0] ? state.datasets[0].id : null;
    delete state.analyticsCache[id];
    await idbDelete(id);
    if (ds) logActivity('Deleted Dataset', ds.name);
    notify();
    return true;
  }

  async function clearAndReseed() {
    await idbClear();
    const demos = window.PPSampleDatasets.getAll().map(hydrateDataset);
    state.datasets = demos;
    state.activeId = demos[0].id;
    state.analyticsCache = {};
    state.exportHistory = [];
    for (const d of demos) await idbPut(d);
    logActivity('Reset Local Storage', 'Cleared IndexedDB and restored 8 DEMO DATA datasets');
    notify();
  }

  function setCache(id, key, val) {
    if (!state.analyticsCache[id]) state.analyticsCache[id] = {};
    state.analyticsCache[id][key] = val;
  }

  function getCache(id) {
    return state.analyticsCache[id] || {};
  }

  function recordExport(reportType, filename, format, datasetName) {
    state.exportHistory.unshift({
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      reportType,
      filename,
      format,
      datasetName
    });
    logActivity('Exported Report', `${reportType} (${filename})`);
    notify();
  }

  function updateSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    saveSettings(state.settings);
    applySettingsToDOM();
    notify();
  }

  function getStorageBytes() {
    try {
      return new Blob([JSON.stringify(state.datasets)]).size;
    } catch (_) { return 0; }
  }

  return {
    state,
    init,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getActive,
    setActive,
    addDataset,
    mutateActive,
    undoActive,
    redoActive,
    resetActive,
    updateMetadata,
    duplicateDataset,
    deleteDataset,
    clearAndReseed,
    setCache,
    getCache,
    recordExport,
    updateSettings,
    getStorageBytes,
    logActivity
  };
})();
