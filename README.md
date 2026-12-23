# ProductPulse – AI-Powered Product Lifecycle Data Analytics

**Academic Project:** AI-Generated Product Life Cycle Management (AI-PLM)  
**Session 3:** Data Preprocessing & Statistical Insights

ProductPulse is a full-stack Python + 3D animated web application that performs real statistical preprocessing, anomaly detection, feature normalization, correlation analysis, regression modeling, and PDF reporting on uploaded product lifecycle datasets, backed by a high-speed SQLite WAL multi-dataset database.

---

## Core Capabilities

- **Multi-Format & Multi-File Ingestion:** Upload single or multiple datasets in **CSV, Excel (`.xlsx`, `.xls`), JSON, or TSV** formats, or launch immediately with the bundled messy PLM sample dataset (`sample_data/product_lifecycle_sample.csv`).
- **High-Speed SQLite WAL Database (`database.py`):** Configured with `WAL` journal mode, `synchronous=NORMAL`, `temp_store=MEMORY`, 64 MB page cache, 256 MB memory-mapped I/O, composite indexes, and gzip-compressed dataset blobs for instant multi-dataset switching and persistent model benchmark history.
- **Real Python Analytics Engine (`analytics_engine.py`):**
  - **Data Cleaning:** Median, Mean, Scikit-learn `KNNImputer`, Zero, or Row Drop for numeric columns; Mode/Unknown/Drop for categorical columns; exact duplicate removal.
  - **Anomaly Detection:** IQR (1.5×IQR), SciPy Z-Score, and Scikit-learn `IsolationForest` with optional outlier removal and interactive Plotly scatter & box plots.
  - **Normalization:** `StandardScaler`, `MinMaxScaler`, and `RobustScaler` with before/after distribution histograms.
  - **Correlation:** Pearson & Spearman correlation matrices with exact SciPy two-tailed p-values.
  - **Regression & Forecasting:** Multiple Linear Regression (OLS with SciPy t-stats/p-values & Shapiro-Wilk residual test), Ridge (L2), and Random Forest Regressor, plus a live What-If prediction simulator.
- **Multi-Format Exports:** Download cleaned datasets as **CSV, Excel (`.xlsx`), or JSON**, and generate a multi-page **PDF Statistical Report** (`report_generator.py`) with embedded Matplotlib charts and Session 3 Higher Order Thinking answers.
- **3D Animated Dark-Navy Glassmorphism UI:** Three.js WebGL particle starfield & rotating 3D product lifecycle core, GSAP entrance/counter animations, 3D perspective tilt cards, interactive neon cursor aura, Plotly.js, and Chart.js.

---

## Quick Start

```bash
# 1. Create and activate a virtual environment (recommended)
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Run the Flask server
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

---

## Automated Verification

Run the included end-to-end test suite to verify every API endpoint, multi-format upload, SQLite WAL persistence, and export route:

```bash
python test_app.py
```

---

## Project Structure

```text
ProductPulse_AI_PLM/
├── app.py                     # Flask backend & REST API
├── analytics_engine.py        # Pandas, NumPy, Scikit-learn & SciPy engine
├── database.py                # Fast SQLite WAL multi-dataset vault
├── report_generator.py        # ReportLab + Matplotlib PDF report generator
├── requirements.txt           # Python dependencies
├── test_app.py                # End-to-end automated test suite
├── sample_data/
│   ├── generate_sample_data.py
│   └── product_lifecycle_sample.csv
├── templates/
│   └── index.html             # 3D Bootstrap 5 dashboard
└── static/
    ├── css/style.css          # Dark-navy glassmorphism & neon 3D styles
    └── js/
        ├── three_scene.js     # Three.js WebGL 3D hero core & particle field
        └── app.js             # Interactive frontend & chart controller
```

---

## 🌐 Live Website (GitHub Pages)

Open: https://sankeerth1226.github.io/ProductPulse_AI_PLM/

The root `index.html` is the standalone ProductPulse v3.0 website and runs directly on GitHub Pages. The Flask backend (`app.py`) can additionally be deployed free on Render using `render.yaml`.
