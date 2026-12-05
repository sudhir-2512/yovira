from flask import Flask, request, jsonify
import joblib
import numpy as np
from pathlib import Path
import os

app = Flask(__name__)

MODEL_PATH = Path(__file__).parent / "trained_model" / "yoga_pose_model.joblib"
model = joblib.load(MODEL_PATH)

POSES = ["downdog", "goddess", "plank", "tree", "warrior2"]

@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json()

    if not data or "landmarks" not in data:
        return jsonify({"error": "Landmarks are required"}), 400

    landmarks = data["landmarks"]

    if len(landmarks) != 132:
        return jsonify({"error": "Expected 132 landmark values"}), 400

    features = np.array(landmarks, dtype=float).reshape(1, -1)
    prediction = model.predict(features)[0]

    probabilities = model.predict_proba(features)[0]
    confidence = float(np.max(probabilities))

    return jsonify({
        "pose": str(prediction),
        "confidence": confidence
    })

@app.route("/health")
def health():
    return jsonify({"status": "Yoga AI server is running"})

if __name__ == "__main__":
    app.run(
    host="0.0.0.0",
    port=int(os.environ.get("PORT", 5000)),
    debug=False
)