/**
 * ProductPulse Frontend Controller
 * Connects futuristic 3D animations (GSAP, Tilt, Cursor Aura, Counters)
 * with real Python Flask + SQLite WAL + Pandas/Scikit-learn/SciPy APIs.
 */
(function () {
  const state = {
    profile: null,
    selectedFeatures: new Set(),
    charts: { missing: null, stage: null, weights: null },
  };

  // --- Utilities ---
  function showLoader(msg) {
    const el = document.getElementById("api-loader");
    document.getElementById("api-loader-text").textContent = msg || "Running Python Analytics…";
    el.style.display = "flex";
  }

  function hideLoader() {
    document.getElementById("api-loader").style.display = "none";
  }

  function showToast(message, isError = false) {
    const toast = document.getElementById("toast-neon");
    toast.style.borderColor = isError ? "#f43f5e" : "#00f5ff";
    toast.innerHTML = `<div class="d-flex align-items-center gap-2">
      <i class="fa-solid ${isError ? "fa-circle-exclamation text-danger" : "fa-circle-check text-info"}"></i>
      <span>${message}</span>
    </div>`;
    toast.style.display = "block";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.display = "none"; }, 4200);
  }

  function animateCounter(elId, targetVal, suffix = "", decimals = 0) {
    const el = document.getElementById(elId);
    if (!el || typeof targetVal !== "number" || Number.isNaN(targetVal)) return;
    if (typeof gsap !== "undefined") {
      const obj = { val: 0 };
      gsap.to(obj, {
        val: targetVal,
        duration: 0.9,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = obj.val.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }) + suffix;
        },
      });
    } else {
      el.textContent = targetVal.toFixed(decimals) + suffix;
    }
  }

  async function apiFetch(url, options = {}, loaderMsg = "Computing in Python…") {
    showLoader(loaderMsg);
    try {
      const res = await fetch(url, options);
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      if (typeof window.trigger3DPulse === "function") window.trigger3DPulse();
      return data;
    } finally {
      hideLoader();
    }
  }

  // --- Interactive Cursor Glow & 3D Tilt Cards ---
  const cursorGlow = document.getElementById("cursor-glow");
  window.addEventListener("mousemove", (e) => {
    if (cursorGlow) {
      cursorGlow.style.left = `${e.clientX}px`;
      cursorGlow.style.top = `${e.clientY}px`;
    }
  });

  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)";
    });
  });

  // --- Preloader & GSAP Entrance ---
  window.addEventListener("load", () => {
    const pre = document.getElementById("preloader");
    if (typeof gsap !== "undefined") {
      gsap.to(pre, {
        opacity: 0,
        duration: 0.55,
        delay: 0.25,
        onComplete: () => { pre.style.display = "none"; },
      });
      gsap.from(".hero-copy > *", { y: 24, opacity: 0, duration: 0.7, stagger: 0.08, ease: "power3.out", delay: 0.3 });
    } else {
      pre.style.display = "none";
    }
    refreshHistory();
  });

  // --- Render Dataset Profile & Charts ---
  function renderProfile(profile, filename) {
    state.profile = profile;
    if (filename) {
      document.getElementById("hud-active-file").textContent = filename;
    }

    animateCounter("kpi-rows", profile.rows);
    document.getElementById("kpi-cols").textContent = `${profile.columns} columns (${profile.numeric_columns.length} numeric)`;
    animateCounter("kpi-missing", profile.missing_total);
    document.getElementById("kpi-missing-pct").textContent = `${profile.missing_pct}% of cells`;
    animateCounter("kpi-dups", profile.duplicate_rows);
    animateCounter("kpi-health", profile.health_score, "%", 1);

    // Preview table
    const table = document.getElementById("preview-table");
    const cols = profile.column_names;
    table.querySelector("thead").innerHTML = `<tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr>`;
    table.querySelector("tbody").innerHTML = profile.preview
      .map((row) => `<tr>${cols.map((c) => {
        const v = row[c];
        return v === null || v === undefined
          ? `<td class="text-warning mono">NULL</td>`
          : `<td>${v}</td>`;
      }).join("")}</tr>`)
      .join("");

    // Missing Values Chart (Chart.js)
    const missCtx = document.getElementById("chart-missing-bar").getContext("2d");
    if (state.charts.missing) state.charts.missing.destroy();
    const missLabels = profile.missing_by_col.map((m) => m.column);
    const missCounts = profile.missing_by_col.map((m) => m.missing);
    state.charts.missing = new Chart(missCtx, {
      type: "bar",
      data: {
        labels: missLabels,
        datasets: [{
          label: "Missing Values",
          data: missCounts,
          backgroundColor: "rgba(0, 245, 255, 0.55)",
          borderColor: "#00f5ff",
          borderWidth: 1.5,
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1" } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxRotation: 45 }, grid: { color: "rgba(56,189,248,0.08)" } },
          y: { beginAtZero: true, ticks: { color: "#94a3b8" }, grid: { color: "rgba(56,189,248,0.1)" } },
        },
      },
    });

    // Stage Distribution Doughnut (Chart.js)
    const stageCtx = document.getElementById("chart-stage-doughnut").getContext("2d");
    if (state.charts.stage) state.charts.stage.destroy();
    const dist = profile.stage_distribution || {
      labels: ["Numeric Cols", "Categorical Cols"],
      counts: [profile.numeric_columns.length, profile.categorical_columns.length],
    };
    state.charts.stage = new Chart(stageCtx, {
      type: "doughnut",
      data: {
        labels: dist.labels,
        datasets: [{
          data: dist.counts,
          backgroundColor: ["#00f5ff", "#10b981", "#8b5cf6", "#f43f5e", "#f59e0b"],
          borderColor: "#040712",
          borderWidth: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "right", labels: { color: "#e2e8f0" } } },
      },
    });

    populateRegressionSelectors(profile.numeric_columns);
  }

  function populateRegressionSelectors(numCols) {
    const targetSel = document.getElementById("reg-target");
    const preferredTarget = numCols.includes("Revenue_USD")
      ? "Revenue_USD"
      : numCols.includes("Units_Sold")
      ? "Units_Sold"
      : numCols[numCols.length - 1] || "";

    targetSel.innerHTML = numCols.map((c) => `<option value="${c}" ${c === preferredTarget ? "selected" : ""}>${c}</option>`).join("");
    renderFeatureChips(numCols, preferredTarget);
    targetSel.onchange = () => renderFeatureChips(numCols, targetSel.value);
  }

  function renderFeatureChips(numCols, targetCol) {
    state.selectedFeatures.clear();
    const wrap = document.getElementById("reg-feature-chips");
    const candidates = numCols.filter((c) => c !== targetCol);
    candidates.slice(0, 5).forEach((c) => state.selectedFeatures.add(c));

    wrap.innerHTML = candidates
      .map((c) => `<span class="feature-chip ${state.selectedFeatures.has(c) ? "selected" : ""}" data-col="${c}">
        <i class="fa-solid fa-check-circle small"></i>${c}
      </span>`)
      .join("");

    wrap.querySelectorAll(".feature-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const col = chip.dataset.col;
        if (state.selectedFeatures.has(col)) {
          state.selectedFeatures.delete(col);
          chip.classList.remove("selected");
        } else {
          state.selectedFeatures.add(col);
          chip.classList.add("selected");
        }
      });
    });
  }

  function renderInsights(insights) {
    if (!insights || !insights.length) return;
    document.getElementById("insights-container").innerHTML = insights
      .map((item) => `<div class="col-md-6">
        <div class="insight-card h-100">
          <div class="fw-semibold text-info mb-1">${item.question}</div>
          <div class="small text-light opacity-75">${item.answer}</div>
        </div>
      </div>`)
      .join("");
  }

  // --- Upload & Sample Loading ---
  async function loadSample() {
    try {
      const data = await apiFetch("/api/load-sample", { method: "POST" }, "Loading Sample PLM Dataset into SQLite WAL…");
      renderProfile(data.profile, data.filename);
      renderInsights(data.insights);
      document.getElementById("active-file-meta").textContent =
        `Active: ${data.filename} | Compute: ${data.compute_ms} ms | DB Write: ${data.db_write_ms} ms`;
      showToast(`Loaded ${data.filename} (${data.profile.rows} rows) in ${data.db_write_ms} ms.`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function uploadFiles(fileList) {
    if (!fileList || !fileList.length) return;
    const formData = new FormData();
    Array.from(fileList).forEach((f) => formData.append("files", f));
    try {
      const data = await apiFetch("/api/upload", { method: "POST", body: formData }, `Ingesting ${fileList.length} dataset(s)…`);
      renderProfile(data.profile, data.filename);
      renderInsights(data.insights);
      document.getElementById("active-file-meta").textContent =
        `Uploaded ${data.uploaded_batch.length} file(s) • Active: ${data.filename} | DB Write: ${data.db_write_ms} ms`;
      showToast(`Ingested ${data.uploaded_batch.length} dataset(s) into fast SQLite vault!`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  document.getElementById("btn-hero-sample").addEventListener("click", loadSample);
  document.getElementById("btn-load-sample").addEventListener("click", loadSample);
  document.getElementById("btn-browse-files").addEventListener("click", () => document.getElementById("file-input").click());
  document.getElementById("file-input").addEventListener("change", (e) => uploadFiles(e.target.files));

  const dropzone = document.getElementById("upload-dropzone");
  dropzone.addEventListener("click", () => document.getElementById("file-input").click());
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    uploadFiles(e.dataTransfer.files);
  });

  document.getElementById("btn-reset-raw").addEventListener("click", async () => {
    try {
      const data = await apiFetch("/api/reset", { method: "POST" }, "Restoring raw dataset…");
      renderProfile(data.profile);
      renderInsights(data.insights);
      showToast("Restored dataset to original raw state.");
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Step 1: Data Cleaning ---
  document.getElementById("btn-run-clean").addEventListener("click", async () => {
    try {
      const payload = {
        missing_strategy: document.getElementById("clean-num-strategy").value,
        categorical_strategy: document.getElementById("clean-cat-strategy").value,
        drop_duplicates: document.getElementById("clean-drop-dups").checked,
      };
      const data = await apiFetch(
        "/api/preprocess",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
        "Cleaning missing values & duplicates in Pandas…"
      );
      renderProfile(data.profile);
      renderInsights(data.insights);
      const a = data.audit;
      const banner = document.getElementById("clean-audit-banner");
      banner.classList.remove("d-none");
      banner.innerHTML = `<i class="fa-solid fa-sparkles me-2 text-info"></i>
        <strong>Cleaning Complete (${data.compute_ms} ms):</strong>
        Resolved <b>${a.missing_resolved}</b> missing values (${a.missing_strategy}),
        removed <b>${a.duplicates_removed}</b> duplicates. Rows: ${a.rows_before} → ${a.rows_after}.`;
      showToast(`Dataset cleaned! Health score: ${data.profile.health_score}%`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Step 2: Anomaly Detection ---
  document.getElementById("btn-run-anomalies").addEventListener("click", async () => {
    try {
      const payload = {
        method: document.getElementById("anomaly-method").value,
        z_threshold: parseFloat(document.getElementById("anomaly-z").value),
        contamination: parseFloat(document.getElementById("anomaly-cont").value),
        remove_anomalies: document.getElementById("anomaly-remove").checked,
      };
      const data = await apiFetch(
        "/api/anomalies",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
        "Running Anomaly Detection Engine…"
      );
      const r = data.report;
      animateCounter("kpi-anomalies", r.anomalies_found);
      document.getElementById("kpi-anomaly-method").textContent = `${r.method.toUpperCase()} (${r.anomaly_pct}%)`;
      if (payload.remove_anomalies) renderProfile(data.profile);
      renderInsights(data.insights);

      const darkLayout = {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(5,10,24,0.4)",
        font: { color: "#e2e8f0", family: "Inter" },
        margin: { t: 42, r: 18, b: 48, l: 55 },
      };

      if (r.scatter_payload) {
        const sp = r.scatter_payload;
        Plotly.newPlot("plot-anomaly-scatter", [
          { x: sp.normal_x, y: sp.normal_y, mode: "markers", name: "Normal", marker: { color: "#38bdf8", size: 7, opacity: 0.72 } },
          { x: sp.anomaly_x, y: sp.anomaly_y, mode: "markers", name: "Anomaly", marker: { color: "#f43f5e", size: 11, symbol: "diamond", line: { color: "#fff", width: 1 } } },
        ], { ...darkLayout, title: `Outlier Map: ${sp.x_col} vs ${sp.y_col}`, xaxis: { title: sp.x_col, gridcolor: "rgba(56,189,248,0.1)" }, yaxis: { title: sp.y_col, gridcolor: "rgba(56,189,248,0.1)" } }, { responsive: true });
      }

      Plotly.newPlot("plot-anomaly-box", r.box_data.map((b) => ({
        y: b.values,
        name: b.column,
        type: "box",
        boxpoints: "outliers",
        marker: { color: "#a855f7" },
        line: { color: "#00f5ff" },
      })), { ...darkLayout, title: "Feature Spread & Outliers (Box Plots)", yaxis: { gridcolor: "rgba(56,189,248,0.1)" } }, { responsive: true });

      const tbody = document.querySelector("#anomaly-table tbody");
      tbody.innerHTML = r.flagged_records.length
        ? r.flagged_records.map((rec) => `<tr><td class="mono">${rec.row_index}</td><td class="fw-semibold text-info">${rec.identifier}</td><td class="small">${rec.reasons}</td></tr>`).join("")
        : `<tr><td colspan="3" class="text-success">No anomalies detected under current threshold.</td></tr>`;

      showToast(`Detected ${r.anomalies_found} anomalies via ${r.method.toUpperCase()} (${data.compute_ms} ms).`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Step 3: Normalization ---
  document.getElementById("btn-run-normalize").addEventListener("click", async () => {
    try {
      const payload = {
        method: document.getElementById("norm-method").value,
        apply_to_active: document.getElementById("norm-apply").checked,
      };
      const data = await apiFetch(
        "/api/normalize",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
        "Scaling numerical features with Scikit-learn…"
      );
      const r = data.report;
      if (payload.apply_to_active) renderProfile(data.profile);

      Plotly.newPlot("plot-norm-compare", [
        { x: r.raw_values, type: "histogram", name: "Before Scaling", opacity: 0.65, marker: { color: "#8b5cf6" } },
        { x: r.scaled_values, type: "histogram", name: "After Scaling", opacity: 0.72, marker: { color: "#00f5ff" } },
      ], {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(5,10,24,0.4)",
        font: { color: "#e2e8f0" },
        barmode: "overlay",
        title: `Distribution Shift: ${r.comparison_column} (${r.method.toUpperCase()})`,
        margin: { t: 42, r: 16, b: 44, l: 48 },
      }, { responsive: true });

      const tbody = document.querySelector("#norm-table tbody");
      tbody.innerHTML = r.before_stats.map((b, i) => {
        const a = r.after_stats[i];
        return `<tr>
          <td class="fw-semibold text-info">${b.column}</td>
          <td class="mono">${b.mean} / ${b.std}</td>
          <td class="mono text-success">${a.mean} / ${a.std}</td>
          <td class="mono">[${a.min}, ${a.max}]</td>
        </tr>`;
      }).join("");

      showToast(`Normalized ${r.columns_scaled.length} features (${r.method_label}).`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Step 4: Correlation ---
  document.getElementById("btn-run-correlation").addEventListener("click", async () => {
    try {
      const method = document.getElementById("corr-method").value;
      const data = await apiFetch(
        "/api/correlation",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method }) },
        "Computing SciPy correlation matrix & p-values…"
      );
      const r = data.report;

      Plotly.newPlot("plot-corr-heatmap", [{
        z: r.matrix,
        x: r.columns,
        y: r.columns,
        type: "heatmap",
        colorscale: "Portland",
        zmin: -1,
        zmax: 1,
        text: r.matrix.map((row) => row.map((v) => v.toFixed(2))),
        texttemplate: "%{text}",
        textfont: { size: 10 },
      }], {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(5,10,24,0.4)",
        font: { color: "#e2e8f0", size: 10 },
        title: `${r.method.toUpperCase()} Correlation Matrix`,
        margin: { t: 42, r: 16, b: 95, l: 115 },
      }, { responsive: true });

      document.querySelector("#corr-pairs-table tbody").innerHTML = r.top_pairs.map((p) => `<tr>
        <td class="small">${p.feature_a} ↔ ${p.feature_b}</td>
        <td class="mono fw-semibold ${p.correlation >= 0 ? "text-info" : "text-danger"}">${p.correlation}</td>
        <td class="mono small">${p.p_value}</td>
        <td><span class="badge ${p.significant ? "bg-info text-dark" : "bg-secondary"}">${p.strength}</span></td>
      </tr>`).join("");

      showToast(`Computed ${r.method} correlations across ${r.columns.length} features (${data.compute_ms} ms).`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Step 5: Regression & Live What-If Predictor ---
  document.getElementById("btn-run-regression").addEventListener("click", async () => {
    try {
      const target_col = document.getElementById("reg-target").value;
      const feature_cols = Array.from(state.selectedFeatures);
      const model_type = document.getElementById("reg-model").value;
      const test_size = parseFloat(document.getElementById("reg-test-size").value);

      const data = await apiFetch(
        "/api/regression",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target_col, feature_cols, model_type, test_size }),
        },
        `Training ${model_type} regression model in Scikit-learn…`
      );
      const r = data.report;
      renderInsights(data.insights);

      document.getElementById("kpi-r2").textContent = r.r2_score.toFixed(4);
      document.getElementById("kpi-rmse").textContent = `RMSE: ${r.rmse} | MAE: ${r.mae}`;

      const fBox = document.getElementById("reg-formula-box");
      fBox.classList.remove("d-none");
      fBox.innerHTML = `<strong>${r.model_label}</strong> | R² = <b>${r.r2_score}</b> | Adj R² = <b>${r.adj_r2_score}</b> | RMSE = <b>${r.rmse}</b> | Shapiro-Wilk p = <b>${r.shapiro_p_value ?? "N/A"}</b><br/>${r.equation}`;

      const act = r.actual_vs_predicted.actual;
      const pred = r.actual_vs_predicted.predicted;
      const lo = Math.min(...act, ...pred);
      const hi = Math.max(...act, ...pred);

      Plotly.newPlot("plot-reg-scatter", [
        { x: act, y: pred, mode: "markers", name: "Test Points", marker: { color: "#00f5ff", size: 8, opacity: 0.85 } },
        { x: [lo, hi], y: [lo, hi], mode: "lines", name: "Ideal Fit (y=x)", line: { color: "#a855f7", dash: "dash", width: 2 } },
      ], {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(5,10,24,0.4)",
        font: { color: "#e2e8f0" },
        title: `Actual vs Predicted: ${r.target_col}`,
        xaxis: { title: "Actual", gridcolor: "rgba(56,189,248,0.1)" },
        yaxis: { title: "Predicted", gridcolor: "rgba(56,189,248,0.1)" },
        margin: { t: 42, r: 16, b: 48, l: 55 },
      }, { responsive: true });

      const wCtx = document.getElementById("chart-reg-weights").getContext("2d");
      if (state.charts.weights) state.charts.weights.destroy();
      state.charts.weights = new Chart(wCtx, {
        type: "bar",
        data: {
          labels: r.feature_stats.map((f) => f.feature),
          datasets: [{
            label: r.feature_stats[0]?.metric_type || "Weight",
            data: r.feature_stats.map((f) => f.weight),
            backgroundColor: r.feature_stats.map((f) => f.weight >= 0 ? "rgba(0, 245, 255, 0.65)" : "rgba(244, 63, 94, 0.65)"),
            borderColor: "#38bdf8",
            borderWidth: 1,
            borderRadius: 6,
          }],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#cbd5e1" } } },
          scales: {
            x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(56,189,248,0.1)" } },
            y: { ticks: { color: "#e2e8f0" }, grid: { display: false } },
          },
        },
      });

      // Build live What-If Simulator inputs
      const pWrap = document.getElementById("predict-inputs");
      pWrap.innerHTML = r.feature_cols.map((col) => `<div class="col-6 col-md-3">
        <label class="form-label small text-secondary mb-1">${col}</label>
        <input type="number" step="any" class="form-control form-control-sm pred-input" data-col="${col}" value="${r.feature_means[col]}" />
      </div>`).join("");
      document.getElementById("btn-run-predict").classList.remove("d-none");

      showToast(`Model trained! Test R² = ${r.r2_score} (${data.compute_ms} ms)`);
      refreshHistory();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("btn-run-predict").addEventListener("click", async () => {
    const values = {};
    document.querySelectorAll(".pred-input").forEach((inp) => {
      values[inp.dataset.col] = parseFloat(inp.value);
    });
    try {
      const data = await apiFetch(
        "/api/predict",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values }) },
        "Running live inference…"
      );
      document.getElementById("predict-result-badge").textContent = `${data.target_col}: ${data.prediction.toLocaleString()}`;
      showToast(`Predicted ${data.target_col} = ${data.prediction}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // --- Fast SQLite WAL Database Vault & Switching ---
  async function refreshHistory() {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (!data.ok) return;

      document.getElementById("db-speed-badge").innerHTML =
        `<i class="fa-solid fa-bolt text-info me-1"></i>DB: ${data.query_ms} ms (${data.totals.total_datasets} sets)`;
      document.getElementById("db-engine-meta").textContent =
        `${data.engine} • Query Latency: ${data.query_ms} ms • ${data.totals.total_datasets} Datasets • ${data.totals.total_models} Models`;

      const dsTbody = document.querySelector("#db-datasets-table tbody");
      dsTbody.innerHTML = data.recent_datasets.length
        ? data.recent_datasets.map((d) => `<tr>
            <td class="fw-semibold text-light">${d.filename}</td>
            <td class="mono text-uppercase text-info">${d.file_format}</td>
            <td class="mono">${d.raw_rows}×${d.raw_cols}</td>
            <td class="mono text-success">${d.health_score}%</td>
            <td><span class="badge bg-info bg-opacity-10 text-info border border-info">${d.status}</span></td>
            <td>
              <button class="btn btn-xs btn-neon-outline py-0 px-2 btn-activate-ds" data-id="${d.id}">Load</button>
              <button class="btn btn-xs btn-outline-danger py-0 px-2 btn-delete-ds" data-id="${d.id}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>`).join("")
        : `<tr><td colspan="6" class="text-secondary">No datasets stored in SQLite vault yet.</td></tr>`;

      dsTbody.querySelectorAll(".btn-activate-ds").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            const loaded = await apiFetch(`/api/datasets/${btn.dataset.id}/activate`, { method: "POST" }, "Loading dataset from SQLite WAL…");
            renderProfile(loaded.profile, loaded.filename);
            renderInsights(loaded.insights);
            showToast(`Switched to ${loaded.filename} in ${loaded.db_read_ms} ms!`);
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });

      dsTbody.querySelectorAll(".btn-delete-ds").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            await apiFetch(`/api/datasets/${btn.dataset.id}`, { method: "DELETE" }, "Removing dataset from vault…");
            showToast("Dataset removed from vault.");
            refreshHistory();
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });

      const bmTbody = document.querySelector("#db-benchmarks-table tbody");
      bmTbody.innerHTML = data.recent_benchmarks.length
        ? data.recent_benchmarks.map((b) => `<tr>
            <td class="text-info mono">${b.model_type}</td>
            <td class="small">${b.target_col}</td>
            <td class="mono fw-semibold text-success">${b.r2_score}</td>
            <td class="mono">${b.rmse}</td>
            <td class="mono text-secondary">${b.duration_ms}</td>
          </tr>`).join("")
        : `<tr><td colspan="5" class="text-secondary">No regression runs recorded yet.</td></tr>`;
    } catch (e) {
      // silent
    }
  }

  document.getElementById("btn-refresh-db").addEventListener("click", refreshHistory);
})();
