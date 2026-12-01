from collections import Counter

from fastapi.testclient import TestClient

from app.integrated import IPU_WEIGHTS, academic_result, build_form, priority_rows
from app.main import app

client = TestClient(app)


def test_integrated_form_has_balanced_questions_and_no_answers_exposed():
    response = client.get("/api/questionnaire")
    assert response.headers["Cache-Control"] == "no-store"
    survey = response.json()
    assert survey["version"] == "geral-5" and len(survey["questions"]) == 60
    assert Counter(q["category"] for q in survey["questions"]) == {
        "Interesses profissionais": 30, "Conhecimentos acadêmicos": 25, "Hábitos e dificuldades": 5,
    }
    assert len({q["id"] for q in survey["questions"]}) == 60
    assert not any({"correct", "explanation", "expected"} & q.keys() for q in survey["questions"])
    interests, items, _ = build_form(survey["form"])
    assert set(Counter(q.areas[0] for q in interests).values()) == {2, 3}
    assert min(Counter(area for q in interests for area in q.areas).values()) >= 3
    assert min(Counter(letter for q in interests for letter in q.dimensions).values()) >= 9
    assert set(Counter(q.area for q in items).values()) == {5}
    assert all(len(q.choices) == 4 and 0 <= q.correct < len(q.choices) for q in items)
    assert survey == client.get("/api/questionnaire", params={"form": survey["form"]}).json()
    other = client.get("/api/questionnaire", params={"form": "30-5-5-0000000000000000"}).json()
    variant = client.get("/api/questionnaire", params={"form": "30-5-5-0000000000000001"}).json()
    assert {q["id"] for q in other["questions"]} != {q["id"] for q in variant["questions"]}


def test_academic_performance_does_not_change_affinity_and_unknown_is_not_a_wrong_answer():
    form = "30-5-5-0000000000000001"
    interests, items, public = build_form(form)
    vocational = [{"id": q.id, "value": 4 if "saude" in q.areas else 0} for q in interests]
    low = [{"id": q.id, "value": (q.correct + 1) % 4} for q in items]
    good = [{"id": q.id, "value": q.correct} for q in items]

    def submit(answers):
        response = client.post("/api/evaluations", json={"version": "geral-5", "form": form, "answers": answers})
        assert response.status_code == 200, response.text
        return response.json()

    first = submit(vocational + low + [{"id": "h5-1", "value": 0}])
    second = submit(vocational + good)
    assert first["recommendations"] == second["recommendations"]
    assert first["recommendations"][0]["id"] == "saude"
    assert first["academic"]["ipu"] == 0 and second["academic"]["ipu"] == 100
    assert first["academic"]["answered"] == 25 and first["total"] == len(public)
    assert first["academic"]["declared"] == "Matemática e suas Tecnologias"
    assert all(row["classification"] == "Prioridade alta" for row in first["academic"]["areas"])

    partial_items = [q for q in items if q.area in {"matematica", "humanas", "redacao"}]
    partial = submit([{"id": q.id, "value": q.correct} for q in partial_items])
    assert partial["academic"]["status"] == "partial" and partial["academic"]["ipu"] == 100
    insufficient = submit([{"id": items[0].id, "value": 4}, {"id": items[1].id, "value": items[1].correct}])
    assert insufficient["academic"]["answered"] == 1
    assert insufficient["academic"]["ipu"] is None and insufficient["recommendations"] == []
    assert all(row["classification"] == "Dados insuficientes" for row in insufficient["academic"]["areas"])
    tied = submit([{"id": q.id, "value": 4} for q in interests])
    assert len(tied["recommendations"]) == 13 and {row["rank"] for row in tied["recommendations"]} == {1}


def test_validates_form_answers_and_normalizes_weights_over_observed_areas():
    form = "30-5-5-0000000000000001"
    _, items, _ = build_form(form)
    route = "/api/evaluations"
    body = {"version": "geral-5", "form": form}
    for answers in ([{"id": "unknown", "value": 0}],
                    [{"id": items[0].id, "value": 5}],
                    [{"id": items[0].id, "value": 0}] * 2):
        assert client.post(route, json={**body, "answers": answers}).status_code == 422
    assert client.post(route, json={**body, "form": "invalid", "answers": []}).status_code == 422
    scores = {"matematica": 60, "humanas": 20}
    default = priority_rows(scores)
    assert default[0]["id"] == "humanas" and default[0]["priority"] == 40
    response = client.post("/api/academic/preparation", json={"observed": scores}).json()
    assert response["study_areas"] == default
    official = {"matematica": 5, "humanas": 1, "natureza": 2, "linguagens": 2, "redacao": 1}
    weighted = priority_rows(scores, official)
    assert weighted[0]["id"] == "matematica" and weighted[0]["priority"] == 33.33


def test_ipu_normalizes_configured_weights_over_only_supported_areas(monkeypatch):
    _, questions, _ = build_form("30-5-5-0000000000000000")
    monkeypatch.setitem(IPU_WEIGHTS, "matematica", 3)
    selections = [q for q in questions if q.area in {"matematica", "humanas", "redacao"}]
    answers = {q.id: q.correct if q.area != "matematica" else (q.correct + 1) % 4 for q in selections}
    report = academic_result(questions, answers)
    assert report["ipu"] == 40 and report["status"] == "partial"
