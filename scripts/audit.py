"""Audit supplied synthetic tables without modifying the originals."""
import csv
import json
import hashlib
from collections import Counter
from pathlib import Path
from datetime import date

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "dataset/Life_Twin_AI_Complete_CSV"
def records(name):
    with (DATA / name).open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)

def audit():
    students = {r["student_id"] for r in records("students.csv")}
    goals = {r["goal_id"]: r["student_id"] for r in records("goals.csv")}
    result = {}
    for path in sorted(DATA.glob("*.csv")):
        counts = Counter()
        missing = Counter()
        seen = set()
        dates = {}
        columns = []
        for r in records(path.name):
            if not columns:
                columns = list(r)
            counts["rows"] += 1
            missing.update(k for k,v in r.items() if v in ("",None))
            digest = hashlib.blake2b(repr(tuple(r.values())).encode(),digest_size=16).digest()
            counts["duplicate_rows"] += digest in seen
            seen.add(digest)
            if "student_id" in r:
                counts["unknown_student"] += r["student_id"] not in students
            if "goal_id" in r:
                counts["incorrect_goal_owner"] += goals.get(r["goal_id"]) != r["student_id"]
            if "date" in r:
                try:
                    day = date.fromisoformat(r["date"])
                except ValueError:
                    counts["invalid_date"] += 1
                    continue
                if path.name == "daily_activities.csv":
                    key = r["student_id"]
                    if key in dates:
                        counts["nonconsecutive_days"] += (day-dates[key]).days != 1
                    dates[key] = day
                    minutes = sum(float(v) for k,v in r.items() if k.endswith("_minutes"))
                    counts["over_24h_excluding_screen"] += minutes + float(r["sleep_hours"])*60 > 1440
            if path.name == "ml_features.csv":
                counts["achievement_" + r["label_achieved"]] += 1
        result[path.name] = dict(columns=columns,missing=dict(missing),**counts)
    (ROOT/"reports/dataset-audit.json").write_text(json.dumps(result,indent=2))

if __name__ == "__main__":
    audit()
