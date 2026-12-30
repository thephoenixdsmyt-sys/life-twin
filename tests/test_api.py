from fastapi.testclient import TestClient
from backend.main import app
client=TestClient(app)
def test_recovery_capacity():
    assert client.post("/api/plan",json=dict(minutes=31,capacities=[10,20])).json()["shortfall"]==1
    schedule=client.post("/api/plan",json=dict(minutes=24,capacities=[10,20])).json()["minutes"]
    assert sum(schedule)==24 and schedule[0]<=10
def test_invalid_capacity():
    assert client.post("/api/plan",json=dict(minutes=10,capacities=[-1])).status_code==422
def test_inference():
    r=client.post("/api/forecast",json=dict(remaining_days=20,work=1800,velocity=90,observed_days=14,mean_sleep=7,task_completion_rate=.7))
    assert r.status_code==200 and 0<=r.json()["probability"]<=1 and r.json()["days"]>=0
def test_quiz_grading_and_validation():
    questions=client.get("/api/quizzes/Programming").json()
    assert len(questions)==3 and all("answer" not in q for q in questions)
    assert client.post("/api/quizzes/Programming/grade",json={"choices":[1,0,1]}).json()["score"]==3
    assert client.post("/api/quizzes/Programming/grade",json={"choices":[]}).status_code==422

def test_demo_routes_removed():
    for path in ("/api/demo", "/api/demo/insights", "/api/demo/activity-report.csv", "/api/lab"):
        assert client.get(path).status_code == 404
