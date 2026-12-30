from pathlib import Path
from functools import lru_cache
import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel,Field
from ortools.sat.python import cp_model

ROOT=Path(__file__).resolve().parents[1]
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    for name in ("achievement", "duration"):
        if (ROOT / f"models/{name}.joblib").exists():
            artifact(name)
    yield

app=FastAPI(title="Life Twin AI",version="0.1",lifespan=lifespan)
class Scenario(BaseModel):
    remaining_days:int=Field(gt=0,le=3650)
    work:float=Field(ge=0,le=1e7)
    velocity:float=Field(gt=0,le=1440)
    observed_days:int=Field(gt=0,le=3650)
    mean_sleep:float=Field(ge=0,le=24)
    task_completion_rate:float=Field(ge=0,le=1)
@lru_cache()
def artifact(name):
    path=ROOT/f"models/{name}.joblib"
    if not path.exists(): raise HTTPException(503,"Training artifact unavailable")
    return joblib.load(path)
@app.post("/api/forecast")
def forecast(s:Scenario):
    if s.velocity+60*s.mean_sleep>1440: raise HTTPException(422,"Sleep and goal work exceed one day")
    frame=pd.DataFrame([{**s.model_dump(),"rate_estimate":s.work/max(s.velocity,1)}])
    frame["deadline_margin_days"] = frame.remaining_days - frame.rate_estimate
    duration = artifact("duration")
    rf=artifact("achievement")
    x=frame[rf.feature_names_in_]
    return dict(probability=float(rf.predict_proba(x)[0,1]),days=max(0,float(duration.predict(frame[duration.feature_names_in_])[0])))
class Plan(BaseModel):
    minutes:int=Field(gt=0,le=100000)
    capacities:list[int]=Field(min_length=1,max_length=366)
@app.post("/api/plan")
def plan(p:Plan):
    if any(c<0 or c>1440 for c in p.capacities): raise HTTPException(422,"Invalid daily capacity")
    if sum(p.capacities)<p.minutes: return dict(feasible=False,shortfall=p.minutes-sum(p.capacities))
    model=cp_model.CpModel()
    days=[model.new_int_var(0,c,f"day{i}") for i,c in enumerate(p.capacities)]
    peak=model.new_int_var(0,max(p.capacities),"peak")
    model.add(sum(days)==p.minutes)
    model.add_max_equality(peak,days)
    model.minimize(peak)
    solver=cp_model.CpSolver()
    solver.solve(model)
    return dict(feasible=True,minutes=[solver.value(v) for v in days])

from backend.learning import router as learning_router
app.include_router(learning_router)
from backend.coach import router as coach_router
app.include_router(coach_router)

from backend.journal_coach import router as journal_router
app.include_router(journal_router)
