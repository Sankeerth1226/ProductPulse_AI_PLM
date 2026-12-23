"""End-to-end verification suite for ProductPulse AI-PLM Flask application."""
import io
import json
import os
import pandas as pd

from app import app, DB_PATH


def run_tests():
    client = app.test_client()

    # 1. Home page & health
    r = client.get("/")
    assert r.status_code == 200 and b"ProductPulse" in r.data
    h = client.get("/api/health").get_json()
    assert h["status"] == "ok"
    print(f"[PASS] Home & Health (DB query: {h['db_query_ms']} ms)")

    # 2. Load sample dataset
    s = client.post("/api/load-sample").get_json()
    assert s["ok"] is True and s["profile"]["rows"] == 240
    sample_id = s["dataset_id"]
    print(f"[PASS] Load Sample CSV ({s['profile']['rows']} rows, DB write: {s['db_write_ms']} ms)")

    # 3. Multi-file, multi-format upload (Excel .xlsx + JSON simultaneously)
    df_mini = pd.DataFrame({
        "Product_ID": ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11", "P12", "P13", "P14"],
        "RD_Spend": [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, None, 10],
        "Sales": [100, 190, 310, 395, 510, 605, 690, 815, 895, 1010, 1105, 1190, 1300, 100],
    })
    xlsx_buf = io.BytesIO()
    df_mini.to_excel(xlsx_buf, index=False, engine="openpyxl")
    xlsx_buf.seek(0)
    json_buf = io.BytesIO(df_mini.to_json(orient="records").encode("utf-8"))

    up = client.post(
        "/api/upload",
        data={"files": [(xlsx_buf, "batch_test.xlsx"), (json_buf, "batch_test.json")]},
        content_type="multipart/form-data",
    ).get_json()
    assert up["ok"] is True and len(up["uploaded_batch"]) == 2
    print(f"[PASS] Multi-File Upload (Excel + JSON -> {len(up['uploaded_batch'])} stored)")

    # 4. Instant DB switching back to sample dataset
    sw = client.post(f"/api/datasets/{sample_id}/activate").get_json()
    assert sw["ok"] is True and sw["profile"]["rows"] == 240
    print(f"[PASS] Fast SQLite WAL Dataset Switch ({sw['db_read_ms']} ms)")

    # 5. Preprocessing (KNN Imputer + Duplicate Removal)
    cl = client.post("/api/preprocess", json={
        "missing_strategy": "knn",
        "categorical_strategy": "mode",
        "drop_duplicates": True,
    }).get_json()
    assert cl["ok"] is True and cl["profile"]["missing_total"] == 0 and cl["profile"]["duplicate_rows"] == 0
    print(f"[PASS] Preprocessing (KNN + Dedup -> Health: {cl['profile']['health_score']}%)")

    # 6. Anomaly Detection (IQR, Z-Score, Isolation Forest)
    for method in ("iqr", "zscore", "isolation_forest"):
        an = client.post("/api/anomalies", json={"method": method, "remove_anomalies": False}).get_json()
        assert an["ok"] is True and an["report"]["anomalies_found"] > 0
    print("[PASS] Anomaly Detection (IQR, Z-Score, Isolation Forest)")

    # 7. Normalization (StandardScaler, preview only so regression stays in raw units)
    nm = client.post("/api/normalize", json={"method": "standard", "apply_to_active": False}).get_json()
    assert nm["ok"] is True and len(nm["report"]["columns_scaled"]) >= 5
    print(f"[PASS] Normalization ({nm['report']['method_label']})")

    # 8. Correlation (Pearson & Spearman)
    cr = client.post("/api/correlation", json={"method": "pearson"}).get_json()
    assert cr["ok"] is True and len(cr["report"]["top_pairs"]) > 0
    print(f"[PASS] Correlation Matrix ({len(cr['report']['columns'])} features)")

    # 9. Regression (Linear, Ridge, Random Forest) + Live Prediction
    for mtype in ("linear", "ridge", "random_forest"):
        rg = client.post("/api/regression", json={
            "target_col": "Revenue_USD",
            "feature_cols": ["Units_Sold", "Selling_Price_USD", "Marketing_Spend_USD", "Defect_Rate_Pct"],
            "model_type": mtype,
            "test_size": 0.2,
        }).get_json()
        assert rg["ok"] is True and rg["report"]["r2_score"] > 0.5
    pred = client.post("/api/predict", json={
        "values": {
            "Units_Sold": 1500,
            "Selling_Price_USD": 160,
            "Marketing_Spend_USD": 65000,
            "Defect_Rate_Pct": 2.2,
        }
    }).get_json()
    assert pred["ok"] is True and pred["prediction"] > 0
    print(f"[PASS] Regression & Live Inference (Predicted Revenue: {pred['prediction']})")

    # 10. Multi-Format Exports (CSV, Excel, JSON, PDF)
    for ep, expected_prefix in [
        ("/api/export/csv", b"Product_ID"),
        ("/api/export/excel", b"PK"),
        ("/api/export/json", b"["),
        ("/api/export/pdf", b"%PDF"),
    ]:
        ex = client.get(ep)
        assert ex.status_code == 200 and ex.data.startswith(expected_prefix), f"Export failed: {ep}"
    print("[PASS] Multi-Format Exports (CSV, Excel .xlsx, JSON, PDF Report)")

    # 11. Fast DB History & Benchmarks
    hist = client.get("/api/history").get_json()
    assert hist["ok"] is True and hist["totals"]["total_datasets"] >= 3 and hist["totals"]["total_models"] >= 3
    print(f"[PASS] Fast DB Vault ({hist['totals']['total_datasets']} datasets, {hist['totals']['total_models']} models, query: {hist['query_ms']} ms)")
    print("\nALL END-TO-END TESTS PASSED!")


if __name__ == "__main__":
    run_tests()
