"""Local catalogue from public INEP census tables. No network calls are made by the API."""
import os
import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response

SOURCE = "https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-da-educacao-superior"
DEFAULT_DB = Path(__file__).resolve().parents[2] / "database" / "institutions.sqlite3"
router = APIRouter(prefix="/api/institutions", tags=["Instituições de ensino superior"])

ALIASES = {
    "licenciatura em matematica": "matematica",
    "jornalismo": "jornalismo",
    "publicidade e propaganda": "publicidade e propaganda",
}


def normalized(value: str) -> str:
    plain = "".join(c for c in unicodedata.normalize("NFD", value.casefold()) if not unicodedata.combining(c))
    return " ".join(plain.split())


@router.get("")
def institutions(
    response: Response,
    course: Annotated[str, Query(min_length=2, max_length=120)],
    state: Annotated[str, Query(max_length=2)] = "",
    city: Annotated[str, Query(max_length=100)] = "",
    name: Annotated[str, Query(max_length=150)] = "",
    category: Literal["", "Pública", "Privada"] = "",
    modality: Literal["", "Presencial", "A distância"] = "",
    admission: Annotated[str, Query(max_length=60)] = "",
    cutoff: Literal["", "available", "unavailable"] = "",
    page: Annotated[int, Query(ge=1, le=1000)] = 1,
):
    path = Path(os.environ.get("PROFICIENCIA_INSTITUTIONS_DB", str(DEFAULT_DB)))
    if not path.is_file():
        return {"status": "unavailable", "items": [], "total": 0, "page": page, "page_size": 9,
                "source": {"label": "Inep — Censo da Educação Superior", "url": SOURCE}}
    term = normalized(course)
    where = ["course_key = ?"]
    params = [ALIASES.get(term, term)]
    if term.startswith("licenciatura em "):
        where.append("degree = 'Licenciatura'")
    for column, value, exact in (
        ("state", state.upper(), True), ("city_key", normalized(city), False),
        ("name_key", normalized(name), False), ("category", category, True),
        ("modality", modality, True), ("admission", admission, True),
    ):
        if value:
            where.append(column + (" = ?" if exact else " LIKE ? ESCAPE '\\'"))
            params.append(value if exact else "%" + value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
    if cutoff:
        where.append("cutoff IS " + ("NOT NULL" if cutoff == "available" else "NULL"))
    condition = " AND ".join(where)
    try:
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            source = dict(db.execute("SELECT key, value FROM metadata").fetchall())
            total = db.execute("SELECT COUNT(*) FROM institutions WHERE " + condition, params).fetchone()[0]
            rows = db.execute(
                "SELECT id, name, course, city, state, category, modality, degree, campus, status, admission, "
                "cutoff, cutoff_edition, cutoff_category, cutoff_source, website FROM institutions WHERE " + condition
                + " ORDER BY name_key, city_key, id LIMIT 9 OFFSET ?", [*params, (page - 1) * 9],
            ).fetchall()
    except sqlite3.Error:
        raise HTTPException(503, "O catálogo local não pôde ser consultado.") from None
    response.headers["Cache-Control"] = "public, max-age=300"
    return {"status": "ready", "items": [dict(row) for row in rows], "total": total, "page": page,
            "page_size": 9, "source": source}
