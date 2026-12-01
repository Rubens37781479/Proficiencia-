from fastapi.testclient import TestClient

from app.catalog import AREAS
from app.academic import AREAS as ENEM_AREAS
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


def test_preparation_requires_five_areas_and_preserves_zero():
    route = "/api/academic/preparation"
    assert client.post(route, json={}).json()["current"] is None
    assert client.post(route, json={"scores": {"redacao": 0}}).json()["areas"][-1]["score"] == 0
    assert client.post(route, json={"scores": {"vocacional": 100}}).status_code == 422
    scores = {"matematica": 640, "natureza": 500, "linguagens": 620, "humanas": 690, "redacao": 650}
    result = client.post(route, json={"scores": scores, "target": 680}).json()
    assert result["method"] == "simple" and result["current"] == 620 and result["gap"] == 60
    assert client.post(route, json={"scores": scores, "target": 600}).json()["priorities"] == []


def test_preparation_uses_reference_for_matching_ies_course_and_campus(tmp_path, monkeypatch):
    import json
    from io import StringIO

    from scripts.import_institutions import import_catalog

    path = tmp_path / "courses.sqlite3"
    import_catalog(StringIO("CO_IES;NO_IES\n1;Instituição teste\n"),
                   StringIO("CO_IES;CO_CURSO;NO_CURSO;SG_UF;NO_MUNICIPIO;CO_LOCAL_OFERTA\n1;5;Direito;BA;Paulo Afonso;2\n"),
                   2025, path)
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(path))
    scores = {"matematica": 640, "natureza": 500, "linguagens": 620, "humanas": 690, "redacao": 650}
    weights = dict.fromkeys(scores, 1)
    weights["matematica"] = 5
    common = {"ies_code": "1", "course_code": "5", "edition": "2025", "shift": None,
              "competition_category": "Ampla", "process": "Teste", "source": "https://example.test/"}
    rows = [{**common, "campus_code": "9", "cutoff": 999},
            {**common, "campus_code": "2", "cutoff": 690, "enem_weights": weights, "minimum_scores": {"linguagens": 650}}]
    admissions = tmp_path / "references.json"
    admissions.write_text(json.dumps(rows), encoding="utf-8")
    monkeypatch.setenv("PROFICIENCIA_ADMISSIONS_FILE", str(admissions))
    offer = client.get("/api/institutions", params={"course": "Direito"}).json()["items"][0]
    result = client.post("/api/academic/preparation", json={"scores": scores, "offer_id": offer["id"]}).json()
    assert result["method"] == "weighted" and result["current"] == 628.89 and result["target"] == 690
    assert result["priorities"] == ["linguagens", "matematica"]
    assert len(result["references"]) == 1
    observed = dict.fromkeys(scores, 65)
    observed.update(matematica=60, humanas=20)
    integrated = client.post("/api/academic/preparation", json={
        "observed": observed, "offer_id": offer["id"], "goal_area": "direito", "goal_course": "Direito",
    }).json()
    assert integrated["method"] == "weighted" and integrated["reference"] == 0
    assert integrated["weight_basis"] == "official"
    assert integrated["study_areas"][0]["id"] == "matematica"
    assert "current" not in integrated


def test_objectives_change_only_preparation_weights():
    observed = dict.fromkeys(ENEM_AREAS, 40)
    body = {"observed": observed}
    route = "/api/academic/preparation"
    health = client.post(route, json={**body, "goal_area": "saude", "goal_course": "Medicina"}).json()
    law = client.post(route, json={**body, "goal_area": "direito", "goal_course": "Direito"}).json()
    assert health["weight_basis"] == law["weight_basis"] == "pedagogical"
    assert {row["id"] for row in health["study_areas"][:2]} == {"matematica", "natureza"}
    assert {row["id"] for row in law["study_areas"][:2]} == {"humanas", "redacao"}
    assert "ipu" not in health and "current" not in health
