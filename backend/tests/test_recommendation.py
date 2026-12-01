from collections import Counter
from dataclasses import replace
from fractions import Fraction

import pytest
from fastapi.testclient import TestClient

from app.catalog import AREAS, DIMENSIONS, LEGACY_QUESTIONS, QUESTIONS, QUESTIONNAIRE_VERSION, Question
from app.main import app, engine, legacy_engine
from app.recommendation import Criteria, RecommendationEngine

client = TestClient(app)


def profile(*interested):
    return {q.id: 4 if any(area in interested for area in q.areas) else 0 for q in LEGACY_QUESTIONS}


def test_catalog():
    assert len(QUESTIONS) == 10
    assert len({item.id for item in QUESTIONS}) == 10
    coverage = Counter(area for q in QUESTIONS for area in q.areas)
    assert set(coverage) == AREAS.keys()
    assert min(coverage.values()) >= engine.criteria.min_direct
    counts = Counter(code for q in QUESTIONS for code in q.dimensions)
    assert set(counts) == DIMENSIONS.keys()
    assert min(counts.values()) >= engine.criteria.min_dimension
    assert max(counts.values()) - min(counts.values()) <= 2


@pytest.mark.parametrize("interested", [
    ("tecnologia",), ("tecnologia", "saude", "direito"), tuple(AREAS), (),
])
def test_recommendation_scenarios(interested):
    results = legacy_engine.evaluate(profile(*interested))
    assert {item["id"] for item in results["recommendations"]} == set(interested)
    assert results == legacy_engine.evaluate(dict(reversed(list(profile(*interested).items()))))
    scores = [item["score"] for item in results["recommendations"]]
    assert scores == sorted(scores, reverse=True)
    assert all(0 <= item["score"] <= 100 for item in results["dimensions"])


def test_ties_and_extremes():
    maximum = legacy_engine.evaluate(profile(*AREAS))
    assert [area["id"] for area in maximum["recommendations"]] == sorted(AREAS)
    assert all(area["rank"] == 1 and area["score"] == 100 for area in maximum["recommendations"])
    assert all(area["score"] == 0 for area in legacy_engine.evaluate(profile())["dimensions"])


def test_missing_answers_and_area_without_questions():
    scorer = RecommendationEngine(LEGACY_QUESTIONS, {**engine.profiles, "outra": {"R": 1}})
    result = scorer.evaluate({q.id: 4 for q in LEGACY_QUESTIONS if "design" in q.areas} | {"exatas-1": 0})
    assert result["answered"] == 4
    assert result["insufficient"] == sorted((set(AREAS) - {"design"}) | {"outra"})
    assert result["recommendations"][0]["score"] == 100
    assert any(item["score"] is None for item in result["dimensions"])
    assert not scorer.evaluate({})["recommendations"]


@pytest.mark.parametrize("weight", [0, -1, float("inf"), float("nan"), True, 2.5])
def test_invalid_question_weights_rejected(weight):
    with pytest.raises(ValueError):
        RecommendationEngine((replace(QUESTIONS[0], weight=weight),), engine.profiles)


def test_threshold_and_unrounded_score():
    questions = (Question("a", "a", ("area",), "R", 9998),
                 Question("b", "b", ("area",), "R", 1),
                 Question("c", "c", ("area",), "R", 1))
    exact = RecommendationEngine(questions, {"area": {"R": 1}})
    assert exact.evaluate({"a": 3, "b": 3, "c": 3})["recommendations"][0]["score"] == 75
    assert not exact.evaluate({"a": 3, "b": 3, "c": 2})["recommendations"]
    lower = RecommendationEngine(questions, {"area": {"R": 1}}, Criteria(threshold=Fraction(74)))
    assert lower.evaluate({"a": 3, "b": 3, "c": 2})["recommendations"][0]["score"] == 74.9975


@pytest.mark.parametrize("answers", [
    [{"id": "inicio-1", "value": 4}] * 2,
    [{"id": "desconhecida", "value": 4}],
    [{"id": "inicio-1", "value": 5}],
    [{"id": "inicio-1", "value": -1}],
    [{"id": "inicio-1", "value": True}],
    [{"id": "inicio-1", "value": "4"}],
    [{"id": "inicio-1", "value": 3.5}],
    [{"id": "inicio-1"}],
])
def test_api_rejects_invalid_answers(answers):
    assert client.post("/api/evaluations", json={"version": QUESTIONNAIRE_VERSION, "answers": answers}).status_code == 422


def test_general_api_contract_and_repeat_submission():
    survey = client.get("/api/questionnaire", params={"version": "geral-3"}).json()
    payload = {"version": survey["version"], "answers": [
        {"id": q["id"], "value": 4 if q["id"] in {"inicio-2", "inicio-4"} else 0}
        for q in survey["questions"]
    ]}
    response = client.post("/api/evaluations", json=payload)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["recommendations"][0]["id"] == "tecnologia"
    assert response.json() == client.post("/api/evaluations", json=payload).json()
    assert client.post("/api/evaluations", json={**payload, "version": "geral-1"}).status_code == 409
    partial = client.post("/api/evaluations", json={**payload, "answers": []}).json()
    assert len(partial["insufficient"]) == len(AREAS)
    assert partial["recommendations"] == []


def test_independent_supplement_for_each_area():
    assert set(client.get("/api/areas").json()) == set(AREAS)
    assert client.get("/api/areas/desconhecida/questionnaire").status_code == 404
    for area in AREAS:
        survey = client.get(f"/api/areas/{area}/questionnaire").json()
        assert len(survey["questions"]) >= 3
        payload = {"version": survey["version"], "answers": [{"id": survey["questions"][0]["id"], "value": 3}]}
        result = client.post(f"/api/areas/{area}/evaluations", json=payload)
        assert result.status_code == 200
        assert result.json() == {"version": survey["version"], "area": area, "specialties": [{
            "id": survey["questions"][0]["id"], "label": AREAS[area].specialties[0][0], "score": 75,
        }]}


def test_validation_does_not_echo_unexpected_personal_fields():
    response = client.post("/api/evaluations", json={
        "version": QUESTIONNAIRE_VERSION, "answers": [], "name": "Apelido de teste",
    })
    assert response.status_code == 422
    assert "Apelido de teste" not in response.text


def test_general_and_supplement_payloads_are_not_interchangeable():
    general = {"version": QUESTIONNAIRE_VERSION, "answers": [{"id": "tecnologia-1", "value": 4}]}
    assert client.post("/api/areas/tecnologia/evaluations", json=general).status_code == 409
    metadata = client.get("/api/areas").json()["tecnologia"]
    assert metadata["dimensions"] == list(AREAS["tecnologia"].profile)



def test_area_profile_weights_are_applied_and_validated():
    questions = tuple(
        Question(str(index), "Atividade", ("area",), dimension)
        for index, dimension in enumerate("RRRIII")
    )
    scorer = RecommendationEngine(questions, {"area": {"R": 3, "I": 1}}, Criteria(threshold=Fraction(0)))
    result = scorer.evaluate({question.id: 4 if question.dimensions == "R" else 0 for question in questions})
    assert result["recommendations"][0]["profile_score"] == 75
    assert result["recommendations"][0]["score"] == 55
    with pytest.raises(ValueError):
        RecommendationEngine(questions, {"area": {"R": 0}})


def test_short_questionnaire_scores_all_areas_and_can_recommend_multiple():
    maximum = engine.evaluate(dict.fromkeys(engine.questions, 4))
    assert maximum["insufficient"] == []
    assert {item["id"] for item in maximum["recommendations"]} == set(AREAS)
    assert all(item["score"] == 100 for item in maximum["recommendations"])
    selected = {"inicio-2", "inicio-3", "inicio-4", "inicio-5"}
    result = engine.evaluate({key: 4 if key in selected else 0 for key in engine.questions})
    assert {item["id"] for item in result["recommendations"]} == {"tecnologia", "saude"}


def test_legacy_questionnaire_submissions_keep_their_original_version():
    response = client.post("/api/evaluations", json={
        "version": "geral-2", "answers": [
            {"id": question.id, "value": 4 if "tecnologia" in question.areas else 0}
            for question in LEGACY_QUESTIONS
        ],
    })
    assert response.status_code == 200
    assert response.json()["version"] == "geral-2"
    assert response.json()["total"] == 39
    assert response.json()["recommendations"][0]["id"] == "tecnologia"


def test_v4_coverage_unknown_and_exploration_bands():
    from app.vocational_bank import QUESTIONS_60
    survey = client.get("/api/questionnaire", params={"version": "geral-4"}).json()
    assert survey["version"] == "geral-4" and len(survey["questions"]) == 60
    assert set(Counter(q["category"] for q in survey["questions"]).values()) == {10}
    assert set(Counter(area for q in QUESTIONS_60 for area in q.areas).values()) == {4, 5}
    assert len(survey["choices"]) == 6
    def run(values):
        response = client.post("/api/evaluations", json={"version": survey["version"], "answers": [
            {"id": q["id"], "value": values(i)} for i, q in enumerate(survey["questions"])
        ]})
        assert response.status_code == 200
        return response.json()
    assert len(run(lambda _: 4)["recommendations"]) == 13
    assert len(run(lambda _: 3)["recommendations"]) == 13
    assert run(lambda _: 2)["recommendations"] == []
    unknown = run(lambda _: 5)
    assert len(unknown["insufficient"]) == 13
    assert unknown["answered"] == 0 and unknown["unknown"] == 60
    mixed = run(lambda i: 2 if i % 3 == 0 else 3)
    assert mixed["exploration"]
    assert all(60 <= area["score"] < 75 for area in mixed["exploration"])
