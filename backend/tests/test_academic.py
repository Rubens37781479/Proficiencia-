from fastapi.testclient import TestClient

from app.catalog import AREAS
from app.main import app

client = TestClient(app)


def test_every_area_has_an_adaptive_path():
    for area in AREAS:
        for mode, size in (("breve", 5), ("foco", 8)):
            route = f"/api/areas/{area}"
            survey = client.get(route + "/questionnaire", params={"mode": mode}).json()
            assert len({q["id"] for q in survey["questions"]}) == size
            result = client.post(route + "/evaluations", json={"version": survey["version"], "answers": [
                {"id": q["id"], "value": 3} for q in survey["questions"]
            ]})
            assert result.status_code == 200
            assert all(row["score"] == 75 for row in result.json()["specialties"])


def test_academic_diagnostic_is_separate_and_requires_evidence():
    questionnaire = client.get("/api/academic/questionnaire", params={"discipline": "Matemática"}).json()
    assert len(questionnaire["questions"]) == 2
    assert all("correct" not in item for item in questionnaire["questions"])
    body = {"version": questionnaire["version"], "answers": [{"id": "mat-1", "value": 1}]}
    result = client.post("/api/academic/evaluations", json=body).json()
    assert result["correct"] == 1
    assert set(item["category"] for item in result["breakdown"]) == {"Evidências insuficientes"}
    body["answers"].append({"id": "mat-2", "value": 2})
    result = client.post("/api/academic/evaluations", json=body).json()
    assert result["correct"] == 2
    assert next(row for row in result["breakdown"] if row["discipline"] == "Matemática")["category"] == "Bom desempenho observado"
    body["answers"].append(body["answers"][0])
    assert client.post("/api/academic/evaluations", json=body).status_code == 422


def test_projection_uses_only_supplied_weights():
    result = client.post("/api/academic/projection", json={
        "grades": [{"score": 600, "weight": 1}, {"score": 800, "weight": 3}], "target": 780,
    }).json()
    assert result == {"current": 750, "gap": 30, "reason": None}
    missing = client.post("/api/academic/projection", json={
        "grades": [{"score": 600}, {"score": 800, "weight": 3}], "target": 780,
    }).json()
    assert missing["current"] is None
