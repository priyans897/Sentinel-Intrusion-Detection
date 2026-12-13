import pandas as pd
from flask import Flask, jsonify, render_template, request
from src.data import FEATURES, PROTOCOLS, generate
from src.detector import Detector

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
detector = Detector()

@app.get("/")
def home():
    return render_template("index.html")

@app.get("/api/metrics")
def metrics():
    return jsonify(detector.metrics)

@app.post("/api/predict")
def predict():
    try:
        row = request.get_json(force=True)
        return jsonify(detector.predict(pd.DataFrame([row]))[0])
    except Exception as e:
        return jsonify(error=str(e)), 400

@app.post("/api/batch")
def batch():
    try:
        df = pd.read_csv(request.files["file"]).head(500)
        return jsonify(detector.predict(df))
    except Exception as e:
        return jsonify(error=str(e)), 400

@app.get("/api/simulate")
def simulate():
    """One random packet from simulated traffic (not real network capture)."""
    row = generate(200, seed=None).sample(1)
    result = detector.predict(row)[0]
    result["features"] = {f: float(row.iloc[0][f]) for f in FEATURES}
    result["protocol"] = PROTOCOLS[int(row.iloc[0]["protocol"])]
    return jsonify(result)

if __name__ == "__main__":
    app.run(port=5000)
