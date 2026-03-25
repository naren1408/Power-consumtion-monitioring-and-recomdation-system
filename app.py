from flask import Flask, render_template, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor, IsolationForest
import os
from datetime import datetime

app = Flask(__name__, 
            static_folder="frontend/dist", 
            template_folder="frontend/dist",
            static_url_path="")
CORS(app)

# Get the directory where this script is located
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ---------------- LOAD DATA ----------------
csv_path = os.path.join(BASE_DIR, "power_consumption_dataset.csv")
df = pd.read_csv(csv_path, parse_dates=["timestamp"])
df = df.sort_values(["household_id", "timestamp"]).reset_index(drop=True)

# ---------------- FEATURE ENGINEERING ----------------
df["consumption_lag_1"] = df.groupby("household_id")["consumption_kwh"].shift(1)
df["target"] = df.groupby("household_id")["consumption_kwh"].shift(-1)

df = df.dropna()

# ---------------- MODEL ----------------
features = [
    "consumption_kwh",
    "consumption_lag_1",
    "appliance_count",
    "base_usage",
    "ac_factor"
]

X = df[features]
y = df["target"]

model = RandomForestRegressor(n_estimators=150, max_depth=12, random_state=42)
model.fit(X, y)

df["predicted_next"] = model.predict(X)

# ---------------- ANOMALY ----------------
iso = IsolationForest(contamination=0.03, random_state=42)
df["is_anomaly"] = iso.fit_predict(df[["consumption_kwh"]]) == -1

# ---------------- RECOMMENDATIONS ----------------
def get_recommendation(row):
    recs = []

    if row["predicted_next"] > row["consumption_kwh"] * 1.4:
        recs.append("Reduce heavy appliances")

    if row["appliance_count"] > 7:
        recs.append("Unplug unused devices")

    if row["is_anomaly"]:
        recs.append("Check abnormal usage")

    if not recs:
        recs.append("Normal usage")

    return " | ".join(recs)

df["recommendations"] = df.apply(get_recommendation, axis=1)

# Convert boolean to proper JSON-serializable format
df["is_anomaly"] = df["is_anomaly"].astype(bool)

# Convert timestamp to string for JSON serialization
df["timestamp"] = df["timestamp"].astype(str)

# Get last 100 records as default
df_display = df.tail(100).copy()

# Get 40 anomalies and 60 normal predictions
anomalies = df[df["is_anomaly"] == True].tail(40)
normals = df[df["is_anomaly"] == False].tail(60)

# Combine and sort by timestamp
combined_data = pd.concat([anomalies, normals]).sort_values("timestamp").reset_index(drop=True)

# Calculate statistics from combined data
avg_consumption = combined_data["consumption_kwh"].mean()
max_consumption = combined_data["consumption_kwh"].max()
anomaly_count = combined_data["is_anomaly"].sum()
total_predictions = len(combined_data)

# ---------------- ROUTES ----------------
@app.route("/")
def home():
    return render_template("index.html")

@app.route("/api/data")
def get_data():
    """API endpoint to get a random sample of anomalies and normal predictions"""
    anomalies_pool = df[df["is_anomaly"] == True]
    normals_pool = df[df["is_anomaly"] == False]
    
    # Get random 40 anomalies and 60 normal predictions (or less if pool is smaller)
    anomalies = anomalies_pool.sample(n=min(40, len(anomalies_pool)))
    normals = normals_pool.sample(n=min(60, len(normals_pool)))
    
    # Combine and sort by timestamp to form a realistic time series segment
    combined = pd.concat([anomalies, normals]).sort_values("timestamp").reset_index(drop=True)
    
    data = combined.to_dict(orient="records")
    
    # Calculate stats for the current sample
    current_avg = combined["consumption_kwh"].mean()
    current_max = combined["consumption_kwh"].max()
    current_anomaly = combined["is_anomaly"].sum()
    
    # Find peak timestamp in the sample
    peak_row = combined.loc[combined["consumption_kwh"].idxmax()] if not combined.empty else None
    peak_time = peak_row["timestamp"].split(' ')[1] if peak_row is not None else "N/A"
    
    # Global average for comparison (trend)
    global_avg = df["consumption_kwh"].mean()
    avg_diff = ((current_avg - global_avg) / global_avg) * 100 if global_avg > 0 else 0
    
    stats = {
        "avg_consumption": float(current_avg) if not pd.isna(current_avg) else 0.0,
        "avg_trend": f"{'+' if avg_diff >= 0 else ''}{avg_diff:.1f}% vs global avg",
        "max_consumption": float(current_max) if not pd.isna(current_max) else 0.0,
        "peak_time": f"Peak at {peak_time}",
        "anomaly_count": int(current_anomaly),
        "total_predictions": len(combined)
    }
    return jsonify({"data": data, "stats": stats})

# ---------------- RUN ----------------
if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=10000)
