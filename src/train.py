"""Train three models, keep the best one.  Run: python -m src.train [your.csv]"""
import json, sys
from pathlib import Path
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier
from src.data import FEATURES, generate

ROOT = Path(__file__).resolve().parent.parent

def train(csv=None):
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "models").mkdir(exist_ok=True)
    df = pd.read_csv(csv) if csv else generate()
    df.to_csv(ROOT / "data" / "traffic.csv", index=False)
    Xtr, Xte, ytr, yte = train_test_split(df[FEATURES], df["label"], test_size=.25,
                                          stratify=df["label"], random_state=42)
    models = {
        "Random Forest": RandomForestClassifier(n_estimators=100, max_depth=14, random_state=42),
        "Decision Tree": DecisionTreeClassifier(max_depth=10, random_state=42),
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
    }
    scores, best = {}, None
    for name, m in models.items():
        pred = m.fit(Xtr, ytr).predict(Xte)
        scores[name] = {"accuracy": accuracy_score(yte, pred),
                        "f1": f1_score(yte, pred, average="macro")}
        print(f"{name:22s} acc={scores[name]['accuracy']:.4f} f1={scores[name]['f1']:.4f}")
        if best is None or scores[name]["f1"] > scores[best]["f1"]:
            best, best_pred = name, pred
    labels = sorted(df["label"].unique())
    imp = models["Random Forest"].feature_importances_
    metrics = {"best": best, "scores": scores, "labels": labels,
               "matrix": confusion_matrix(yte, best_pred, labels=labels).tolist(),
               "importance": dict(zip(FEATURES, imp.tolist())), "rows": len(df)}
    joblib.dump(models[best], ROOT / "models" / "model.joblib")
    (ROOT / "models" / "metrics.json").write_text(json.dumps(metrics, indent=2))
    return metrics

if __name__ == "__main__":
    train(sys.argv[1] if len(sys.argv) > 1 else None)
