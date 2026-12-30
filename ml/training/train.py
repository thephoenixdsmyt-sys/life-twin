"""Train on the supplied student split, select on validation, report both held-out groups."""
from pathlib import Path
import argparse, json, time, joblib
import pandas as pd
import numpy as np
import optuna
from sklearn import metrics as m
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LinearRegression
from xgboost import XGBRegressor

root=Path(__file__).resolve().parents[2]
data=root/"dataset/Life_Twin_AI_Complete_CSV"
splits=pd.read_csv(data/"splits.csv").set_index("student_id").split
parser = argparse.ArgumentParser()
parser.add_argument("--achievement-only", action="store_true")
args = parser.parse_args()
report_path = root / "reports/models.json"
registry = json.loads(report_path.read_text()) if report_path.exists() else {}
def save(name, model, scores, inputs, start):
    joblib.dump(model,root/f"models/{name}.joblib")
    registry[name]=dict(metrics=scores,inputs=list(inputs),seconds=time.monotonic()-start)
    (root/"reports/models.json").write_text(json.dumps(registry,indent=2))
def regression(y,p):
    return dict(r2=m.r2_score(y,p),mae=m.mean_absolute_error(y,p),rmse=m.root_mean_squared_error(y,p))
f=pd.read_csv(data/"ml_features.csv").join(splits,on="student_id")
f["work"]=np.maximum(0,f.target_minutes-f.progress_minutes)
f["velocity"]=f.progress_minutes/f.observed_days
f["rate_estimate"]=f.work/f.velocity.clip(lower=1)
cols=["remaining_days","work","velocity","rate_estimate","observed_days","mean_sleep","task_completion_rate"]
groups=["train","validation","test"]
parts=[f[f.split==s] for s in groups]
start=time.monotonic()
# Compare the original forest with deadline-aware forests on validation students.
f["deadline_margin_days"] = f.remaining_days - f.rate_estimate
parts = [f[f.split == group] for group in groups]
train, validation, _ = parts
candidates = []
best_score = float("inf")
for leaf, features, feature_fraction in [(15, cols, "sqrt"), (5, cols, 1.0), (15, cols, 1.0), (35, cols, 1.0), (15, cols + ["deadline_margin_days"], "sqrt"),
                       (40, cols + ["deadline_margin_days"], "sqrt"), (80, cols + ["deadline_margin_days"], "sqrt")]:
    candidate = RandomForestClassifier(n_estimators=80, min_samples_leaf=leaf,
        max_features=feature_fraction, random_state=42, n_jobs=4).fit(train[features], train.label_achieved)
    probabilities = candidate.predict_proba(validation[features])[:, 1]
    score = m.brier_score_loss(validation.label_achieved, probabilities)
    candidates.append(dict(min_samples_leaf=leaf, max_features=feature_fraction, features=features, validation_brier=score))
    if score < best_score:
        best_score, rf, selected = score, candidate, features
(root / "reports/achievement-tuning.json").write_text(json.dumps(candidates, indent=2))
scores={}
for group,p in zip(groups[1:],parts[1:]):
    y=p.label_achieved
    prob=rf.predict_proba(p[selected])[:,1]
    pred=prob>=.5
    scores[group]=dict(accuracy=m.accuracy_score(y,pred),precision=m.precision_score(y,pred),recall=m.recall_score(y,pred),f1=m.f1_score(y,pred),auc=m.roc_auc_score(y,prob),brier=m.brier_score_loss(y,prob),confusion=m.confusion_matrix(y,pred).tolist())
save("achievement",rf,scores,selected,start)
if args.achievement_only:
    raise SystemExit(0)
parts=[p.dropna(subset=["label_remaining_completion_days"]).query("label_remaining_completion_days >= 0") for p in parts]
target="label_remaining_completion_days"
a,b,c=parts
def fitx(params):
    return XGBRegressor(**params,n_estimators=450,early_stopping_rounds=20,n_jobs=4,random_state=42).fit(a[cols],a[target],eval_set=[(b[cols],b[target])],verbose=False)
def objective(t):
    model=fitx(dict(max_depth=t.suggest_int("max_depth",2,7),learning_rate=t.suggest_float("learning_rate",.02,.2,log=True),min_child_weight=t.suggest_int("min_child_weight",2,20),subsample=t.suggest_float("subsample",.65,1),colsample_bytree=t.suggest_float("colsample_bytree",.65,1),reg_lambda=t.suggest_float("reg_lambda",.2,8)))
    return m.mean_squared_error(b[target],model.predict(b[cols]))
start=time.monotonic()
study=optuna.create_study(sampler=optuna.samplers.TPESampler(seed=42))
study.optimize(objective,n_trials=10)
for name,model in [("duration",fitx(study.best_params)),("linear",LinearRegression().fit(a[cols],a[target]))]:
    save(name,model,{s:regression(p[target],model.predict(p[cols])) for s,p in zip(groups[1:],parts[1:])},cols,start)
d=pd.read_csv(data/"daily_activities.csv",usecols=["student_id","study_minutes","coding_minutes","sleep_hours","exercise_minutes"])
profiles=d.groupby("student_id").mean().join(splits)
cols=list(d.columns.drop("student_id"))
a,b,c=[profiles[profiles.split==s][cols] for s in groups]
start=time.monotonic()
candidates=[make_pipeline(StandardScaler(),KMeans(n_clusters=k,n_init=10,random_state=42)).fit(a) for k in range(2,7)]
cluster=max(candidates,key=lambda model:m.silhouette_score(model[0].transform(b),model.predict(b)))
save("activity_clusters",cluster,{s:m.silhouette_score(cluster[0].transform(p),cluster.predict(p)) for s,p in zip(groups[1:],[b,c])},cols,start)
start=time.monotonic()
cols=["study_minutes","sleep_hours"]
expected=d.groupby("student_id")[cols].transform(lambda x:x.shift().rolling(14,min_periods=14).mean())
delta=(d[cols]-expected).dropna()
train=delta.loc[d.loc[delta.index,"student_id"].map(splits)=="train"]
iso=IsolationForest(n_estimators=100,random_state=42,n_jobs=4).fit(train.sample(min(100000,len(train)),random_state=42))
events=pd.read_csv(data/"anomaly_examples.csv").join(splits,on="student_id")
scores={}
for s in groups[1:]:
    p=events[events.split==s]
    x=pd.DataFrame({k:p["scenario_"+k]-p["baseline_"+k] for k in cols})
    scores[s]=dict(auc=m.roc_auc_score(p.injected_label,-iso.score_samples(x)))
save("activity_anomalies",iso,scores,cols,start)

