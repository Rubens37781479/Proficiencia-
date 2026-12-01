"""Read-only API for the published INEP snapshot."""
import logging
import os
import re
import sqlite3
import unicodedata
from contextlib import closing, contextmanager
from difflib import get_close_matches
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path as PathParam, Query, Response

from .ibge_localities import STATES, ibge_snapshot
from .selection_catalog import admissions_for

SOURCE = "https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-da-educacao-superior"
DEFAULT_DB = Path(__file__).resolve().parents[2] / "database" / "institutions.sqlite3"
logger = logging.getLogger(__name__)
SCHEMA_VERSION = "2"
router = APIRouter(prefix="/api/institutions", tags=["Instituições de ensino superior"])
MODALITIES = {"1": "Presencial", "2": "A distância"}

# Equivalências de título, sem agrupar graduações distintas.
ALIASES = {
    "sistema de informacao": "sistemas de informacao",
    "licenciatura em matematica": "matematica",
}

FIELDS = """id, ies_code, course_code, name, acronym, course, cine_code, city, city_code, state,
    headquarters_city, headquarters_state, category, administrative_code, modality, degree, campus,
    campus_code, status, duration, website, vacancies_in_census, admission, cutoff, cutoff_edition,
    cutoff_category, cutoff_source"""
PLACE_FILTER = "state IS NOT NULL AND city IS NOT NULL"
State = Annotated[str, Query(pattern=r"^[A-Za-z]{0,2}$")]
Page = Annotated[int, Query(ge=1, le=100000)]
PageSize = Annotated[int, Query(ge=1, le=100)]


def normalized(value: str) -> str:
    plain = "".join(c for c in unicodedata.normalize("NFD", value.casefold()) if not unicodedata.combining(c))
    return " ".join(re.findall(r"[a-z0-9]+", plain))


def course_key(value: str) -> str:
    key = normalized(value)
    return ALIASES.get(key, key)


def state_code(value: str) -> str:
    value = value.upper()
    if value and value not in STATES:
        raise HTTPException(422, "Selecione uma UF brasileira.")
    return value


def read_legacy_snapshot(db):
    """Expose the previous importer schema without writing to the published file."""
    db.create_function("catalog_title_key", 1, course_key, deterministic=True)
    db.execute("""
        CREATE TEMP VIEW institutions AS
        SELECT id, substr(id, 1, instr(id, ':') - 1) AS ies_code,
            substr(without_ies, 1, instr(without_ies, ':') - 1) AS course_code,
            name, name_key, course, catalog_title_key(course) AS course_key,
            city, city_key, state, category, modality, degree, campus, status, website,
            admission, cutoff, cutoff_edition, cutoff_category, cutoff_source,
            NULL AS acronym, NULL AS cine_code, NULL AS city_code, NULL AS headquarters_city,
            NULL AS headquarters_state, NULL AS administrative_code, NULL AS campus_code,
            NULL AS duration, NULL AS vacancies_in_census
        FROM (SELECT *, substr(id, instr(id, ':') + 1) AS without_ies FROM main.institutions)
    """)


@contextmanager
def snapshot():
    path = catalog_path()
    source = {"label": "Inep — Censo da Educação Superior", "url": SOURCE}
    if not path.is_file():
        logger.warning("Base do Inep ausente em %s", path)
        source["availability"] = "not_imported"
        yield None, source
        return
    try:
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            metadata = dict(db.execute("SELECT key, value FROM metadata"))
            version = metadata.get("schema_version")
            if version is None and metadata.get("url") == SOURCE and metadata.get("year"):
                read_legacy_snapshot(db)
                yield db, metadata
            elif version == SCHEMA_VERSION:
                yield db, metadata
            else:
                logger.error("Versão incompatível da base do Inep em %s: %r", path, version)
                source["availability"] = "incompatible"
                yield None, source
    except sqlite3.Error:
        logger.exception("Erro ao consultar a base do Inep em %s", path)
        raise HTTPException(503, "O catálogo local está temporariamente indisponível.") from None


def catalog_path():
    return Path(os.environ.get("PROFICIENCIA_INSTITUTIONS_DB", str(DEFAULT_DB)))


def cached(response: Response, db):
    response.headers["Cache-Control"] = "public, max-age=300" if db else "no-store"


@router.get("", summary="Pesquisar ofertas registradas no Censo", responses={503: {"description": "Falha temporária da base local"}})
def institutions(
    response: Response,
    course: Annotated[str, Query(max_length=120)] = "",
    state: State = "",
    city: Annotated[str, Query(max_length=100)] = "",
    city_code: Annotated[str, Query(pattern=r"^(?:[0-9]{7})?$")] = "",
    name: Annotated[str, Query(max_length=150)] = "",
    category: Literal["", "Pública", "Privada"] = "",
    modality: Literal["", "Presencial", "A distância", "Semipresencial"] = "",
    admission: Annotated[str, Query(max_length=60)] = "",
    cutoff: Literal["", "available", "unavailable"] = "",
    order: Literal["institution", "city", "course"] = "institution",
    page: Page = 1,
    page_size: PageSize = 9,
    group_by: Literal["offer", "institution"] = "offer",
):
    filters = []
    params = []
    for column, value in (
        ("course_key", course_key(course)), ("state", state_code(state)),
        ("category", category), ("modality", modality), ("admission", admission),
    ):
        if value:
            filters.append(column + " = ?")
            params.append(value)
    if city_code and normalized(city):
        filters.append("(city_code = ? OR (city_code IS NULL AND city_key = ?))")
        params.extend((city_code, normalized(city)))
    elif city_code:
        filters.append("city_code = ?")
        params.append(city_code)
    for column, value in (("city_key", "" if city_code else city), ("name_key", name)):
        if normalized(value):
            exact_city = column == "city_key" and group_by == "institution"
            filters.append(column + (" = ?" if exact_city else " LIKE ?"))
            params.append(normalized(value) if exact_city else "%" + normalized(value) + "%")
    if normalized(course).startswith("licenciatura em "):
        filters.append("degree = 'Licenciatura'")
    if cutoff:
        filters.append("cutoff IS " + ("NOT NULL" if cutoff == "available" else "NULL"))
    condition = " AND ".join(filters) or "1"
    sorting = {"institution": "name_key, city_key", "city": "city_key, name_key", "course": "course_key, name_key"}[order]
    with snapshot() as (db, source):
        cached(response, db)
        result = {"status": "ready" if db else "unavailable", "items": [], "total": 0, "institution_total": 0,
                  "page": page, "page_size": page_size, "source": source, "suggestions": []}
        if db is None:
            return result
        result["institution_total"] = db.execute(
            "SELECT COUNT(DISTINCT ies_code) FROM institutions WHERE " + condition, params,
        ).fetchone()[0]
        if group_by == "institution":
            result["total"] = result["institution_total"]
            query = ("SELECT ies_code AS id, MIN(name) AS name FROM institutions WHERE " + condition
                     + " GROUP BY ies_code ORDER BY MIN(name_key), ies_code")
        else:
            result["total"] = db.execute("SELECT COUNT(*) FROM institutions WHERE " + condition, params).fetchone()[0]
            query = "SELECT " + FIELDS + " FROM institutions WHERE " + condition + " ORDER BY " + sorting + ", id"
        result["items"] = [dict(row) for row in db.execute(
            query + " LIMIT ? OFFSET ?", [*params, page_size, (page - 1) * page_size],
        )]
        key = course_key(course)
        if key and not result["total"]:
            exact = db.execute("SELECT 1 FROM institutions WHERE course_key = ? LIMIT 1", (key,)).fetchone()
            if not exact:
                titles = dict(db.execute("SELECT course_key, MIN(course) FROM institutions GROUP BY course_key"))
                result["suggestions"] = [titles[value] for value in get_close_matches(key, titles, n=3, cutoff=.77)]
        return result


@router.get("/geography", summary="Estados e cidades com registros do curso")
def geography(response: Response, course: Annotated[str, Query(min_length=2, max_length=120)], state: State = "",
              name: Annotated[str, Query(max_length=150)] = "",
              category: Literal["", "Pública", "Privada"] = "",
              modality: Literal["", "Presencial", "A distância", "Semipresencial"] = "",
              admission: Annotated[str, Query(max_length=60)] = "",
              cutoff: Literal["", "available", "unavailable"] = ""):
    uf = state_code(state)
    localities = ibge_snapshot()["states"]
    condition = "course_key = ?"
    params = [course_key(course)]
    for column, value in (("category", category), ("modality", modality), ("admission", admission)):
        if value:
            condition += " AND " + column + " = ?"
            params.append(value)
    if normalized(name):
        condition += " AND name_key LIKE ?"
        params.append("%" + normalized(name) + "%")
    if cutoff:
        condition += " AND cutoff IS " + ("NOT NULL" if cutoff == "available" else "NULL")
    if normalized(course).startswith("licenciatura em "):
        condition += " AND degree = 'Licenciatura'"
    with snapshot() as (db, _):
        cached(response, db)
        if db is None:
            return {"status": "unavailable", "states": [],
                    "cities": municipality_items(localities, uf) if uf else []}
        states = [{"code": row["state"], "name": localities[row["state"]]["name"]}
                  for row in db.execute("SELECT DISTINCT state FROM institutions WHERE " + condition + " ORDER BY state", params)
                  if row["state"] in localities]
        cities = {}
        if uf:
            by_code = {entry[0]: entry for entry in localities[uf]["municipalities"]}
            by_name = {normalized(entry[1]): entry for entry in by_code.values()}
            for row in db.execute(
                "SELECT DISTINCT city_code, city_key, city FROM institutions WHERE " + condition
                + " AND state = ? AND city IS NOT NULL", [*params, uf],
            ):
                official = by_code.get(row["city_code"]) or by_name.get(row["city_key"])
                code, name = official[:2] if official else (row["city_code"] or row["city"], row["city"])
                cities[code] = {"code": code, "name": name, "region": official[2] if official and len(official) > 2 else None}
        return {"status": "ready", "states": states, "cities": sorted(cities.values(), key=lambda item: normalized(item["name"]))}


@router.get("/providers", summary="Pesquisar instituições de ensino superior sem repetir seus cursos")
def providers(response: Response, q: Annotated[str, Query(max_length=150)] = "", state: State = "",
              page: Page = 1, page_size: PageSize = 20):
    uf = state_code(state)
    condition = "(name_key LIKE ? OR ies_code = ?)" + (" AND headquarters_state = ?" if uf else "")
    params = ["%" + normalized(q) + "%", q.strip(), *([uf] if uf else [])]
    with snapshot() as (db, source):
        cached(response, db)
        result = {"items": [], "total": 0, "source": source, "page": page, "page_size": page_size,
                  "status": "ready" if db else "unavailable"}
        if db is None:
            return result
        result["total"] = db.execute(
            "SELECT COUNT(DISTINCT ies_code) FROM institutions WHERE " + condition, params,
        ).fetchone()[0]
        result["items"] = [dict(row) for row in db.execute(
            "SELECT ies_code, MIN(name) AS name, MIN(acronym) AS acronym, MIN(website) AS website, "
            "MIN(headquarters_city) AS headquarters_city, MIN(headquarters_state) AS headquarters_state "
            "FROM institutions WHERE " + condition + " GROUP BY ies_code ORDER BY MIN(name_key), ies_code LIMIT ? OFFSET ?",
            [*params, page_size, (page - 1) * page_size],
        )]
        return result


@router.get("/courses", summary="Pesquisar nomes e códigos de cursos")
def courses(response: Response, q: Annotated[str, Query(max_length=120)] = "", page: Page = 1, page_size: PageSize = 20):
    term = course_key(q)
    with snapshot() as (db, source):
        cached(response, db)
        result = {"items": [], "total": 0, "source": source, "page": page, "page_size": page_size,
                  "status": "ready" if db else "unavailable"}
        if db is None:
            return result
        condition = "WHERE course_key LIKE ? OR course_code = ?"
        params = ("%" + term + "%", q.strip())
        result["total"] = db.execute(
            "SELECT COUNT(DISTINCT course_code) FROM institutions " + condition, params,
        ).fetchone()[0]
        result["items"] = [dict(row) for row in db.execute(
            "SELECT course_code, MIN(course) AS course, MIN(cine_code) AS cine_code, MIN(ies_code) AS ies_code "
            "FROM institutions " + condition + " GROUP BY course_code ORDER BY MIN(course_key), course_code LIMIT ? OFFSET ?",
            (*params, page_size, (page - 1) * page_size),
        )]
        return result


@router.get("/courses/{code}", summary="Detalhes de um curso pelo código oficial",
            responses={404: {"description": "Curso ausente da edição"}, 503: {"description": "Base indisponível"}})
def course_details(code: Annotated[str, PathParam(pattern=r"^\d+$")], response: Response):
    with snapshot() as (db, source):
        if db is None:
            raise HTTPException(503, "Importe o catálogo do Inep para consultar os detalhes.")
        rows = [dict(row) for row in db.execute(
            "SELECT " + FIELDS + " FROM institutions WHERE course_code = ? ORDER BY state, city_key, id", (code,),
        )]
        if not rows:
            raise HTTPException(404, "Código de curso não localizado nesta edição do Censo.")
        cached(response, db)
        try:
            references = admissions_for(code)
        except (ValueError, OSError):
            raise HTTPException(503, "A fonte de referências de ingresso está indisponível.") from None
        return {"items": rows, "source": source, "admissions": references}


@router.get("/modalities", summary="Modalidades de ensino")
def modalities():
    return {"items": [*MODALITIES.values(), "Semipresencial"]}


@router.get("/states", summary="Estados e Distrito Federal da API de Localidades do IBGE")
def states(response: Response):
    data = ibge_snapshot()
    response.headers["Cache-Control"] = "public, max-age=86400"
    return {"items": [{"code": uf, "name": item["name"]} for uf, item in sorted(data["states"].items())],
            "source": {"url": data["url"], "imported_at": data["imported_at"]}}


@router.get("/municipalities", summary="Municípios do IBGE de uma UF")
def municipalities(response: Response, state: Annotated[str, Query(pattern=r"^[A-Za-z]{2}$")]):
    uf = state_code(state)
    data = ibge_snapshot()
    response.headers["Cache-Control"] = "public, max-age=86400"
    return {"items": municipality_items(data["states"], uf),
            "source": {"url": data["url"], "imported_at": data["imported_at"]}}


def municipality_items(localities, uf):
    return [{"code": entry[0], "name": entry[1], "state": uf} for entry in localities[uf]["municipalities"]]


@router.get("/locations", summary="Locais de oferta identificados no Censo")
def locations(response: Response, state: State = "", page: Page = 1, page_size: PageSize = 50):
    uf = state_code(state)
    condition = PLACE_FILTER + (" AND state = ?" if uf else "")
    args = (uf,) if uf else ()
    with snapshot() as (db, source):
        cached(response, db)
        items, total = [], 0
        if db:
            places = ("SELECT state, city_code, MIN(city) AS city, campus_code, campus FROM institutions WHERE "
                      + condition + " GROUP BY state, city_key, city_code, campus_code, campus")
            total = db.execute("SELECT COUNT(*) FROM (" + places + ")", args).fetchone()[0]
            items = [dict(row) for row in db.execute(
                places + " ORDER BY state, city_key, campus_code, campus LIMIT ? OFFSET ?",
                (*args, page_size, (page - 1) * page_size),
            )]
        return {"items": items, "total": total, "page": page, "page_size": page_size, "source": source,
                "status": "ready" if db else "unavailable"}
