"""ProductPulse – AI-Powered Product Lifecycle Data Analytics (Flask Backend).

Academic Project: AI-Generated Product Life Cycle Management (AI-PLM)
Session 3: Data Preprocessing & Statistical Insights.
Supports multi-file upload (CSV, Excel, JSON, TSV), fast SQLite WAL multi-dataset
storage & switching, real Python analytics, and multi-format export (CSV, XLSX, JSON, PDF).
"""
import io
import os
import time
import uuid
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from flask import Flask, Response, jsonify, render_template, request, send_file, session

import analytics_engine as engine
from database import FastAnalyticsDB
from report_generator import generate_pdf_report
from sample_data.generate_sample_data import generate_plm_dataset

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SAMPLE_CSV_PATH = os.path.join(BASE_DIR, "sample_data", "product_lifecycle_sample.csv")
DB_PATH = os.path.join(BASE_DIR, "data", "productpulse.db")

app = Flask(__name__)
app.secret_key = os.environ.get("PRODUCTPULSE_SECRET_KEY", "productpulse-ai-plm-session3-secret")
app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024  # 50 MB max upload

db = FastAnalyticsDB(DB_PATH)

# Fast in-memory session cache backed by persistent SQLite WAL database
SESSION_STORE: Dict[str, Dict[str, Any]] = {}


def _get_session_id() -> str:
    sid = session.get("sid")
    if not sid:
        sid = str(uuid.uuid4())
        session["sid"] = sid
    return sid


def _get_state() -> Dict[str, Any]:
    sid = _get_session_id()
    if sid not in SESSION_STORE:
        SESSION_STORE[sid] = {}
    return SESSION_STORE[sid]


def _ensure_sample_csv() -> str:
    if not os.path.exists(SAMPLE_CSV_PATH):
        generate_plm_dataset(SAMPLE_CSV_PATH)
    return SAMPLE_CSV_PATH


def _load_any_dataframe(file_bytes: bytes, filename: str) -> pd.DataFrame:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "csv"
    buf = io.BytesIO(file_bytes)
    if ext == "csv":
        df = pd.read_csv(buf)
    elif ext in ("tsv", "txt"):
        df = pd.read_csv(buf, sep="\t")
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(buf, engine="openpyxl" if ext == "xlsx" else None)
    elif ext == "json":
        try:
            df = pd.read_json(buf)
        except ValueError:
            buf.seek(0)
            df = pd.read_json(buf, lines=True)
    else:
        raise ValueError(f"Unsupported file format '.{ext}'. Supported: CSV, Excel (.xlsx/.xls), JSON, TSV.")
    if df.empty or len(df.columns) == 0:
        raise ValueError(f"File '{filename}' is empty or has no readable columns.")
    df.columns = [str(c).strip() for c in df.columns]
    return df


def _register_dataframe(df: pd.DataFrame, filename: str) -> Dict[str, Any]:
    t0 = time.perf_counter()
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "csv"
    profile = engine.profile_dataset(df)
    dataset_id = str(uuid.uuid4())
    raw_csv_bytes = df.to_csv(index=False).encode("utf-8")
    db_ms = db.save_dataset(
        dataset_id=dataset_id,
        filename=filename,
        file_format=ext,
        raw_rows=profile["rows"],
        raw_cols=profile["columns"],
        missing_count=profile["missing_total"],
        duplicate_count=profile["duplicate_rows"],
        health_score=profile["health_score"],
        columns=profile["column_names"],
        raw_csv_bytes=raw_csv_bytes,
    )
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    state = _get_state()
    state.clear()
    state.update({
        "dataset_id": dataset_id,
        "filename": filename,
        "raw_df": df.copy(),
        "current_df": df.copy(),
        "raw_profile": profile,
        "current_profile": profile,
        "clean_audit": None,
        "anomaly_report": None,
        "norm_report": None,
        "corr_report": None,
        "reg_report": None,
        "trained_model": None,
        "trained_features": [],
    })

    insights = engine.generate_academic_insights(profile, None, None, None, None)
    return {
        "dataset_id": dataset_id,
        "filename": filename,
        "file_format": ext,
        "profile": profile,
        "insights": insights,
        "compute_ms": elapsed_ms,
        "db_write_ms": db_ms,
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/health", methods=["GET"])
def api_health():
    stats = db.get_dashboard_stats(limit=5)
    return jsonify({"status": "ok", "database": stats["engine"], "db_query_ms": stats["query_ms"]})


@app.route("/api/load-sample", methods=["POST"])
def api_load_sample():
    try:
        path = _ensure_sample_csv()
        df = pd.read_csv(path)
        payload = _register_dataframe(df, "product_lifecycle_sample.csv")
        return jsonify({"ok": True, **payload})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/upload", methods=["POST"])
def api_upload():
    files = request.files.getlist("files") or request.files.getlist("file")
    if not files or not any(f.filename for f in files):
        return jsonify({"ok": False, "error": "No files provided in request."}), 400

    uploaded_summaries: List[Dict[str, Any]] = []
    active_payload = None
    try:
        for f in files:
            if not f.filename:
                continue
            raw_bytes = f.read()
            df = _load_any_dataframe(raw_bytes, f.filename)
            active_payload = _register_dataframe(df, f.filename)
            uploaded_summaries.append({
                "dataset_id": active_payload["dataset_id"],
                "filename": f.filename,
                "rows": active_payload["profile"]["rows"],
                "columns": active_payload["profile"]["columns"],
            })
        if not active_payload:
            return jsonify({"ok": False, "error": "No valid files uploaded."}), 400
        return jsonify({"ok": True, "uploaded_batch": uploaded_summaries, **active_payload})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/datasets/<dataset_id>/activate", methods=["POST"])
def api_activate_dataset(dataset_id: str):
    """Instantly load any previously stored dataset from SQLite WAL into active workspace."""
    loaded = db.load_dataset_blobs(dataset_id)
    if not loaded:
        return jsonify({"ok": False, "error": "Dataset not found in database."}), 404
    meta, raw_bytes, cur_bytes, db_read_ms = loaded
    raw_df = pd.read_csv(io.BytesIO(raw_bytes))
    cur_df = pd.read_csv(io.BytesIO(cur_bytes))
    raw_profile = engine.profile_dataset(raw_df)
    cur_profile = engine.profile_dataset(cur_df)

    state = _get_state()
    state.clear()
    state.update({
        "dataset_id": dataset_id,
        "filename": meta["filename"],
        "raw_df": raw_df,
        "current_df": cur_df,
        "raw_profile": raw_profile,
        "current_profile": cur_profile,
        "clean_audit": None,
        "anomaly_report": None,
        "norm_report": None,
        "corr_report": None,
        "reg_report": None,
        "trained_model": None,
        "trained_features": [],
    })
    insights = engine.generate_academic_insights(raw_profile, None, None, None, None)
    return jsonify({
        "ok": True,
        "dataset_id": dataset_id,
        "filename": meta["filename"],
        "profile": cur_profile,
        "insights": insights,
        "db_read_ms": db_read_ms,
    })


@app.route("/api/datasets/<dataset_id>", methods=["DELETE"])
def api_delete_dataset(dataset_id: str):
    deleted = db.delete_dataset(dataset_id)
    if not deleted:
        return jsonify({"ok": False, "error": "Dataset not found."}), 404
    return jsonify({"ok": True, "deleted_id": dataset_id})


@app.route("/api/reset", methods=["POST"])
def api_reset():
    state = _get_state()
    if "raw_df" not in state:
        return jsonify({"ok": False, "error": "No dataset loaded yet."}), 400
    state["current_df"] = state["raw_df"].copy()
    state["current_profile"] = engine.profile_dataset(state["current_df"])
    state["clean_audit"] = None
    state["anomaly_report"] = None
    state["norm_report"] = None
    state["corr_report"] = None
    state["reg_report"] = None
    state["trained_model"] = None
    db.update_dataset_blob(
        state["dataset_id"],
        state["current_df"].to_csv(index=False).encode("utf-8"),
        "raw",
        state["current_profile"]["health_score"],
    )
    return jsonify({
        "ok": True,
        "profile": state["current_profile"],
        "insights": engine.generate_academic_insights(state["raw_profile"], None, None, None, None),
    })


@app.route("/api/preprocess", methods=["POST"])
def api_preprocess():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "Please upload a dataset or load sample data first."}), 400
    body = request.get_json(silent=True) or {}
    missing_strategy = body.get("missing_strategy", "median")
    categorical_strategy = body.get("categorical_strategy", "mode")
    drop_duplicates = bool(body.get("drop_duplicates", True))

    try:
        t0 = time.perf_counter()
        cleaned_df, audit = engine.clean_dataset(
            state["current_df"],
            missing_strategy=missing_strategy,
            categorical_strategy=categorical_strategy,
            drop_duplicates=drop_duplicates,
        )
        profile = engine.profile_dataset(cleaned_df)
        compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        state["current_df"] = cleaned_df
        state["current_profile"] = profile
        state["clean_audit"] = audit

        db_blob_ms = db.update_dataset_blob(
            state["dataset_id"],
            cleaned_df.to_csv(index=False).encode("utf-8"),
            "cleaned",
            profile["health_score"],
        )
        db_ms = round(db_blob_ms + db.log_pipeline_run(state["dataset_id"], "preprocess", compute_ms, audit), 3)

        insights = engine.generate_academic_insights(
            state["raw_profile"], audit, state.get("anomaly_report"), state.get("corr_report"), state.get("reg_report")
        )
        return jsonify({
            "ok": True,
            "audit": audit,
            "profile": profile,
            "insights": insights,
            "compute_ms": compute_ms,
            "db_write_ms": db_ms,
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/anomalies", methods=["POST"])
def api_anomalies():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "Please upload a dataset first."}), 400
    body = request.get_json(silent=True) or {}
    method = body.get("method", "iqr")
    z_threshold = float(body.get("z_threshold", 3.0))
    contamination = float(body.get("contamination", 0.05))
    remove_anomalies = bool(body.get("remove_anomalies", False))

    try:
        t0 = time.perf_counter()
        updated_df, report = engine.detect_anomalies(
            state["current_df"],
            method=method,
            z_threshold=z_threshold,
            contamination=contamination,
            remove_anomalies=remove_anomalies,
        )
        compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        if remove_anomalies:
            state["current_df"] = updated_df
            state["current_profile"] = engine.profile_dataset(updated_df)
            db.update_dataset_blob(
                state["dataset_id"],
                updated_df.to_csv(index=False).encode("utf-8"),
                "anomalies_removed",
                state["current_profile"]["health_score"],
            )

        state["anomaly_report"] = report
        db_ms = db.log_pipeline_run(
            state["dataset_id"],
            f"anomalies:{method}",
            compute_ms,
            {"anomalies_found": report["anomalies_found"], "removed": remove_anomalies},
        )
        insights = engine.generate_academic_insights(
            state["raw_profile"], state.get("clean_audit"), report, state.get("corr_report"), state.get("reg_report")
        )
        return jsonify({
            "ok": True,
            "report": report,
            "profile": state["current_profile"],
            "insights": insights,
            "compute_ms": compute_ms,
            "db_write_ms": db_ms,
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/normalize", methods=["POST"])
def api_normalize():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "Please upload a dataset first."}), 400
    body = request.get_json(silent=True) or {}
    method = body.get("method", "standard")
    columns = body.get("columns") or None
    apply_to_active = bool(body.get("apply_to_active", True))

    try:
        t0 = time.perf_counter()
        norm_df, report = engine.normalize_dataset(state["current_df"], method=method, columns=columns)
        compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        if apply_to_active:
            state["current_df"] = norm_df
            state["current_profile"] = engine.profile_dataset(norm_df)
            db.update_dataset_blob(
                state["dataset_id"],
                norm_df.to_csv(index=False).encode("utf-8"),
                f"normalized:{method}",
            )

        state["norm_report"] = report
        db_ms = db.log_pipeline_run(
            state["dataset_id"],
            f"normalize:{method}",
            compute_ms,
            {"columns_scaled": len(report["columns_scaled"]), "applied": apply_to_active},
        )
        return jsonify({
            "ok": True,
            "report": report,
            "profile": state["current_profile"],
            "compute_ms": compute_ms,
            "db_write_ms": db_ms,
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/correlation", methods=["POST"])
def api_correlation():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "Please upload a dataset first."}), 400
    body = request.get_json(silent=True) or {}
    method = body.get("method", "pearson")

    try:
        t0 = time.perf_counter()
        report = engine.compute_correlation(state["current_df"], method=method)
        compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        state["corr_report"] = report
        db_ms = db.log_pipeline_run(
            state["dataset_id"],
            f"correlation:{method}",
            compute_ms,
            {"features": len(report["columns"])},
        )
        return jsonify({"ok": True, "report": report, "compute_ms": compute_ms, "db_write_ms": db_ms})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/regression", methods=["POST"])
def api_regression():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "Please upload a dataset first."}), 400
    body = request.get_json(silent=True) or {}
    target_col = body.get("target_col")
    feature_cols = body.get("feature_cols") or []
    model_type = body.get("model_type", "linear")
    test_size = float(body.get("test_size", 0.2))

    try:
        t0 = time.perf_counter()
        model, report = engine.run_regression(
            state["current_df"],
            target_col=target_col,
            feature_cols=feature_cols,
            model_type=model_type,
            test_size=test_size,
        )
        compute_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        state["trained_model"] = model
        state["trained_features"] = report["feature_cols"]
        state["reg_report"] = report

        db_ms = db.save_model_benchmark(
            dataset_id=state["dataset_id"],
            model_type=model_type,
            target_col=target_col,
            features=report["feature_cols"],
            r2_score=report["r2_score"],
            adj_r2_score=report["adj_r2_score"],
            rmse=report["rmse"],
            mae=report["mae"],
            duration_ms=compute_ms,
        )
        insights = engine.generate_academic_insights(
            state["raw_profile"], state.get("clean_audit"), state.get("anomaly_report"), state.get("corr_report"), report
        )
        return jsonify({
            "ok": True,
            "report": report,
            "insights": insights,
            "compute_ms": compute_ms,
            "db_write_ms": db_ms,
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/predict", methods=["POST"])
def api_predict():
    state = _get_state()
    model = state.get("trained_model")
    features = state.get("trained_features") or []
    if model is None or not features:
        return jsonify({"ok": False, "error": "Train a regression model first to run predictions."}), 400

    body = request.get_json(silent=True) or {}
    values = body.get("values") or {}
    try:
        row = np.array([[float(values[f]) for f in features]], dtype=float)
        pred = float(model.predict(row)[0])
        return jsonify({
            "ok": True,
            "target_col": state["reg_report"]["target_col"],
            "prediction": round(pred, 4),
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/history", methods=["GET"])
def api_history():
    return jsonify({"ok": True, **db.get_dashboard_stats(limit=20)})


@app.route("/api/export/csv", methods=["GET"])
def api_export_csv():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "No dataset loaded to export."}), 400
    csv_str = state["current_df"].to_csv(index=False)
    base_name = os.path.splitext(state.get("filename", "dataset"))[0]
    return Response(
        csv_str,
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{base_name}_cleaned.csv"'},
    )


@app.route("/api/export/excel", methods=["GET"])
def api_export_excel():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "No dataset loaded to export."}), 400
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        state["current_df"].to_excel(writer, index=False, sheet_name="Cleaned_Data")
        if state.get("current_profile") and state["current_profile"].get("numeric_summary"):
            pd.DataFrame(state["current_profile"]["numeric_summary"]).to_excel(
                writer, index=False, sheet_name="Summary_Stats"
            )
    buf.seek(0)
    base_name = os.path.splitext(state.get("filename", "dataset"))[0]
    return send_file(
        buf,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"{base_name}_cleaned.xlsx",
    )


@app.route("/api/export/json", methods=["GET"])
def api_export_json():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "No dataset loaded to export."}), 400
    json_str = state["current_df"].to_json(orient="records", indent=2)
    base_name = os.path.splitext(state.get("filename", "dataset"))[0]
    return Response(
        json_str,
        mimetype="application/json",
        headers={"Content-Disposition": f'attachment; filename="{base_name}_cleaned.json"'},
    )


@app.route("/api/export/pdf", methods=["GET"])
def api_export_pdf():
    state = _get_state()
    if "current_df" not in state:
        return jsonify({"ok": False, "error": "No dataset loaded to generate PDF report."}), 400

    if state.get("corr_report") is None and len(state["current_profile"]["numeric_columns"]) >= 2:
        try:
            state["corr_report"] = engine.compute_correlation(state["current_df"], method="pearson")
        except Exception:
            pass

    insights = engine.generate_academic_insights(
        state["raw_profile"],
        state.get("clean_audit"),
        state.get("anomaly_report"),
        state.get("corr_report"),
        state.get("reg_report"),
    )
    pdf_bytes = generate_pdf_report(
        filename=state.get("filename", "dataset.csv"),
        raw_profile=state["raw_profile"],
        current_profile=state["current_profile"],
        clean_audit=state.get("clean_audit"),
        anomaly_report=state.get("anomaly_report"),
        norm_report=state.get("norm_report"),
        corr_report=state.get("corr_report"),
        reg_report=state.get("reg_report"),
        insights=insights,
    )
    base_name = os.path.splitext(state.get("filename", "dataset"))[0]
    return send_file(
        io.BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"{base_name}_ProductPulse_Report.pdf",
    )


_ensure_sample_csv()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
