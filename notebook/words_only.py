"""Trains the words-only model for the website, on Kaggle: attach the competition data, run it, and take browser_model.json from the output."""
import json, re, numpy as np, pandas as pd, time
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import f1_score, classification_report, confusion_matrix
raw = pd.read_csv([p for p in __import__("glob").glob("/kaggle/input/**/train.csv", recursive=True)][0])
out = {"rows": len(raw), "columns": {c: str(t) for c, t in raw.dtypes.items()}}
lab = raw["label"].values
out["label_counts"] = {int(k): int(v) for k, v in pd.Series(lab).value_counts().sort_index().items()}
num = raw.select_dtypes(include=[np.number, bool])
out["means_by_label"] = json.loads(num.groupby(raw["label"]).mean().round(4).to_json())
for c in raw.columns:
    if raw[c].nunique() <= 12 and c != "label":
        out.setdefault("share_by_label", {})[c] = json.loads(pd.crosstab(raw["label"], raw[c].astype(str), normalize="index").round(4).to_json(orient="index"))
out["median_length_by_label"] = {int(k): float(v) for k, v in raw["comment"].astype(str).str.len().groupby(raw["label"]).median().items()}
for name in ("best_sgd_score", "best_svc_score", "lgb_score", "tuned_score", "best_iter"):
    if name in globals(): out[name] = float(globals()[name])
try:
    p = (val_proba * best_scales).argmax(1) if tuned_score > lgb_score else val_proba.argmax(1)
    out["lgb_confusion"] = confusion_matrix(y_val, p).tolist(); out["lgb_report"] = classification_report(y_val, p, output_dict=True)
except Exception as e: out["lgb_error"] = repr(e)
def clean(t):
    t = str(t).lower(); t = re.sub(r"http\S+", " url ", t); t = re.sub(r"@\w+", " user ", t); t = re.sub(r"\d+", " num ", t); t = re.sub(r"[^a-z\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()
from sklearn.model_selection import train_test_split
tr, va = train_test_split(np.arange(len(lab)), test_size=0.2, random_state=42, stratify=lab)
txt = raw["comment"].map(clean).values
v = TfidfVectorizer(max_features=60000, ngram_range=(1, 2), sublinear_tf=True, min_df=5)
Xt, Xv = v.fit_transform(txt[tr]), v.transform(txt[va])
best = None
for a in (3e-6, 1e-5, 3e-5):
    m = SGDClassifier(loss="log_loss", penalty="l2", alpha=a, class_weight="balanced", random_state=42, max_iter=60, tol=1e-4, n_jobs=-1).fit(Xt, lab[tr])
    f = f1_score(lab[va], m.predict(Xv), average="macro"); print("text only", a, f)
    if best is None or f > best[0]: best = (f, a, m)
f, a, _ = best
m = LogisticRegression(C=2.0, class_weight="balanced", max_iter=300).fit(Xt, lab[tr]); f2 = f1_score(lab[va], m.predict(Xv), average="macro"); print("logreg text only", f2)
names = np.array(v.get_feature_names_out()); W = m.coef_; idf = v.idf_
out["text_only"] = {"sgd_macro_f1": float(f), "logreg_macro_f1": float(f2), "report": classification_report(lab[va], m.predict(Xv), output_dict=True)}
for keep in (4000, 8000, 16000, 30000):
    imp = np.abs(W).max(0) * np.sqrt(np.asarray(Xt.power(2).mean(0)).ravel()); k = np.argsort(-imp)[:keep]
    sm = LogisticRegression(C=2.0, class_weight="balanced", max_iter=300).fit(Xt[:, k], lab[tr]); s = f1_score(lab[va], sm.predict(Xv[:, k]), average="macro"); print("kept", keep, s)
    out["text_only"][f"kept_{keep}"] = float(s)
    if keep == 8000:
        q = np.abs(sm.coef_).max() / 127
        json.dump({"words": names[k].tolist(), "idf": [round(float(x), 3) for x in idf[k]], "weights": [[int(round(x / q)) for x in row] for row in sm.coef_], "scale": float(q), "bias": [round(float(b), 4) for b in sm.intercept_], "macro_f1": float(s), "classes": sm.classes_.tolist(),
                   "norm_note": "l2 norm over kept words only"}, open("/kaggle/working/browser_model.json", "w"))
        import scipy.sparse as sp
        from sklearn.preprocessing import normalize
        Xk, Vk = normalize(Xt[:, k]), normalize(Xv[:, k]); sn = LogisticRegression(C=2.0, class_weight="balanced", max_iter=300).fit(Xk, lab[tr]); s = f1_score(lab[va], sn.predict(Vk), average="macro"); q = np.abs(sn.coef_).max() / 127
        json.dump({"words": names[k].tolist(), "idf": [round(float(x), 3) for x in idf[k]], "weights": [[int(round(x / q)) for x in row] for row in sn.coef_], "scale": float(q), "bias": [round(float(b), 4) for b in sn.intercept_], "macro_f1": float(s), "classes": sn.classes_.tolist()}, open("/kaggle/working/browser_model.json", "w"))
        out["text_only"]["browser_model"] = float(s)
out["top_words"] = {int(c): names[np.argsort(-W[i])[:40]].tolist() for i, c in enumerate(m.classes_)}
json.dump(out, open("/kaggle/working/facts.json", "w"), indent=1); print(json.dumps(out)[:3000])
