"""Generate a realistic messy Product Lifecycle Management (PLM) sample dataset
for AI-PLM Session 3: Data Preprocessing & Statistical Insights."""
import os
import numpy as np
import pandas as pd


def generate_plm_dataset(output_path: str, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    n_base = 232

    stages = ["Introduction", "Growth", "Maturity", "Decline"]
    stage_probs = [0.20, 0.32, 0.30, 0.18]
    categories = ["Smart Wearables", "IoT Sensors", "EV Components", "Industrial Robotics", "Edge AI Modules"]

    rows = []
    for i in range(1, n_base + 1):
        stage = rng.choice(stages, p=stage_probs)
        category = rng.choice(categories)

        if stage == "Introduction":
            month_idx = int(rng.integers(1, 10))
            rd_spend = rng.normal(85000, 14000)
            marketing = rng.normal(42000, 9000)
            unit_cost = rng.normal(145, 20)
            price = unit_cost * rng.uniform(1.45, 1.85)
            defect_rate = np.clip(rng.normal(4.8, 1.1), 0.8, 12.0)
            units_sold = max(120, int(0.012 * marketing + 0.004 * rd_spend - 35 * defect_rate + rng.normal(450, 120)))
            csat = np.clip(rng.normal(3.9, 0.45), 1.5, 5.0)
        elif stage == "Growth":
            month_idx = int(rng.integers(10, 26))
            rd_spend = rng.normal(62000, 11000)
            marketing = rng.normal(78000, 15000)
            unit_cost = rng.normal(112, 16)
            price = unit_cost * rng.uniform(1.55, 1.95)
            defect_rate = np.clip(rng.normal(2.6, 0.7), 0.4, 8.0)
            units_sold = max(400, int(0.024 * marketing + 0.008 * rd_spend - 60 * defect_rate + rng.normal(1250, 210)))
            csat = np.clip(rng.normal(4.4, 0.32), 2.0, 5.0)
        elif stage == "Maturity":
            month_idx = int(rng.integers(26, 48))
            rd_spend = rng.normal(34000, 8000)
            marketing = rng.normal(54000, 12000)
            unit_cost = rng.normal(88, 12)
            price = unit_cost * rng.uniform(1.35, 1.65)
            defect_rate = np.clip(rng.normal(1.9, 0.55), 0.3, 6.0)
            units_sold = max(500, int(0.021 * marketing + 0.006 * rd_spend - 55 * defect_rate + rng.normal(1650, 240)))
            csat = np.clip(rng.normal(4.2, 0.35), 2.0, 5.0)
        else:  # Decline
            month_idx = int(rng.integers(48, 72))
            rd_spend = rng.normal(15000, 5000)
            marketing = rng.normal(20000, 6000)
            unit_cost = rng.normal(96, 14)
            price = unit_cost * rng.uniform(1.15, 1.40)
            defect_rate = np.clip(rng.normal(3.9, 1.0), 0.7, 10.0)
            units_sold = max(80, int(0.015 * marketing + 0.004 * rd_spend - 45 * defect_rate + rng.normal(520, 140)))
            csat = np.clip(rng.normal(3.4, 0.48), 1.2, 5.0)

        rd_spend = max(5000.0, round(float(rd_spend), 2))
        marketing = max(4000.0, round(float(marketing), 2))
        unit_cost = max(25.0, round(float(unit_cost), 2))
        price = round(float(price), 2)
        defect_rate = round(float(defect_rate), 2)
        warranty_claims = max(0, int(round(units_sold * (defect_rate / 100.0) * rng.uniform(0.65, 1.15))))
        revenue = round(units_sold * price, 2)
        csat = round(float(csat), 2)

        rows.append({
            "Product_ID": f"PLM-{1000 + i}",
            "Product_Name": f"{category.split()[0]}-Core X{i % 12 + 1}",
            "Category": category,
            "Lifecycle_Stage": stage,
            "Month_Index": month_idx,
            "RD_Spend_USD": rd_spend,
            "Marketing_Spend_USD": marketing,
            "Unit_Cost_USD": unit_cost,
            "Selling_Price_USD": price,
            "Units_Sold": units_sold,
            "Revenue_USD": revenue,
            "Defect_Rate_Pct": defect_rate,
            "Warranty_Claims": warranty_claims,
            "Customer_Satisfaction": csat,
        })

    df = pd.DataFrame(rows)

    # Inject realistic anomalies (7 extreme records for Session 3 outlier detection)
    anomaly_specs = [
        (12, "Defect_Rate_Pct", 24.5),
        (41, "Warranty_Claims", 680),
        (78, "Units_Sold", 9400),
        (109, "Unit_Cost_USD", 540.0),
        (146, "RD_Spend_USD", 310000.0),
        (182, "Selling_Price_USD", 890.0),
        (210, "Customer_Satisfaction", 0.4),
    ]
    for idx, col, val in anomaly_specs:
        df.loc[idx, col] = val
        if col == "Units_Sold":
            df.loc[idx, "Revenue_USD"] = round(val * df.loc[idx, "Selling_Price_USD"], 2)

    # Inject realistic missing values (18 missing cells across numeric & categorical columns)
    missing_coords = [
        (5, "RD_Spend_USD"), (19, "Marketing_Spend_USD"), (27, "Defect_Rate_Pct"),
        (33, "Customer_Satisfaction"), (52, "Unit_Cost_USD"), (64, "Lifecycle_Stage"),
        (71, "Units_Sold"), (88, "RD_Spend_USD"), (95, "Warranty_Claims"),
        (114, "Selling_Price_USD"), (129, "Customer_Satisfaction"), (141, "Category"),
        (158, "Marketing_Spend_USD"), (167, "Defect_Rate_Pct"), (179, "Unit_Cost_USD"),
        (193, "Revenue_USD"), (204, "Customer_Satisfaction"), (221, "Defect_Rate_Pct"),
    ]
    for idx, col in missing_coords:
        df.loc[idx, col] = np.nan

    # Inject 8 exact duplicate rows
    dup_rows = df.iloc[[3, 17, 45, 82, 118, 150, 189, 215]].copy()
    df = pd.concat([df, dup_rows], ignore_index=True)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    df.to_csv(output_path, index=False)
    return df


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(__file__), "product_lifecycle_sample.csv")
    df = generate_plm_dataset(out)
    print(f"Generated {len(df)} rows -> {out}")
