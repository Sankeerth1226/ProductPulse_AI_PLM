"""Core Python Data Science & Statistical Engine for ProductPulse AI-PLM.

Implements real data ingestion, profiling, preprocessing, anomaly detection,
feature normalization, correlation analysis, regression modeling, and
academic insight synthesis using Pandas, NumPy, Scikit-learn, and SciPy.
"""
import io
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from scipy import stats
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.impute import KNNImputer
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler, RobustScaler, StandardScaler


def _safe_float(val: Any, digits: int = 4) -> Optional[float]:
    if val is None or (isinstance(val, float) and (np.isnan(val) or np.isinf(val))):
        return None
    try:
        f = float(val)
        if np.isnan(f) or np.isinf(f):
            return None
        return round(f, digits)
    except (TypeError, ValueError):
        return None


def load_dataset(file_bytes: bytes, filename: str) -> pd.DataFrame:
    """Load CSV or Excel dataset from bytes into a Pandas DataFrame."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    buf = io.BytesIO(file_bytes)
    if ext == "csv":
        df = pd.read_csv(buf)
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(buf, engine="openpyxl" if ext == "xlsx" else None)
    else:
        raise ValueError(f"Unsupported file format '.{ext}'. Please upload CSV or Excel (.xlsx/.xls).")

    if df.empty or len(df.columns) == 0:
        raise ValueError("Uploaded file is empty or contains no readable columns.")

    # Clean column whitespace
    df.columns = [str(c).strip() for c in df.columns]
    return df


def profile_dataset(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute comprehensive statistical profile and data health score."""
    n_rows, n_cols = int(df.shape[0]), int(df.shape[1])
    total_cells = max(1, n_rows * n_cols)
    missing_total = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum())

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = [c for c in df.columns if c not in numeric_cols]

    # Health score: penalizes missing ratio and duplicate ratio
    missing_ratio = missing_total / total_cells
    dup_ratio = duplicate_rows / max(1, n_rows)
    health_score = round(max(0.0, min(100.0, 100.0 * (1.0 - 2.2 * missing_ratio - 1.5 * dup_ratio))), 1)

    missing_by_col = []
    for col in df.columns:
        cnt = int(df[col].isna().sum())
        missing_by_col.append({
            "column": col,
            "dtype": str(df[col].dtype),
            "missing": cnt,
            "missing_pct": round(cnt / max(1, n_rows) * 100.0, 2),
            "unique": int(df[col].nunique(dropna=True)),
        })

    numeric_summary = []
    for col in numeric_cols:
        s = df[col].dropna()
        if len(s) == 0:
            continue
        numeric_summary.append({
            "column": col,
            "count": int(len(s)),
            "mean": _safe_float(s.mean(), 3),
            "median": _safe_float(s.median(), 3),
            "std": _safe_float(s.std(), 3),
            "min": _safe_float(s.min(), 3),
            "max": _safe_float(s.max(), 3),
            "skewness": _safe_float(stats.skew(s), 3) if len(s) > 2 else 0.0,
            "kurtosis": _safe_float(stats.kurtosis(s), 3) if len(s) > 3 else 0.0,
        })

    # Lifecycle stage distribution if a stage-like column exists
    stage_dist = None
    for candidate in df.columns:
        if "stage" in candidate.lower() or "phase" in candidate.lower() or "lifecycle" in candidate.lower():
            vc = df[candidate].fillna("Missing").value_counts()
            stage_dist = {
                "column": candidate,
                "labels": [str(k) for k in vc.index.tolist()],
                "counts": [int(v) for v in vc.values.tolist()],
            }
            break

    preview_df = df.head(20).replace({np.nan: None})
    preview_rows = preview_df.to_dict(orient="records")

    return {
        "rows": n_rows,
        "columns": n_cols,
        "column_names": df.columns.tolist(),
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "missing_total": missing_total,
        "missing_pct": round(missing_ratio * 100.0, 2),
        "duplicate_rows": duplicate_rows,
        "memory_kb": round(float(df.memory_usage(deep=True).sum()) / 1024.0, 2),
        "health_score": health_score,
        "missing_by_col": missing_by_col,
        "numeric_summary": numeric_summary,
        "stage_distribution": stage_dist,
        "preview": preview_rows,
    }


def clean_dataset(
    df: pd.DataFrame,
    missing_strategy: str = "median",
    categorical_strategy: str = "mode",
    drop_duplicates: bool = True,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Clean raw dataset by handling missing values and duplicate records."""
    cleaned = df.copy()
    rows_before = int(len(cleaned))
    missing_before = int(cleaned.isna().sum().sum())
    dups_before = int(cleaned.duplicated().sum())

    duplicates_removed = 0
    if drop_duplicates and dups_before > 0:
        cleaned = cleaned.drop_duplicates().reset_index(drop=True)
        duplicates_removed = rows_before - int(len(cleaned))

    numeric_cols = cleaned.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = [c for c in cleaned.columns if c not in numeric_cols]

    # Handle numerical missing values
    if missing_strategy == "drop":
        cleaned = cleaned.dropna(subset=numeric_cols).reset_index(drop=True)
    elif missing_strategy == "mean":
        for col in numeric_cols:
            if cleaned[col].isna().any():
                cleaned[col] = cleaned[col].fillna(cleaned[col].mean())
    elif missing_strategy == "median":
        for col in numeric_cols:
            if cleaned[col].isna().any():
                cleaned[col] = cleaned[col].fillna(cleaned[col].median())
    elif missing_strategy == "zero":
        for col in numeric_cols:
            if cleaned[col].isna().any():
                cleaned[col] = cleaned[col].fillna(0.0)
    elif missing_strategy == "knn":
        if numeric_cols and cleaned[numeric_cols].isna().any().any():
            imputer = KNNImputer(n_neighbors=min(5, max(1, len(cleaned) - 1)))
            cleaned[numeric_cols] = imputer.fit_transform(cleaned[numeric_cols])
    else:
        raise ValueError(f"Unknown missing_strategy: {missing_strategy}")

    # Handle categorical missing values
    if categorical_strategy == "drop":
        cleaned = cleaned.dropna(subset=categorical_cols).reset_index(drop=True)
    elif categorical_strategy == "mode":
        for col in categorical_cols:
            if cleaned[col].isna().any():
                mode_vals = cleaned[col].mode(dropna=True)
                fill_val = mode_vals.iloc[0] if len(mode_vals) > 0 else "Unknown"
                cleaned[col] = cleaned[col].fillna(fill_val)
    elif categorical_strategy == "unknown":
        for col in categorical_cols:
            if cleaned[col].isna().any():
                cleaned[col] = cleaned[col].fillna("Unknown")

    rows_after = int(len(cleaned))
    missing_after = int(cleaned.isna().sum().sum())

    audit = {
        "rows_before": rows_before,
        "rows_after": rows_after,
        "rows_dropped": rows_before - rows_after,
        "duplicates_removed": duplicates_removed,
        "missing_before": missing_before,
        "missing_after": missing_after,
        "missing_resolved": missing_before - missing_after,
        "missing_strategy": missing_strategy,
        "categorical_strategy": categorical_strategy,
    }
    return cleaned, audit


def detect_anomalies(
    df: pd.DataFrame,
    method: str = "iqr",
    z_threshold: float = 3.0,
    contamination: float = 0.05,
    remove_anomalies: bool = False,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Detect anomalies using IQR, Z-Score (SciPy), or Isolation Forest (Scikit-learn)."""
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if not numeric_cols:
        raise ValueError("No numeric columns available for anomaly detection.")

    work = df.copy()
    num_df = work[numeric_cols].copy()
    # Temporarily fill any residual NaNs with median strictly for detection calculation
    for col in numeric_cols:
        if num_df[col].isna().any():
            num_df[col] = num_df[col].fillna(num_df[col].median())

    per_col_counts: Dict[str, int] = {col: 0 for col in numeric_cols}
    row_reasons: Dict[int, List[str]] = {}
    anomaly_mask = np.zeros(len(work), dtype=bool)
    iso_scores: Optional[np.ndarray] = None

    if method == "iqr":
        for col in numeric_cols:
            q1 = num_df[col].quantile(0.25)
            q3 = num_df[col].quantile(0.75)
            iqr = q3 - q1
            if iqr == 0:
                continue
            low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr
            col_mask = (num_df[col] < low) | (num_df[col] > high)
            per_col_counts[col] = int(col_mask.sum())
            anomaly_mask |= col_mask.values
            for idx in np.where(col_mask.values)[0]:
                row_reasons.setdefault(int(idx), []).append(
                    f"{col}={round(float(num_df[col].iloc[idx]), 2)} (IQR [{round(float(low), 1)}, {round(float(high), 1)}])"
                )
    elif method == "zscore":
        for col in numeric_cols:
            std = num_df[col].std()
            if std == 0 or np.isnan(std):
                continue
            z_vals = np.abs(stats.zscore(num_df[col]))
            col_mask = z_vals > float(z_threshold)
            per_col_counts[col] = int(col_mask.sum())
            anomaly_mask |= col_mask
            for idx in np.where(col_mask)[0]:
                row_reasons.setdefault(int(idx), []).append(
                    f"{col}={round(float(num_df[col].iloc[idx]), 2)} (|z|={round(float(z_vals[idx]), 2)})"
                )
    elif method == "isolation_forest":
        cont = max(0.01, min(0.35, float(contamination)))
        scaler = StandardScaler()
        x_scaled = scaler.fit_transform(num_df.values)
        iso = IsolationForest(contamination=cont, random_state=42, n_estimators=150)
        preds = iso.fit_predict(x_scaled)
        iso_scores = iso.decision_function(x_scaled)
        anomaly_mask = preds == -1
        # Identify most extreme z-score feature per flagged row for explainability
        z_mat = np.abs(x_scaled)
        for idx in np.where(anomaly_mask)[0]:
            top_feat_idx = int(np.argmax(z_mat[idx]))
            top_col = numeric_cols[top_feat_idx]
            per_col_counts[top_col] += 1
            row_reasons.setdefault(int(idx), []).append(
                f"Multivariate outlier (score={round(float(iso_scores[idx]), 3)}, peak in {top_col})"
            )
    else:
        raise ValueError(f"Unknown anomaly detection method: {method}")

    flagged_indices = [int(i) for i in np.where(anomaly_mask)[0]]
    id_col = df.columns[0]
    flagged_records = []
    for idx in flagged_indices[:35]:
        rec = {
            "row_index": idx,
            "identifier": str(work[id_col].iloc[idx]),
            "reasons": "; ".join(row_reasons.get(idx, ["Anomaly detected"])),
        }
        for col in numeric_cols[:4]:
            rec[col] = _safe_float(work[col].iloc[idx], 2)
        flagged_records.append(rec)

    # Box-plot data for top 6 numeric columns (standardized preview or raw values)
    box_cols = numeric_cols[:6]
    box_data = []
    for col in box_cols:
        vals = num_df[col].dropna().tolist()
        box_data.append({"column": col, "values": [round(float(v), 3) for v in vals]})

    # 2D scatter payload for anomaly visualization (first 2 high-variance numeric columns)
    variances = num_df.var().sort_values(ascending=False)
    scatter_cols = variances.index.tolist()[:2]
    scatter_payload = None
    if len(scatter_cols) == 2:
        x_col, y_col = scatter_cols
        scatter_payload = {
            "x_col": x_col,
            "y_col": y_col,
            "normal_x": [round(float(v), 3) for v in num_df.loc[~anomaly_mask, x_col].tolist()],
            "normal_y": [round(float(v), 3) for v in num_df.loc[~anomaly_mask, y_col].tolist()],
            "anomaly_x": [round(float(v), 3) for v in num_df.loc[anomaly_mask, x_col].tolist()],
            "anomaly_y": [round(float(v), 3) for v in num_df.loc[anomaly_mask, y_col].tolist()],
        }

    result_df = work.loc[~anomaly_mask].reset_index(drop=True) if remove_anomalies else work

    report = {
        "method": method,
        "total_rows": int(len(work)),
        "anomalies_found": int(len(flagged_indices)),
        "anomaly_pct": round(len(flagged_indices) / max(1, len(work)) * 100.0, 2),
        "removed": bool(remove_anomalies),
        "rows_remaining": int(len(result_df)),
        "per_column_counts": per_col_counts,
        "flagged_records": flagged_records,
        "box_data": box_data,
        "scatter_payload": scatter_payload,
    }
    return result_df, report


def normalize_dataset(
    df: pd.DataFrame,
    method: str = "standard",
    columns: Optional[List[str]] = None,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Normalize numerical features using StandardScaler, MinMaxScaler, or RobustScaler."""
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    target_cols = [c for c in (columns or numeric_cols) if c in numeric_cols]
    if not target_cols:
        raise ValueError("No valid numeric columns selected for normalization.")

    normalized = df.copy()
    # Ensure no NaNs block scaling
    for col in target_cols:
        if normalized[col].isna().any():
            normalized[col] = normalized[col].fillna(normalized[col].median())

    before_stats = []
    for col in target_cols:
        s = normalized[col]
        before_stats.append({
            "column": col,
            "mean": _safe_float(s.mean(), 3),
            "std": _safe_float(s.std(), 3),
            "min": _safe_float(s.min(), 3),
            "max": _safe_float(s.max(), 3),
        })

    if method == "standard":
        scaler = StandardScaler()
        label = "StandardScaler (Z-Score: μ=0, σ=1)"
    elif method == "minmax":
        scaler = MinMaxScaler()
        label = "MinMaxScaler (Range [0, 1])"
    elif method == "robust":
        scaler = RobustScaler()
        label = "RobustScaler (Median & IQR)"
    else:
        raise ValueError(f"Unknown normalization method: {method}")

    sample_col = target_cols[0]
    raw_sample_vals = [round(float(v), 3) for v in normalized[sample_col].tolist()]

    normalized[target_cols] = scaler.fit_transform(normalized[target_cols].values)
    scaled_sample_vals = [round(float(v), 4) for v in normalized[sample_col].tolist()]

    after_stats = []
    for col in target_cols:
        s = normalized[col]
        after_stats.append({
            "column": col,
            "mean": _safe_float(s.mean(), 4),
            "std": _safe_float(s.std(), 4),
            "min": _safe_float(s.min(), 4),
            "max": _safe_float(s.max(), 4),
        })

    report = {
        "method": method,
        "method_label": label,
        "columns_scaled": target_cols,
        "before_stats": before_stats,
        "after_stats": after_stats,
        "comparison_column": sample_col,
        "raw_values": raw_sample_vals,
        "scaled_values": scaled_sample_vals,
    }
    return normalized, report


def compute_correlation(df: pd.DataFrame, method: str = "pearson") -> Dict[str, Any]:
    """Compute Pearson or Spearman correlation matrix and exact SciPy p-values."""
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    if len(numeric_cols) < 2:
        raise ValueError("At least 2 numeric columns are required for correlation analysis.")

    clean_num = df[numeric_cols].dropna()
    if len(clean_num) < 3:
        raise ValueError("Not enough complete numeric rows to compute correlation.")

    n = len(numeric_cols)
    corr_matrix = np.ones((n, n), dtype=float)
    pval_matrix = np.zeros((n, n), dtype=float)
    pairs = []

    for i in range(n):
        for j in range(i + 1, n):
            x = clean_num[numeric_cols[i]].values
            y = clean_num[numeric_cols[j]].values
            if np.std(x) == 0 or np.std(y) == 0:
                r, p = 0.0, 1.0
            elif method == "spearman":
                r, p = stats.spearmanr(x, y)
            else:
                r, p = stats.pearsonr(x, y)
            r = 0.0 if np.isnan(r) else float(r)
            p = 1.0 if np.isnan(p) else float(p)
            corr_matrix[i, j] = corr_matrix[j, i] = round(r, 4)
            pval_matrix[i, j] = pval_matrix[j, i] = round(p, 6)
            pairs.append({
                "feature_a": numeric_cols[i],
                "feature_b": numeric_cols[j],
                "correlation": round(r, 4),
                "p_value": round(p, 6),
                "significant": bool(p < 0.05),
                "strength": (
                    "Very Strong" if abs(r) >= 0.8 else
                    "Strong" if abs(r) >= 0.6 else
                    "Moderate" if abs(r) >= 0.35 else
                    "Weak"
                ),
                "direction": "Positive" if r >= 0 else "Negative",
            })

    pairs_sorted = sorted(pairs, key=lambda item: abs(item["correlation"]), reverse=True)

    return {
        "method": method,
        "columns": numeric_cols,
        "matrix": corr_matrix.tolist(),
        "p_values": pval_matrix.tolist(),
        "top_pairs": pairs_sorted[:10],
    }


def run_regression(
    df: pd.DataFrame,
    target_col: str,
    feature_cols: List[str],
    model_type: str = "linear",
    test_size: float = 0.2,
) -> Tuple[Any, Dict[str, Any]]:
    """Train and evaluate Linear, Ridge, or Random Forest regression model."""
    if target_col not in df.columns:
        raise ValueError(f"Target column '{target_col}' not found.")
    valid_features = [c for c in feature_cols if c in df.columns and c != target_col]
    if not valid_features:
        raise ValueError("Select at least one valid numeric feature column.")

    sub = df[valid_features + [target_col]].dropna()
    if len(sub) < 12:
        raise ValueError("At least 12 complete rows are required to train a regression model.")

    X = sub[valid_features].values.astype(float)
    y = sub[target_col].values.astype(float)

    test_frac = max(0.1, min(0.4, float(test_size)))
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=test_frac, random_state=42)

    if model_type == "linear":
        model = LinearRegression()
        model_label = "Multiple Linear Regression (OLS)"
    elif model_type == "ridge":
        model = Ridge(alpha=1.0)
        model_label = "Ridge Regression (L2 Regularized)"
    elif model_type == "random_forest":
        model = RandomForestRegressor(n_estimators=140, max_depth=10, random_state=42)
        model_label = "Random Forest Regressor"
    else:
        raise ValueError(f"Unknown model_type: {model_type}")

    model.fit(X_train, y_train)
    y_pred_test = model.predict(X_test)
    y_pred_all = model.predict(X)

    r2 = float(r2_score(y_test, y_pred_test))
    n_test, p_feat = len(y_test), len(valid_features)
    adj_r2 = 1.0 - (1.0 - r2) * (n_test - 1) / max(1, (n_test - p_feat - 1))
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred_test)))
    mae = float(mean_absolute_error(y_test, y_pred_test))

    non_zero = np.abs(y_test) > 1e-6
    mape = float(np.mean(np.abs((y_test[non_zero] - y_pred_test[non_zero]) / y_test[non_zero])) * 100.0) if np.any(non_zero) else 0.0

    residuals = (y_test - y_pred_test).tolist()
    shapiro_p = None
    if 3 <= len(residuals) <= 5000:
        try:
            _, sp = stats.shapiro(residuals)
            shapiro_p = round(float(sp), 5)
        except Exception:
            shapiro_p = None

    # Feature coefficients or importances + OLS p-values
    feature_stats = []
    equation_str = None
    if model_type in ("linear", "ridge"):
        coefs = model.coef_.tolist()
        intercept = float(model.intercept_)
        terms = [f"{intercept:.2f}"]
        # Compute approximate OLS standard errors and p-values
        p_vals = [None] * len(valid_features)
        try:
            X_design = np.column_stack([np.ones(len(X_train)), X_train])
            resid_tr = y_train - model.predict(X_train)
            dof = max(1, len(X_train) - X_design.shape[1])
            mse_tr = float(np.sum(resid_tr ** 2) / dof)
            cov = mse_tr * np.linalg.pinv(X_design.T @ X_design)
            se = np.sqrt(np.maximum(np.diag(cov)[1:], 1e-12))
            t_stats = np.array(coefs) / se
            p_vals = [round(float(2 * (1 - stats.t.cdf(abs(t), df=dof))), 5) for t in t_stats]
        except Exception:
            pass

        for idx, col in enumerate(valid_features):
            c_val = round(float(coefs[idx]), 4)
            sign = "+" if c_val >= 0 else "-"
            terms.append(f"{sign} {abs(c_val):.3f}·{col}")
            feature_stats.append({
                "feature": col,
                "weight": c_val,
                "abs_weight": round(abs(c_val), 4),
                "p_value": p_vals[idx],
                "metric_type": "Coefficient",
            })
        equation_str = f"{target_col} = " + " ".join(terms)
    else:
        importances = model.feature_importances_.tolist()
        for idx, col in enumerate(valid_features):
            imp = round(float(importances[idx]), 4)
            feature_stats.append({
                "feature": col,
                "weight": imp,
                "abs_weight": imp,
                "p_value": None,
                "metric_type": "Importance",
            })
        feature_stats.sort(key=lambda x: x["abs_weight"], reverse=True)
        equation_str = f"Random Forest Ensemble (140 trees) predicting {target_col}"

    feature_means = {col: round(float(sub[col].mean()), 3) for col in valid_features}

    report = {
        "model_type": model_type,
        "model_label": model_label,
        "target_col": target_col,
        "feature_cols": valid_features,
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "r2_score": round(r2, 4),
        "adj_r2_score": round(adj_r2, 4),
        "rmse": round(rmse, 3),
        "mae": round(mae, 3),
        "mape_pct": round(mape, 2),
        "shapiro_p_value": shapiro_p,
        "equation": equation_str,
        "feature_stats": feature_stats,
        "feature_means": feature_means,
        "actual_vs_predicted": {
            "actual": [round(float(v), 3) for v in y_test.tolist()],
            "predicted": [round(float(v), 3) for v in y_pred_test.tolist()],
            "residuals": [round(float(v), 3) for v in residuals],
        },
        "full_fit_r2": round(float(r2_score(y, y_pred_all)), 4),
    }
    return model, report


def generate_academic_insights(
    raw_profile: Optional[Dict[str, Any]],
    clean_audit: Optional[Dict[str, Any]],
    anomaly_report: Optional[Dict[str, Any]],
    corr_report: Optional[Dict[str, Any]],
    reg_report: Optional[Dict[str, Any]],
) -> List[Dict[str, str]]:
    """Generate dataset-grounded answers for AI-PLM Session 3 Higher Order Thinking Questions."""
    insights = []

    # Q1: How does data noise impact lifecycle prediction accuracy?
    if raw_profile and clean_audit:
        q1_ans = (
            f"Your raw dataset contained {raw_profile['missing_total']} missing cells and "
            f"{raw_profile['duplicate_rows']} duplicate rows (initial health: {raw_profile['health_score']}%). "
            f"Resolving {clean_audit['missing_resolved']} missing entries via '{clean_audit['missing_strategy']}' "
            f"and removing {clean_audit['duplicates_removed']} duplicates eliminates bias and variance inflation "
            f"that otherwise distort lifecycle demand and defect forecasts."
        )
    else:
        q1_ans = (
            "Missing entries, duplicate records, and sensor/reporting errors inject variance into parameter estimates, "
            "biasing lifecycle stage forecasts. Run Data Cleaning to quantify the exact noise removed from your dataset."
        )
    insights.append({
        "question": "1. How does data noise impact lifecycle prediction accuracy?",
        "answer": q1_ans,
    })

    # Q2: Why are normalized datasets important for model reliability?
    insights.append({
        "question": "2. Why are normalized datasets important for model reliability?",
        "answer": (
            "Product lifecycle variables span vastly different scales (e.g., R&D spend in tens of thousands vs. "
            "defect rates in single-digit percentages). Applying StandardScaler, MinMaxScaler, or RobustScaler "
            "prevents high-magnitude variables from dominating gradient updates, distance metrics (KNN/Isolation Forest), "
            "and L2 regularization penalties."
        ),
    })

    # Q3: How can regression help forecast future sales or defects?
    if reg_report:
        top_feat = reg_report["feature_stats"][0]["feature"] if reg_report["feature_stats"] else "key inputs"
        q3_ans = (
            f"Your {reg_report['model_label']} predicts '{reg_report['target_col']}' with test R² = {reg_report['r2_score']} "
            f"(RMSE = {reg_report['rmse']}, MAE = {reg_report['mae']}). By quantifying the marginal effect of "
            f"'{top_feat}' and related drivers, PLM teams can simulate what-if scenarios for pricing, R&D allocation, "
            f"or defect reduction before committing capital."
        )
    else:
        q3_ans = (
            "Regression models quantify the mathematical relationship between controllable PLM levers (R&D spend, "
            "marketing, unit cost, defect rate) and target outcomes (sales, revenue, warranty claims), enabling "
            "data-driven forecasting and what-if simulations."
        )
    insights.append({
        "question": "3. How can regression help forecast future sales or defects?",
        "answer": q3_ans,
    })

    # Q4: In what ways can outlier detection improve design quality?
    if anomaly_report:
        q4_ans = (
            f"Using {anomaly_report['method'].upper()}, ProductPulse flagged {anomaly_report['anomalies_found']} "
            f"anomalous records ({anomaly_report['anomaly_pct']}% of rows). Isolating extreme defect spikes, "
            f"warranty surges, or unit-cost excursions pinpoints manufacturing batch faults and design flaws early, "
            f"while preventing extreme outliers from skewing statistical models."
        )
    else:
        q4_ans = (
            "Outlier detection (IQR, Z-Score, Isolation Forest) flags sudden defect spikes, abnormal warranty claims, "
            "or cost excursions so engineering teams can investigate root causes and improve product design quality."
        )
    insights.append({
        "question": "4. In what ways can outlier detection improve design quality?",
        "answer": q4_ans,
    })

    return insights
