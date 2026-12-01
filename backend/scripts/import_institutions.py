"""Import public INEP census ZIP or extracted CSVs, replacing the read model atomically."""
import argparse
import csv
import io
import os
import sqlite3
import sys
import tempfile
from contextlib import closing
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.institutions import DEFAULT_DB, SOURCE, normalized

SCHEMA = """
CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE institutions(
    id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL,
    course TEXT NOT NULL, course_key TEXT NOT NULL, city TEXT, city_key TEXT, state TEXT,
    category TEXT, modality TEXT, degree TEXT, campus TEXT, status TEXT,
    admission TEXT, cutoff REAL, cutoff_edition TEXT, cutoff_category TEXT, cutoff_source TEXT, website TEXT
);
CREATE INDEX institutions_course ON institutions(course_key, state, name_key);
"""


def reader(source, required):
    rows = csv.DictReader(source, delimiter=";")
    if not set(required) <= set(rows.fieldnames or []):
        raise ValueError("As colunas oficiais esperadas não estão presentes: " + ", ".join(required))
    return rows


def external_url(value):
    value = (value or "").strip()
    if value.lower().startswith("www."):
        value = "https://" + value
    try:
        parsed = urlsplit(value)
        return value if parsed.scheme in {"http", "https"} and parsed.hostname and not parsed.username else None
    except ValueError:
        return None


def import_catalog(ies_text, courses_text, year, output):
    institutions = {row["CO_IES"]: row for row in reader(ies_text, ("CO_IES", "NO_IES"))}
    rows = reader(courses_text, ("CO_CURSO", "CO_IES", "NO_CURSO", "SG_UF", "NO_MUNICIPIO"))
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, suffix=".sqlite3", delete=False) as handle:
        tmp = Path(handle.name)
    try:
        with closing(sqlite3.connect(tmp)) as connection, connection:
            connection.executescript(SCHEMA)
            connection.executemany("INSERT INTO metadata VALUES(?,?)", {
                "label": "Inep — Censo da Educação Superior", "url": SOURCE,
                "year": str(year), "imported_at": date.today().isoformat(),
            }.items())

            def records():
                for row in rows:
                    ies = institutions.get(row["CO_IES"], {})
                    name = (ies.get("NO_IES") or row.get("NO_IES") or "").strip()
                    course = row["NO_CURSO"].strip()
                    if not (name and course and row["CO_CURSO"]):
                        continue
                    city, state = row["NO_MUNICIPIO"].strip(), row["SG_UF"].strip()
                    admin = row.get("TP_CATEGORIA_ADMINISTRATIVA") or ies.get("TP_CATEGORIA_ADMINISTRATIVA")
                    category = "Pública" if admin in {"1", "2", "3"} else "Privada" if admin in {"4", "5"} else None
                    modality = {"1": "Presencial", "2": "A distância"}.get(row.get("TP_MODALIDADE_ENSINO"))
                    degree = {"1": "Bacharelado", "2": "Licenciatura", "3": "Tecnológico"}.get(row.get("TP_GRAU_ACADEMICO"))
                    oid = ":".join([row["CO_IES"], row["CO_CURSO"], state, city])
                    yield (oid, name, normalized(name), course, normalized(course), city or None, normalized(city), state or None,
                           category, modality, degree, None, None, None, None, None, None, None,
                           external_url(ies.get("DS_SITE") or ies.get("NO_SITE")))

            connection.executemany("INSERT OR IGNORE INTO institutions VALUES (" + ",".join(["?"] * 19) + ")", records())
            count = connection.execute("SELECT COUNT(*) FROM institutions").fetchone()[0]
            if not count:
                raise ValueError("Nenhum registro válido. O catálogo anterior foi preservado.")
        os.replace(tmp, output)
        return count
    finally:
        tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--year", required=True, type=int)
    parser.add_argument("--output", type=Path, default=DEFAULT_DB)
    parser.add_argument("--zip", type=Path)
    parser.add_argument("--ies", type=Path)
    parser.add_argument("--courses", type=Path)
    args = parser.parse_args()
    if args.zip:
        with ZipFile(args.zip) as archive:
            names = archive.namelist()
            def member(fragment):
                matches = [name for name in names if fragment in Path(name).name.upper() and name.lower().endswith(".csv")]
                if len(matches) != 1:
                    raise ValueError(f"Esperava uma tabela {fragment} no ZIP.")
                return matches[0]
            with archive.open(member("CADASTRO_IES")) as ies, archive.open(member("CADASTRO_CURSOS")) as courses:
                count = import_catalog(io.TextIOWrapper(ies, encoding="cp1252"), io.TextIOWrapper(courses, encoding="cp1252"),
                                       args.year, args.output)
    elif args.ies and args.courses:
        with args.ies.open(encoding="cp1252", newline="") as ies, args.courses.open(encoding="cp1252", newline="") as courses:
            count = import_catalog(ies, courses, args.year, args.output)
    else:
        parser.error("Informe --zip ou os dois arquivos --ies e --courses.")
    print(f"{count} ofertas importadas para {args.output}")


if __name__ == "__main__":
    main()
