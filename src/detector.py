import json
import joblib
import pandas as pd
from src.data import FEATURES
from src.train import ROOT, train

ADVICE = {
    "Normal": ("Safe", "No action needed."),
    "DoS": ("Critical", "Rate-limit or block the source and enable DDoS protection."),
    "Probe": ("Medium", "Port scan suspected. Close unused ports and watch this IP."),
    "R2L": ("High", "Lock the account, reset passwords and enable 2FA."),
    "U2R": ("Critical", "Isolate the host and audit privileged accounts."),
}

class Detector:
    def __init__(self):
        if not (ROOT / "models" / "model.joblib").exists():
            train()
        self.model = joblib.load(ROOT / "models" / "model.joblib")
        self.metrics = json.loads((ROOT / "models" / "metrics.json").read_text())

    def predict(self, df):
        missing = [f for f in FEATURES if f not in df.columns]
        if missing:
            raise ValueError("Missing columns: " + ", ".join(missing))
        X = df[FEATURES].apply(pd.to_numeric, errors="raise")
        if X.isna().any().any():
            raise ValueError("Empty values found. Fill every field.")
        out = []
        for p in self.model.predict_proba(X):
            i = p.argmax()
            label = self.model.classes_[i]
            severity, action = ADVICE.get(label, ("Unknown", "Investigate manually."))
            out.append({"label": label, "confidence": round(float(p[i]) * 100, 1),
                        "severity": severity, "action": action})
        return out
