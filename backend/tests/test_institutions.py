from io import StringIO

from fastapi.testclient import TestClient
from scripts.import_institutions import import_catalog

from app.main import app

client = TestClient(app)


def test_local_catalog_filters_and_preserves_unknowns(tmp_path, monkeypatch):
    database = tmp_path / "offers.sqlite3"
    ies = StringIO("CO_IES;NO_IES;TP_CATEGORIA_ADMINISTRATIVA\n1;Faculdade Árvore;5\n2;Universidade B;1\n")
    courses = StringIO(
        "CO_CURSO;CO_IES;NO_CURSO;SG_UF;NO_MUNICIPIO;TP_MODALIDADE_ENSINO;TP_GRAU_ACADEMICO\n"
        "11;1;Psicologia;SP;São José;1;1\n12;2;Psicologia;MG;Belo Horizonte;1;1\n"
        "13;2;Matemática;MG;Belo Horizonte;2;2\n14;2;Matemática;MG;Belo Horizonte;1;1\n"
    )
    assert import_catalog(ies, courses, 2025, database) == 4
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(database))
    response = client.get("/api/institutions", params={"course": "PSICOLOGIA", "city": "sao jose", "name": "arvore", "category": "Privada"})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["source"]["year"] == "2025"
    assert result["total"] == 1
    assert result["items"][0]["cutoff"] is None
    assert result["items"][0]["name"] == "Faculdade Árvore"
    assert client.get("/api/institutions", params={"course": "Licenciatura em Matemática"}).json()["total"] == 1
    assert client.get("/api/institutions", params={"course": "Psicologia", "cutoff": "available"}).json()["total"] == 0


def test_catalog_without_import(tmp_path, monkeypatch):
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(tmp_path / "absent.sqlite3"))
    response = client.get("/api/institutions", params={"course": "Medicina"})
    assert response.status_code == 200
    assert response.json()["status"] == "unavailable"
    assert response.json()["items"] == []
    assert client.get("/api/institutions", params={"course": "Medicina", "page": 0}).status_code == 422


def test_extended_diagnostic_contains_two_levels_and_keeps_its_version():
    survey = client.get("/api/academic/questionnaire", params={"version": "diagnostico-2"}).json()
    assert len(survey["questions"]) == 22
    assert {item["difficulty"] for item in survey["questions"]} == {"introdutória", "intermediária"}
    assert all("correct" not in item for item in survey["questions"])
    answers = [{"id": "mat-4", "value": 0}]
    assert client.post("/api/academic/evaluations", json={
        "version": "diagnostico-2", "answers": answers,
    }).json()["correct"] == 1
    assert client.post("/api/academic/evaluations", json={
        "version": "diagnostico-1", "answers": answers,
    }).status_code == 422
