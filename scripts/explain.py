"""Export held-out local and global explanations in model-output units."""
from pathlib import Path
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import shap
root=Path(__file__).resolve().parents[1]
base=root/"dataset/Life_Twin_AI_Complete_CSV"
f=pd.read_csv(base/"ml_features.csv").merge(pd.read_csv(base/"splits.csv"),on="student_id").query("split=='test'").sample(128,random_state=42)
f["work"]=(f.target_minutes-f.progress_minutes).clip(lower=0)
f["velocity"]=f.progress_minutes/f.observed_days
f["rate_estimate"]=f.work/f.velocity.clip(lower=1)
f["deadline_margin_days"] = f.remaining_days - f.rate_estimate
for name in ["achievement","duration"]:
    model=joblib.load(root/f"models/{name}.joblib")
    x=f[model.feature_names_in_]
    if name=="duration":
        import xgboost as xgb
        import numpy as np
        values=model.get_booster().predict(xgb.DMatrix(x),pred_contribs=True,iteration_range=(0,model.best_iteration+1))
        explanation=shap.Explanation(values=values[:,:-1],base_values=values[:,-1],data=x.values,feature_names=list(x))
    else:
        explanation=shap.TreeExplainer(model)(x)[:,:,1]
    for kind in ["waterfall","bar"]:
        plt.close("all")
        if kind=="bar": shap.plots.bar(explanation,show=False)
        else: shap.plots.waterfall(explanation[0],show=False)
        plt.savefig(root/f"reports/{name}-{kind}.png",bbox_inches="tight")
