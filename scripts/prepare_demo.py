"""Extract the public fictional demo profile for fast cold starts."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = root / "dataset/Life_Twin_AI_Complete_CSV"
tables = ["students", "goals", "daily_activities", "skill_history", "ml_features", "quiz_attempts"]
result = {}
for table in tables:
    with (source / f"{table}.csv").open(newline="") as stream:
        result[table] = [row for row in csv.DictReader(stream) if row["student_id"] == "1"]
destination = root / "dataset/processed/demo-student-1.json"
destination.parent.mkdir(exist_ok=True)
destination.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
