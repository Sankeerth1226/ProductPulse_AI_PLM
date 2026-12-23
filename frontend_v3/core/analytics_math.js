// ProductPulse v3.0 — Statistical, Parsing, Quality, Regression & Insights Engine
window.PPAnalytics = (function () {
  function escHtml(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isMissing(v) {
    if (v === null || v === undefined) return true;
    const s = String(v).trim().toLowerCase();
    return s === '' || s === 'null' || s === 'nan' || s === 'n/a' || s === 'na' || s === 'undefined';
  }

  function toNum(v) {
    if (isMissing(v)) return NaN;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const cleaned = String(v).trim().replace(/[$,%\s,]/g, '');
    if (cleaned === '') return NaN;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function isDateStr(v) {
    if (isMissing(v)) return false;
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) {
      const t = Date.parse(s);
      return Number.isFinite(t);
    }
    return false;
  }

  // RFC-4180 compliant CSV / TSV parser
  function parseDelimited(text, delimiter) {
    const delim = delimiter || ',';
    const rows = [];
    let cur = '';
    let row = [];
    let inQuotes = false;
    const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inQuotes) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delim) {
          row.push(cur.trim());
          cur = '';
        } else if (ch === '\n') {
          row.push(cur.trim());
          if (row.some(c => c !== '')) rows.push(row);
          row = [];
          cur = '';
        } else {
          cur += ch;
        }
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur.trim());
      if (row.some(c => c !== '')) rows.push(row);
    }
    if (rows.length < 2) throw new Error('File must contain a header row and at least one data row.');
    const rawHeaders = rows[0].map((h, idx) => h || `Column_${idx + 1}`);
    const seen = {};
    const columns = rawHeaders.map(h => {
      const clean = h.replace(/[\r\n]+/g, ' ').trim();
      if (!seen[clean]) { seen[clean] = 1; return clean; }
      seen[clean]++;
      return `${clean}_${seen[clean]}`;
    });
    const out = [];
    for (let r = 1; r < rows.length; r++) {
      const obj = {};
      for (let c = 0; c < columns.length; c++) {
        const val = rows[r][c] !== undefined ? rows[r][c] : '';
        const num = toNum(val);
        obj[columns[c]] = (!isMissing(val) && !Number.isNaN(num) && !isDateStr(val) && !/^[A-Za-z]/.test(val)) ? num : val;
      }
      out.push(obj);
    }
    return { columns, rows: out };
  }

  function parseJSONText(text) {
    const parsed = JSON.parse(text);
    let arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.data) ? parsed.data : (Array.isArray(parsed.rows) ? parsed.rows : null));
    if (!arr || !arr.length || typeof arr[0] !== 'object') {
      throw new Error('JSON must be an array of objects (or an object containing a "data"/"rows" array).');
    }
    const colSet = new Set();
    arr.forEach(item => { if (item && typeof item === 'object') Object.keys(item).forEach(k => colSet.add(k)); });
    const columns = Array.from(colSet);
    const rows = arr.map(item => {
      const obj = {};
      columns.forEach(c => { obj[c] = item[c] !== undefined && item[c] !== null ? item[c] : ''; });
      return obj;
    });
    return { columns, rows };
  }

  function toCSV(columns, rows, delimiter) {
    const delim = delimiter || ',';
    const esc = v => {
      const s = v === null || v === undefined ? '' : String(v);
      if (s.includes('"') || s.includes(delim) || s.includes('\n') || s.includes('\r')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const lines = [columns.map(esc).join(delim)];
    for (const r of rows) {
      lines.push(columns.map(c => esc(r[c])).join(delim));
    }
    return lines.join('\n');
  }

  function detectColumnTypes(columns, rows) {
    const types = {};
    const stats = {};
    for (const col of columns) {
      let nonMissing = 0, numCount = 0, dateCount = 0;
      const uniq = new Set();
      let minVal = Infinity, maxVal = -Infinity, sum = 0;
      for (const r of rows) {
        const v = r[col];
        if (isMissing(v)) continue;
        nonMissing++;
        uniq.add(String(v));
        if (isDateStr(v)) { dateCount++; }
        else {
          const n = toNum(v);
          if (!Number.isNaN(n)) {
            numCount++;
            sum += n;
            if (n < minVal) minVal = n;
            if (n > maxVal) maxVal = n;
          }
        }
      }
      let dtype = 'text';
      if (nonMissing > 0 && numCount / nonMissing >= 0.75) dtype = 'numeric';
      else if (nonMissing > 0 && dateCount / nonMissing >= 0.75) dtype = 'date';
      types[col] = dtype;
      const mixed = dtype === 'numeric' ? (nonMissing - numCount) : (dtype === 'date' ? (nonMissing - dateCount) : 0);
      stats[col] = {
        type: dtype,
        nonMissing,
        missing: rows.length - nonMissing,
        missingPct: rows.length ? ((rows.length - nonMissing) / rows.length) * 100 : 0,
        uniqueCount: uniq.size,
        mixedTypeCount: mixed,
        min: numCount > 0 ? minVal : null,
        max: numCount > 0 ? maxVal : null,
        mean: numCount > 0 ? sum / numCount : null
      };
    }
    return { types, stats };
  }

  function findDuplicateIndices(columns, rows) {
    const seen = new Map();
    const dupSet = new Set();
    for (let i = 0; i < rows.length; i++) {
      const key = columns.map(c => String(rows[i][c] ?? '')).join('\u0001');
      if (seen.has(key)) dupSet.add(i);
      else seen.set(key, i);
    }
    return dupSet;
  }

  function computeDataQuality(columns, rows) {
    const totalRows = rows.length;
    const totalCols = columns.length;
    const totalCells = totalRows * totalCols;
    if (!totalRows || !totalCols) {
      return {
        overall: 0, completeness: 0, uniqueness: 0, validity: 0, consistency: 0,
        missingCells: 0, duplicateRows: 0, mixedCells: 0, types: {}, colStats: {}, recommendations: ['Dataset is empty. Upload or load sample data.']
      };
    }
    const { types, stats } = detectColumnTypes(columns, rows);
    let missingCells = 0, mixedCells = 0, validCells = 0;
    for (const col of columns) {
      missingCells += stats[col].missing;
      mixedCells += stats[col].mixedTypeCount;
      validCells += (stats[col].nonMissing - stats[col].mixedTypeCount);
    }
    const dupSet = findDuplicateIndices(columns, rows);
    const duplicateRows = dupSet.size;

    const completeness = totalCells ? ((totalCells - missingCells) / totalCells) * 100 : 100;
    const uniqueness = totalRows ? ((totalRows - duplicateRows) / totalRows) * 100 : 100;
    const nonMissingTotal = totalCells - missingCells;
    const validity = nonMissingTotal ? (validCells / nonMissingTotal) * 100 : 100;
    const consistentCols = columns.filter(c => stats[c].mixedTypeCount === 0).length;
    const consistency = totalCols ? (consistentCols / totalCols) * 100 : 100;

    // Weighted composite quality index (40% Completeness, 25% Uniqueness, 20% Validity, 15% Consistency)
    const overall = completeness * 0.40 + uniqueness * 0.25 + validity * 0.20 + consistency * 0.15;

    const recommendations = [];
    if (missingCells > 0) {
      const topMissing = columns.filter(c => stats[c].missing > 0).map(c => `${c} (${stats[c].missing})`).slice(0, 4).join(', ');
      recommendations.push(`Impute or drop ${missingCells} missing cell(s) across: ${topMissing}.`);
    }
    if (duplicateRows > 0) {
      recommendations.push(`Remove ${duplicateRows} exact duplicate row(s) to avoid biasing regression weights and averages.`);
    }
    if (mixedCells > 0) {
      recommendations.push(`Standardize ${mixedCells} mixed-type cell(s) that break expected column schemas.`);
    }
    if (!recommendations.length) {
      recommendations.push('Dataset passes all completeness, uniqueness, validity, and type-consistency checks.');
    }

    return {
      overall: Math.round(overall * 10) / 10,
      completeness: Math.round(completeness * 10) / 10,
      uniqueness: Math.round(uniqueness * 10) / 10,
      validity: Math.round(validity * 10) / 10,
      consistency: Math.round(consistency * 10) / 10,
      missingCells,
      duplicateRows,
      duplicateIndices: dupSet,
      mixedCells,
      types,
      colStats: stats,
      recommendations
    };
  }

  function detectAnomalies(rows, col, method, threshold) {
    const pairs = [];
    rows.forEach((r, idx) => {
      const v = toNum(r[col]);
      if (!Number.isNaN(v)) pairs.push({ idx, val: v });
    });
    if (pairs.length < 4) return { indices: new Set(), items: [], lower: null, upper: null, mean: 0, std: 0, q1: 0, q3: 0 };

    const vals = pairs.map(p => p.val);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
    const std = Math.sqrt(variance);

    const sorted = [...vals].sort((a, b) => a - b);
    const q = p => {
      const pos = (sorted.length - 1) * p;
      const base = Math.floor(pos);
      const rest = pos - base;
      return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
    };
    const q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;

    let lower, upper;
    const items = [];
    const indices = new Set();

    if (method === 'zscore') {
      const zLim = threshold || 2.5;
      lower = mean - zLim * std;
      upper = mean + zLim * std;
      for (const p of pairs) {
        const z = std > 0 ? (p.val - mean) / std : 0;
        if (Math.abs(z) > zLim) {
          indices.add(p.idx);
          items.push({ rowIndex: p.idx, value: p.val, score: Math.round(z * 100) / 100, reason: `|z| = ${Math.abs(z).toFixed(2)} > ${zLim}` });
        }
      }
    } else {
      const mult = threshold || 1.5;
      lower = q1 - mult * iqr;
      upper = q3 + mult * iqr;
      for (const p of pairs) {
        if (p.val < lower || p.val > upper) {
          indices.add(p.idx);
          items.push({
            rowIndex: p.idx,
            value: p.val,
            score: iqr > 0 ? Math.round(((p.val - q3) / iqr) * 100) / 100 : 0,
            reason: p.val > upper ? `Above upper fence (${upper.toFixed(2)})` : `Below lower fence (${lower.toFixed(2)})`
          });
        }
      }
    }
    return { indices, items, lower, upper, mean, std, q1, q3, iqr };
  }

  function normalizeDataset(rows, cols, method) {
    const cloned = rows.map(r => ({ ...r }));
    const summary = [];
    for (const col of cols) {
      const vals = cloned.map(r => toNum(r[col])).filter(v => !Number.isNaN(v));
      if (!vals.length) continue;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
      for (const r of cloned) {
        const v = toNum(r[col]);
        if (Number.isNaN(v)) continue;
        if (method === 'zscore') {
          r[col] = std > 0 ? Math.round(((v - mean) / std) * 10000) / 10000 : 0;
        } else {
          r[col] = max > min ? Math.round(((v - min) / (max - min)) * 10000) / 10000 : 0;
        }
      }
      summary.push({ col, beforeMin: min, beforeMax: max, beforeMean: mean, beforeStd: std, method });
    }
    return { rows: cloned, summary };
  }

  function computeCorrelationMatrix(rows, numCols) {
    const matrix = [];
    const pairs = [];
    for (let i = 0; i < numCols.length; i++) {
      const rowArr = [];
      for (let j = 0; j < numCols.length; j++) {
        if (i === j) { rowArr.push(1); continue; }
        const xs = [], ys = [];
        for (const r of rows) {
          const x = toNum(r[numCols[i]]), y = toNum(r[numCols[j]]);
          if (!Number.isNaN(x) && !Number.isNaN(y)) { xs.push(x); ys.push(y); }
        }
        if (xs.length < 3) { rowArr.push(0); continue; }
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const my = ys.reduce((a, b) => a + b, 0) / ys.length;
        let num = 0, dx = 0, dy = 0;
        for (let k = 0; k < xs.length; k++) {
          const vx = xs[k] - mx, vy = ys[k] - my;
          num += vx * vy;
          dx += vx * vx;
          dy += vy * vy;
        }
        const denom = Math.sqrt(dx * dy);
        const rVal = denom > 0 ? Math.round((num / denom) * 1000) / 1000 : 0;
        rowArr.push(rVal);
        if (j > i) pairs.push({ a: numCols[i], b: numCols[j], r: rVal, n: xs.length });
      }
      matrix.push(rowArr);
    }
    pairs.sort((p1, p2) => Math.abs(p2.r) - Math.abs(p1.r));
    return { cols: numCols, matrix, pairs };
  }

  // Householder QR Multiple Linear Regression
  function runMultipleRegression(rows, targetCol, featureCols) {
    if (!targetCol || !featureCols || !featureCols.length) {
      return { error: 'Select a target column and at least one predictor feature.' };
    }
    const cleanRows = [];
    for (const r of rows) {
      const y = toNum(r[targetCol]);
      if (Number.isNaN(y)) continue;
      const xVec = [1];
      let ok = true;
      for (const f of featureCols) {
        const xv = toNum(r[f]);
        if (Number.isNaN(xv)) { ok = false; break; }
        xVec.push(xv);
      }
      if (ok) cleanRows.push({ x: xVec, y });
    }
    const n = cleanRows.length;
    const p = featureCols.length + 1;
    if (n <= p + 1) {
      return { error: `Not enough complete numeric rows (${n}) for ${featureCols.length} predictor(s). Need at least ${p + 2}.` };
    }

    // Check zero-variance features
    const featureStats = {};
    for (let j = 0; j < featureCols.length; j++) {
      const colVals = cleanRows.map(r => r.x[j + 1]);
      const mn = Math.min(...colVals), mx = Math.max(...colVals);
      const mean = colVals.reduce((a, b) => a + b, 0) / n;
      if (mx === mn) return { error: `Feature "${featureCols[j]}" has zero variance (constant value ${mn}). Deselect it.` };
      featureStats[featureCols[j]] = { min: mn, max: mx, mean };
    }

    // Copy A (n x p) and b (n)
    const A = cleanRows.map(r => [...r.x]);
    const b = cleanRows.map(r => r.y);

    // Householder QR decomposition
    for (let k = 0; k < p; k++) {
      let normSq = 0;
      for (let i = k; i < n; i++) normSq += A[i][k] * A[i][k];
      const norm = Math.sqrt(normSq);
      if (norm < 1e-10) {
        return { error: 'Singular or rank-deficient design matrix (perfect multicollinearity detected). Remove redundant predictors.' };
      }
      const sign = A[k][k] >= 0 ? 1 : -1;
      const u0 = A[k][k] + sign * norm;
      const v = new Array(n - k);
      v[0] = 1;
      let vNormSq = 1;
      for (let i = k + 1; i < n; i++) {
        v[i - k] = A[i][k] / u0;
        vNormSq += v[i - k] * v[i - k];
      }
      const beta = 2 / vNormSq;
      for (let j = k; j < p; j++) {
        let dot = 0;
        for (let i = k; i < n; i++) dot += v[i - k] * A[i][j];
        for (let i = k; i < n; i++) A[i][j] -= beta * dot * v[i - k];
      }
      let dotB = 0;
      for (let i = k; i < n; i++) dotB += v[i - k] * b[i];
      for (let i = k; i < n; i++) b[i] -= beta * dotB * v[i - k];
    }

    // Back-substitution on R (top p x p of A)
    const coeffs = new Array(p).fill(0);
    for (let i = p - 1; i >= 0; i--) {
      if (Math.abs(A[i][i]) < 1e-9) {
        return { error: 'Near-singular matrix detected during back-substitution. Remove collinear features.' };
      }
      let sum = b[i];
      for (let j = i + 1; j < p; j++) sum -= A[i][j] * coeffs[j];
      coeffs[i] = sum / A[i][i];
    }

    // Predictions & Diagnostics
    const yActual = cleanRows.map(r => r.y);
    const yPred = cleanRows.map(r => r.x.reduce((acc, xv, idx) => acc + xv * coeffs[idx], 0));
    const yMean = yActual.reduce((a, b) => a + b, 0) / n;
    let ssRes = 0, ssTot = 0, absErr = 0;
    for (let i = 0; i < n; i++) {
      const err = yActual[i] - yPred[i];
      ssRes += err * err;
      ssTot += (yActual[i] - yMean) ** 2;
      absErr += Math.abs(err);
    }
    const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;
    const adjR2 = n > p ? 1 - (1 - r2) * ((n - 1) / (n - p)) : r2;
    const rmse = Math.sqrt(ssRes / n);
    const mae = absErr / n;

    // Pairwise multicollinearity warning
    const corr = computeCorrelationMatrix(rows, featureCols);
    const highCollinear = corr.pairs.filter(pr => Math.abs(pr.r) >= 0.85);

    const intercept = coeffs[0];
    const weights = {};
    featureCols.forEach((f, idx) => { weights[f] = coeffs[idx + 1]; });

    return {
      targetCol,
      featureCols,
      n,
      intercept,
      weights,
      featureStats,
      r2: Math.round(r2 * 10000) / 10000,
      adjR2: Math.round(adjR2 * 10000) / 10000,
      rmse: Math.round(rmse * 100) / 100,
      mae: Math.round(mae * 100) / 100,
      yActual,
      yPred,
      highCollinear
    };
  }

  function analyzeLifecycle(columns, rows) {
    const stagesOrder = ['Introduction', 'Growth', 'Maturity', 'Decline'];
    const stageCol = columns.find(c => /stage|lifecycle|phase/i.test(c));
    const { types } = detectColumnTypes(columns, rows);
    const numCols = columns.filter(c => types[c] === 'numeric');
    const revCol = numCols.find(c => /rev|profit|value|cost|sales/i.test(c)) || numCols[numCols.length - 1];
    const demandCol = numCols.find(c => /unit|qty|output|stock|inspected|score/i.test(c)) || numCols[0];
    const riskCol = numCols.find(c => /defect|fail|delay|downtime|rework|response/i.test(c)) || null;

    const buckets = { Introduction: [], Growth: [], Maturity: [], Decline: [] };
    if (stageCol) {
      rows.forEach(r => {
        const raw = String(r[stageCol] || '').trim().toLowerCase();
        if (raw.includes('intro')) buckets.Introduction.push(r);
        else if (raw.includes('grow')) buckets.Growth.push(r);
        else if (raw.includes('matur')) buckets.Maturity.push(r);
        else if (raw.includes('declin') || raw.includes('retir')) buckets.Decline.push(r);
      });
    } else if (revCol && rows.length >= 4) {
      // Derive quartile performance stages transparently
      const sorted = [...rows].sort((a, b) => (toNum(a[revCol]) || 0) - (toNum(b[revCol]) || 0));
      const q = Math.ceil(sorted.length / 4);
      buckets.Decline = sorted.slice(0, q);
      buckets.Introduction = sorted.slice(q, q * 2);
      buckets.Maturity = sorted.slice(q * 2, q * 3);
      buckets.Growth = sorted.slice(q * 3);
    }

    const summary = stagesOrder.map(st => {
      const list = buckets[st];
      const avg = col => {
        if (!col || !list.length) return 0;
        const vals = list.map(r => toNum(r[col])).filter(v => !Number.isNaN(v));
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      };
      const avgRev = Math.round(avg(revCol) * 100) / 100;
      const avgDemand = Math.round(avg(demandCol) * 100) / 100;
      const avgRisk = riskCol ? Math.round(avg(riskCol) * 100) / 100 : null;
      const riskLevel = st === 'Decline' ? 'High' : st === 'Introduction' ? 'Elevated' : st === 'Growth' ? 'Low' : 'Moderate';
      return { stage: st, count: list.length, avgRev, avgDemand, avgRisk, riskLevel };
    });

    return {
      stageCol: stageCol || `(Derived by ${revCol || 'Order'} Quartiles)`,
      isDerived: !stageCol,
      revCol,
      demandCol,
      riskCol,
      summary
    };
  }

  function answerLocalInsight(query, ds, cache) {
    const q = String(query || '').toLowerCase();
    const qual = computeDataQuality(ds.columns, ds.rows);
    const numCols = ds.columns.filter(c => qual.types[c] === 'numeric');

    if (q.includes('noise') || q.includes('quality') || q.includes('missing') || q.includes('duplicate')) {
      return `**Data Quality Audit for ${ds.name}**\n` +
        `• Overall Quality Index: **${qual.overall}%** (Completeness ${qual.completeness}%, Uniqueness ${qual.uniqueness}%, Validity ${qual.validity}%, Consistency ${qual.consistency}%).\n` +
        `• Found **${qual.missingCells} missing cell(s)** and **${qual.duplicateRows} duplicate row(s)** across ${ds.rows.length} records.\n` +
        `• *Why noise matters:* Uncleaned missing cells and duplicates distort sample means, inflate RMSE, and bias OLS regression slopes. Clean them in **Data Hub** before fitting final models.`;
    }
    if (q.includes('normaliz')) {
      return `**Normalization Guidance for ${ds.name}**\n` +
        `• Numeric columns available (${numCols.length}): ${numCols.join(', ') || 'None'}.\n` +
        `• **Why normalize?** Features on vastly different scales (e.g., Revenue in tens of thousands vs. Defect Rate in single digits) can skew distance-based algorithms and make raw coefficients hard to compare. Use **Min-Max [0, 1]** for bounded scoring or **Z-Score** when comparing standard deviations in **Analytics Lab → Normalization**.`;
    }
    if (q.includes('anomal') || q.includes('outlier')) {
      const target = (cache && cache.anomalyCol) || numCols[0];
      const res = target ? detectAnomalies(ds.rows, target, 'iqr', 1.5) : null;
      return `**Outlier & Anomaly Scan (${target || 'N/A'})**\n` +
        (res
          ? `• Using IQR (1.5×) on **${target}**, detected **${res.items.length} outlier(s)** outside [${res.lower !== null ? res.lower.toFixed(2) : '—'}, ${res.upper !== null ? res.upper.toFixed(2) : '—'}].\n` +
            (res.items.length ? `• Top flagged values: ${res.items.slice(0, 4).map(it => `Row #${it.rowIndex + 1} (${it.value})`).join(', ')}.\n` : '') +
            `• *Design quality impact:* Catching extreme defect spikes or production anomalies early prevents defective batches from reaching Growth/Maturity markets.`
          : '• No numeric columns available for outlier scanning.');
    }
    if (q.includes('correl')) {
      const corr = computeCorrelationMatrix(ds.rows, numCols);
      const top = corr.pairs.slice(0, 3);
      return `**Pearson Correlation Insights for ${ds.name}**\n` +
        (top.length
          ? top.map(p => `• **${p.a} ↔ ${p.b}**: $r = ${p.r}$ (${Math.abs(p.r) >= 0.7 ? 'Strong' : Math.abs(p.r) >= 0.4 ? 'Moderate' : 'Weak'} ${p.r >= 0 ? 'positive' : 'negative'}).`).join('\n')
          : '• Need at least 2 numeric columns to compute correlations.');
    }
    if (q.includes('regress') || q.includes('forecast') || q.includes('predict')) {
      const reg = cache && cache.regression && !cache.regression.error
        ? cache.regression
        : (numCols.length >= 2 ? runMultipleRegression(ds.rows, numCols[numCols.length - 1], numCols.slice(0, Math.min(3, numCols.length - 1))) : null);
      if (!reg || reg.error) return `**Regression Diagnostics:** ${reg ? reg.error : 'Need at least 2 numeric columns.'}`;
      const eq = `${reg.targetCol} = ${reg.intercept.toFixed(2)} ` + reg.featureCols.map(f => `${reg.weights[f] >= 0 ? '+' : '-'} ${Math.abs(reg.weights[f]).toFixed(3)}·${f}`).join(' ');
      return `**Householder QR OLS Model (${ds.name})**\n` +
        `• Model fit: **$R^2 = ${reg.r2}$** (Adjusted $R^2 = ${reg.adjR2}$), **RMSE = ${reg.rmse}**, **MAE = ${reg.mae}** on $n = ${reg.n}$ rows.\n` +
        `• Equation: \`${eq}\`\n` +
        `• Use **Analytics Lab → Forecast Simulator** to test What-If scenarios interactively.`;
    }
    if (q.includes('lifecycle') || q.includes('stage')) {
      const lc = analyzeLifecycle(ds.columns, ds.rows);
      return `**Product Lifecycle Analysis (${ds.name})**\n` +
        `• Grouping source: **${lc.stageCol}** | Primary value metric: **${lc.revCol || 'N/A'}**.\n` +
        lc.summary.map(s => `• **${s.stage}**: ${s.count} records, avg ${lc.revCol || 'metric'} = ${s.avgRev.toLocaleString()}, Risk = ${s.riskLevel}.`).join('\n');
    }
    // General executive summary
    const corr = computeCorrelationMatrix(ds.rows, numCols);
    const topPair = corr.pairs[0];
    return `**Local Statistical Summary — ${ds.name}**\n` +
      `• **Scale:** ${ds.rows.length} rows × ${ds.columns.length} columns (${numCols.length} numeric).\n` +
      `• **Quality Score:** ${qual.overall}% (${qual.missingCells} missing cells, ${qual.duplicateRows} duplicates).\n` +
      (topPair ? `• **Strongest Correlation:** ${topPair.a} vs. ${topPair.b} (r = ${topPair.r}).\n` : '') +
      `• Ask about *data quality*, *anomalies*, *normalization*, *correlations*, *regression*, or *lifecycle stages* for deeper computed diagnostics.`;
  }

  return {
    escHtml,
    isMissing,
    toNum,
    isDateStr,
    parseDelimited,
    parseJSONText,
    toCSV,
    detectColumnTypes,
    findDuplicateIndices,
    computeDataQuality,
    detectAnomalies,
    normalizeDataset,
    computeCorrelationMatrix,
    runMultipleRegression,
    analyzeLifecycle,
    answerLocalInsight
  };
})();
