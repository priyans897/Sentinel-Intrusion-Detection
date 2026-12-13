"""Synthetic network-traffic data (NSL-KDD style classes)."""
import numpy as np
import pandas as pd

FEATURES = ["duration", "protocol", "src_bytes", "dst_bytes", "conn_count",
            "serror_rate", "failed_logins", "unique_ports", "root_access"]
PROTOCOLS = {0: "TCP", 1: "UDP", 2: "ICMP"}
# mean of: duration, src_bytes, dst_bytes, conn_count, serror_rate, failed_logins, unique_ports, root_access
PROFILES = {
    "Normal": (30, 1500, 4000, 10, .03, .1, 2, .02),
    "DoS":    (2, 800, 100, 300, .80, 0, 2, 0),
    "Probe":  (3, 100, 100, 100, .35, 0, 45, 0),
    "R2L":    (20, 600, 900, 6, .05, 4, 2, .05),
    "U2R":    (90, 2500, 3000, 3, .02, 1, 2, 2),
}

def sample(label, n, rng):
    d, sb, db, cc, se, fl, up, ra = PROFILES[label]
    spread = lambda m: (m * rng.lognormal(0, .7, n)).round()
    return pd.DataFrame({
        "duration": spread(d),
        "protocol": rng.integers(0, 3, n) if label in ("DoS", "Probe") else rng.integers(0, 2, n),
        "src_bytes": spread(sb),
        "dst_bytes": spread(db),
        "conn_count": rng.poisson(cc, n),
        "serror_rate": np.clip(rng.normal(se, .12, n), 0, 1).round(2),
        "failed_logins": rng.poisson(fl, n),
        "unique_ports": np.maximum(1, rng.poisson(up, n)),
        "root_access": rng.poisson(ra, n),
        "label": label,
    })

def generate(n=6000, seed=42):
    rng = np.random.default_rng(seed)
    share = {"Normal": .45, "DoS": .25, "Probe": .15, "R2L": .10, "U2R": .05}
    df = pd.concat([sample(k, int(n * v), rng) for k, v in share.items()])
    return df.sample(frac=1, random_state=seed).reset_index(drop=True)
