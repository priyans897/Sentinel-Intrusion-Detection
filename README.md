# Smart Intrusion Detector
Cyber attack detection with machine learning (Flask + scikit-learn).

## Run
    python -m venv venv
    venv\Scripts\activate        # Linux/Mac: source venv/bin/activate
    pip install -r requirements.txt
    python -m src.train          # train models
    python app.py                # open http://127.0.0.1:5000

## Structure
    app.py            web server and API
    src/data.py       dataset generator
    src/train.py      training and comparison of 3 models
    src/detector.py   prediction and advice
    templates/        HTML
    static/           CSS and JavaScript
    data/, models/    created by training

## Attack classes
Normal, DoS, Probe (port scan), R2L (password attack), U2R (privilege escalation)

## Flow
Traffic features -> train/test split (75/25) -> Random Forest, Decision Tree,
Logistic Regression -> best macro F1 is saved -> Flask API -> dashboard

## Limitations (mention in viva)
- Data is synthetic, so accuracy is higher than on real traffic.
- The live monitor is a simulation; it does not capture packets.
- Future work: NSL-KDD / CICIDS2017 datasets, live capture, login system.

## Own data
`python -m src.train file.csv` needs the columns in FEATURES plus `label`.
