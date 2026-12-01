import sqlite3
from contextlib import closing
from io import StringIO
from zipfile import ZipFile

import pytest

from fastapi.testclient import TestClient
from scripts.import_institutions import import_catalog, import_zip
from scripts.update_ibge_localities import refresh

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
    assert result["source"]["states_covered"] == "2"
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
    assert response.json()["source"]["availability"] == "not_imported"
    geography = client.get("/api/institutions/geography", params={"course": "Medicina", "state": "PE"}).json()
    assert geography["status"] == "unavailable"
    assert {"code": "2611606", "name": "Recife", "state": "PE"} in geography["cities"]
    assert client.get("/api/institutions", params={"course": "Medicina", "page": 0}).status_code == 422


def test_grouped_institutions_filter_before_pagination(tmp_path, monkeypatch):
    path = tmp_path / "catalog.sqlite3"
    ies = StringIO("CO_IES;NO_IES\n1;Universidade Alfa\n2;Universidade Beta\n")
    courses = StringIO(
        "CO_CURSO;CO_IES;NO_CURSO;SG_UF;NO_MUNICIPIO;CO_MUNICIPIO\n"
        "11;1;Psicologia;MG;Belo Horizonte;3106200\n"
        "12;1;Psicologia;MG;Belo Horizonte;3106200\n"
        "13;2;Psicologia;MG;Betim;3106705\n"
    )
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(path))
    assert import_catalog(ies, courses, 2025, path) == 3
    params = {"course": "Psicologia", "state": "MG", "group_by": "institution", "page_size": 1}
    first = client.get("/api/institutions", params=params).json()
    second = client.get("/api/institutions", params={**params, "page": 2}).json()
    city = client.get("/api/institutions", params={**params, "city_code": "3106200"}).json()
    assert first["total"] == second["total"] == 2
    assert first["items"] == city["items"] == [{"id": "1", "name": "Universidade Alfa"}]
    assert second["items"] == [{"id": "2", "name": "Universidade Beta"}]
    assert city["total"] == 1


def test_previous_snapshot_remains_searchable_without_reimport(tmp_path, monkeypatch):
    from app.institutions import SOURCE

    path = tmp_path / "previous.sqlite3"
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript("""
            CREATE TABLE metadata(key, value);
            CREATE TABLE institutions(
                id, name, name_key, course, course_key, city, city_key, state, category, modality,
                degree, campus, status, website, admission, cutoff, cutoff_edition, cutoff_category, cutoff_source
            );
        """)
        db.executemany("INSERT INTO metadata VALUES (?, ?)", [("url", SOURCE), ("year", "2024")])
        db.execute("INSERT INTO institutions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL)",
                   ("1:39:BA:Paulo Afonso", "IES Teste", "ies teste", "Sistema de Informação", "sistema de informacao",
                    "Paulo Afonso", "paulo afonso", "BA", "Privada", "Presencial", "Bacharelado"))
    before = path.read_bytes()
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(path))
    result = client.get("/api/institutions", params={
        "course": "Sistemas de Informacao", "city": "Paulo Afonso", "city_code": "2924009", "state": "BA",
    }).json()
    assert result["status"] == "ready" and result["items"][0]["course_code"] == "39"
    assert result["items"][0]["city_code"] is None and result["items"][0]["headquarters_city"] is None
    assert path.read_bytes() == before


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


def test_zip_aliases_filters_codes_pagination_and_atomic_update(tmp_path, monkeypatch):
    # Synthetic rows exercise behavior without presenting a fixture as an official release.
    archive, database = tmp_path / "censo.zip", tmp_path / "courses.sqlite3"
    ies = ("NU_ANO_CENSO;CO_IES;NO_IES;SG_IES;SG_UF_IES;NO_MUNICIPIO_IES;TP_CATEGORIA_ADMINISTRATIVA\n"
           "2025;101;Instituto São Tomé;IST;BA;Salvador;5\n"
           "2025;102;Universidade Federal de Teste;UFT;MG;Belo Horizonte;1\n")
    table = (
        "NU_ANO_CENSO;CO_CURSO;CO_IES;NO_CURSO;SG_UF;NO_MUNICIPIO;CO_MUNICIPIO;TP_MODALIDADE_ENSINO;"
        "CO_CINE_ROTULO;TP_GRAU_ACADEMICO;TP_SITUACAO_CURSO;QT_VG_TOTAL\n"
        "2025;401;101;Sistema de Informação;BA;Paulo Afonso;2924009;1;0613A01;1;1;0\n"
        "2025;401;101;Sistema de Informação;BA;Paulo Afonso;2924009;1;0613A01;1;1;0\n"
        "2025;402;102;Sistemas de Informação;MG;Belo Horizonte;3106200;2;0613A01;1;1;80\n"
        "2025;403;101;Engenharia de Software;BA;Paulo Afonso;2924009;1;0613A01;1;1;30\n"
        "2025;404;101;Sistema de Informação;BA;Paulo Afonso;2924009;1;0613A01;1;2;0\n"
    )
    with ZipFile(archive, "w") as zip_file:
        zip_file.writestr("dados/MICRODADOS_CADASTRO_IES_2025.csv", ies.encode("utf-8-sig"))
        zip_file.writestr("dados/MICRODADOS_CADASTRO_CURSOS_2025.csv", table.encode("cp1252"))

    assert import_zip(archive, 2025, database) == 3
    assert import_zip(archive, 2025, database) == 3
    with pytest.raises(ValueError, match="ano de referência"):
        import_zip(archive, 2024, database)
    with pytest.raises(ValueError, match="Registro incompleto"):
        import_catalog(StringIO(ies), StringIO(table + "2025;900\n"), 2025, database)
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(database))
    params = {"state": "ba", "city_code": "2924009", "name": "ist", "category": "Privada", "modality": "Presencial"}
    for query in ("Sistema de Informação", "Sistemas de Informação", "Sistema de Informacao", "SISTEMAS DE INFORMACAO"):
        result = client.get("/api/institutions", params={**params, "course": query}).json()
        assert result["total"] == 1
        item = result["items"][0]
        assert (item["ies_code"], item["course_code"], item["headquarters_city"], item["city"]) == (
            "101", "401", "Salvador", "Paulo Afonso",
        )
        assert item["vacancies_in_census"] == 0
        assert item["status"] == "Em atividade"
    second = client.get("/api/institutions", params={"course": "Sistemas de Informação", "page_size": 1, "page": 2}).json()
    assert second["total"] == 2 and second["items"][0]["modality"] == "A distância"
    assert client.get("/api/institutions", params={"course": "Sistemas de Informacãoo"}).json()["suggestions"]
    assert client.get("/api/institutions", params={"state": "XX"}).status_code == 422
    assert client.get("/api/institutions/courses", params={"q": "sistema de informacao"}).json()["total"] == 2
    provider = client.get("/api/institutions/providers", params={"q": "São Tomé", "state": "BA"}).json()
    assert provider["total"] == 1 and provider["items"][0]["acronym"] == "IST"
    detail = client.get("/api/institutions/courses/401").json()
    assert detail["source"]["year"] == "2025" and detail["admissions"] == []
    assert client.get("/api/institutions/courses/abc").status_code == 422
    assert client.get("/api/institutions/courses/404").status_code == 404
    assert client.get("/api/institutions/locations", params={"state": "BA"}).json()["items"][0]["city"] == "Paulo Afonso"
    assert "A distância" in client.get("/api/institutions/modalities").json()["items"]


def test_ibge_cache_contains_paulo_afonso_and_survives_failed_refresh(tmp_path, monkeypatch):
    assert len(client.get("/api/institutions/states").json()["items"]) == 27
    municipalities = client.get("/api/institutions/municipalities", params={"state": "BA"}).json()["items"]
    assert {"code": "2924009", "name": "Paulo Afonso", "state": "BA"} in municipalities
    assert all(item["state"] == "BA" for item in municipalities)
    cache = tmp_path / "location-cache.json"
    cache.write_text('{"last":true}', encoding="utf-8")
    incomplete = tmp_path / "incomplete.json"
    incomplete.write_text("[]", encoding="utf-8")
    with pytest.raises(ValueError, match="não cobre"):
        refresh(cache, incomplete)
    assert cache.read_text(encoding="utf-8") == '{"last":true}'
    monkeypatch.setenv("PROFICIENCIA_IBGE_CACHE", str(cache))
    assert len(client.get("/api/institutions/states").json()["items"]) == 27


def test_national_size_search_uses_index(tmp_path):
    path = tmp_path / "offers.sqlite3"
    ies = StringIO("CO_IES;NO_IES\n1;IES Teste\n")
    table = StringIO("CO_CURSO;CO_IES;NO_CURSO;SG_UF;NO_MUNICIPIO\n" + "".join(
        f"{item};1;{'Medicina' if item < 50 else 'Direito'};BA;Paulo Afonso\n" for item in range(1, 45_001)
    ))
    assert import_catalog(ies, table, 2025, path) == 45_000
    with closing(sqlite3.connect(path)) as db:
        plan = db.execute(
            "EXPLAIN QUERY PLAN SELECT id FROM institutions WHERE course_key = ? AND state = ? AND city_code = ? "
            "ORDER BY name_key, city_key, id LIMIT 9", ("medicina", "BA", "2924009"),
        ).fetchall()
    assert any("SEARCH institutions USING INDEX institutions_course" in row[3] for row in plan)


def test_geography_uses_course_offers_and_keeps_distinct_institution_count(tmp_path, monkeypatch):
    path = tmp_path / "geography.sqlite3"
    ies = StringIO("CO_IES;NO_IES\n1;IES A\n2;IES B\n3;IES C\n")
    courses = StringIO(
        "CO_CURSO;CO_IES;NO_CURSO;SG_UF;NO_MUNICIPIO;CO_MUNICIPIO;TP_MODALIDADE_ENSINO\n"
        "1;1;Sistema de Informação;BA;Paulo Afonso;2924009;1\n"
        "2;2;Sistemas de Informação;BA;Paulo Afonso;2924009;2\n"
        "3;1;Sistemas de Informação;BA;Paulo Afonso;2924009;2\n"
        "4;3;Psicologia;MG;Belo Horizonte;3106200;1\n"
        "5;1;Psicologia;BA;Salvador;2927408;1\n"
        "6;2;Medicina;SP;São Paulo;3550308;1\n"
        "7;3;Direito;MG;Belo Horizonte;3106200;1\n"
        "8;3;Engenharia Civil;MG;Belo Horizonte;3106200;1\n"
        "9;2;Pedagogia;SP;São Paulo;3550308;2\n"
    )
    assert import_catalog(ies, courses, 2025, path) == 9
    monkeypatch.setenv("PROFICIENCIA_INSTITUTIONS_DB", str(path))
    facets = client.get("/api/institutions/geography", params={"course": "Sistemas de Informacao", "state": "BA"}).json()
    assert facets["states"] == [{"code": "BA", "name": "Bahia"}]
    assert facets["cities"] == [{"code": "2924009", "name": "Paulo Afonso", "region": 290024}]
    filters = {"course": "Sistemas de Informação", "state": "BA", "modality": "Presencial"}
    assert client.get("/api/institutions/geography", params={**filters, "name": "IES B"}).json()["cities"] == []
    assert client.get("/api/institutions/geography", params={**filters, "name": "IES A"}).json()["cities"] == facets["cities"]
    report = client.get("/api/institutions", params={"course": "Sistema de Informação", "state": "BA",
                        "city_code": "2924009", "page_size": 1}).json()
    assert report["total"] == 3 and report["institution_total"] == 2 and len(report["items"]) == 1
    assert client.get("/api/institutions/geography", params={"course": "Sistemas de Informação", "state": "MG"}).json()["cities"] == []
    assert client.get("/api/institutions/geography", params={"course": "Psicologia"}).json()["states"] == [
        {"code": "BA", "name": "Bahia"}, {"code": "MG", "name": "Minas Gerais"},
    ]
    for course in ("Medicina", "Direito", "Engenharia Civil", "Pedagogia"):
        assert client.get("/api/institutions/geography", params={"course": course}).json()["states"]
