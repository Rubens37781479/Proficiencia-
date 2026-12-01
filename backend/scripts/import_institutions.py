"""Import INEP's public institution and course registers as an atomic SQLite snapshot."""
import argparse
import csv
import io
import os
import shutil
import sqlite3
import sys
import tempfile
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from zipfile import BadZipFile, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.institutions import MODALITIES, SCHEMA_VERSION, SOURCE, STATES, catalog_path, course_key, normalized

OFFICIAL_ARCHIVES = {
    2025: "https://download.inep.gov.br/microdados/microdados_censo_educacao_superior_2025.zip",
}

SCHEMA = """
CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE institutions(
    id TEXT PRIMARY KEY, ies_code TEXT NOT NULL, course_code TEXT NOT NULL,
    name TEXT NOT NULL, name_key TEXT NOT NULL, acronym TEXT,
    course TEXT NOT NULL, course_key TEXT NOT NULL, cine_code TEXT,
    city TEXT, city_key TEXT, city_code TEXT, state TEXT,
    headquarters_city TEXT, headquarters_state TEXT, category TEXT, administrative_code TEXT,
    modality TEXT, degree TEXT, campus TEXT, campus_code TEXT, status TEXT, duration TEXT, website TEXT,
    vacancies_in_census INTEGER, admission TEXT, cutoff REAL, cutoff_edition TEXT, cutoff_category TEXT, cutoff_source TEXT
);
"""
INDEXES = """
CREATE INDEX institutions_course ON institutions(course_key, name_key, city_key, id);
CREATE INDEX institutions_course_state ON institutions(course_key, state, city_code, name_key);
CREATE INDEX institutions_course_code ON institutions(course_code);
CREATE INDEX institutions_places ON institutions(state, city_key, city_code, campus_code, campus);
CREATE INDEX institutions_name ON institutions(name_key, city_key, id);
"""
DEGREES = {"1": "Bacharelado", "2": "Licenciatura", "3": "Tecnológico", "4": "Bacharelado e Licenciatura"}
CATEGORIES = dict.fromkeys(("1", "2", "3"), "Pública") | dict.fromkeys(("4", "5"), "Privada")


def reader(source, required):
    header = source.readline().lstrip("\ufeff")
    delimiter = ";" if ";" in header else ","
    fields = [field.strip() for field in next(csv.reader([header], delimiter=delimiter), [])]
    if not set(required) <= set(fields):
        raise ValueError("Colunas oficiais esperadas: " + ", ".join(required))
    for row in csv.DictReader(source, fieldnames=fields, delimiter=delimiter, strict=True):
        if None in row or any(value is None for value in row.values()):
            raise ValueError("Registro incompleto ou incompatível com o cabeçalho oficial.")
        yield {key: value.strip() for key, value in row.items()}


def external_url(value):
    value = (value or "").strip()
    if value.lower().startswith("www."):
        value = "https://" + value
    try:
        parsed = urlsplit(value)
        return value if parsed.scheme in {"http", "https"} and parsed.hostname and not parsed.username else None
    except ValueError:
        return None


def checked_year(row, year):
    if row.get("NU_ANO_CENSO") and row["NU_ANO_CENSO"] != str(year):
        raise ValueError("O ano de referência não corresponde ao CSV.")


def records(register, rows, year):
    for row in rows:
        checked_year(row, year)
        ies_code, code = row["CO_IES"], row["CO_CURSO"]
        # Nível acadêmico 1 é graduação. Edições sem a coluna precisam usar a tabela de cursos de graduação.
        if not (ies_code.isascii() and ies_code.isdecimal() and code.isascii() and code.isdecimal() and row["NO_CURSO"]):
            continue
        if row.get("TP_NIVEL_ACADEMICO") not in {None, "", "1"}:
            continue
        ies = register.get(ies_code)
        if not ies:
            raise ValueError(f"Curso {code} referencia a IES {ies_code}, ausente no cadastro da mesma edição.")
        name, course = ies["NO_IES"], row["NO_CURSO"]
        city = row["NO_MUNICIPIO"] or None
        state = row["SG_UF"] if row["SG_UF"] in STATES else None
        city_code = row.get("CO_MUNICIPIO") or None
        campus_code = row.get("CO_LOCAL_OFERTA") or None
        campus = row.get("NO_LOCAL_OFERTA") or None
        modality = MODALITIES.get(row.get("TP_MODALIDADE_ENSINO"))
        modality_label = normalized(row.get("NO_MODALIDADE_ENSINO", ""))
        if modality_label == "semipresencial":
            modality = "Semipresencial"
        admin = row.get("TP_CATEGORIA_ADMINISTRATIVA") or ies.get("TP_CATEGORIA_ADMINISTRATIVA") or None
        acronym = ies.get("SG_IES") or row.get("SG_IES") or None
        vacancies = row.get("QT_VG_TOTAL", "")
        status = row.get("NO_SITUACAO_CURSO") or {"1": "Em atividade", "2": "Extinto", "3": "Em extinção"}.get(row.get("TP_SITUACAO_CURSO"))
        if status and normalized(status) in {"extinto", "em extincao"}:
            continue
        oid = ":".join((ies_code, code, state or "", city_code or normalized(city or ""),
                        campus_code or normalized(campus or ""), row.get("TP_MODALIDADE_ENSINO", "")))
        yield (
            oid, ies_code, code, name, normalized(name + " " + (acronym or "")), acronym,
            course, course_key(course), row.get("CO_CINE_ROTULO") or None, city, normalized(city or ""), city_code,
            state, ies.get("NO_MUNICIPIO_IES") or ies.get("NO_MUNICIPIO") or None,
            ies.get("SG_UF_IES") or ies.get("SG_UF") or None,
            CATEGORIES.get(admin), admin, modality, DEGREES.get(row.get("TP_GRAU_ACADEMICO")),
            campus, campus_code, status, None, external_url(ies.get("DS_SITE") or ies.get("NO_SITE")),
            int(vacancies) if vacancies.isdecimal() else None,
        )


def import_catalog(ies_text, courses_text, year, output):
    register = {}
    for row in reader(ies_text, ("CO_IES", "NO_IES")):
        checked_year(row, year)
        code = row["CO_IES"]
        if code and row["NO_IES"]:
            if code in register and register[code] != row:
                raise ValueError(f"Cadastro conflitante para a IES {code}.")
            register[code] = row
    rows = reader(courses_text, ("CO_CURSO", "CO_IES", "NO_CURSO", "SG_UF", "NO_MUNICIPIO"))
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, suffix=".sqlite3", delete=False) as handle:
        tmp = Path(handle.name)
    try:
        with closing(sqlite3.connect(tmp)) as connection, connection:
            connection.executescript(SCHEMA)
            connection.executemany("INSERT INTO metadata VALUES(?,?)", {
                "label": "Inep — Censo da Educação Superior", "url": SOURCE,
                "year": str(year), "imported_at": datetime.now(timezone.utc).date().isoformat(),
                "schema_version": SCHEMA_VERSION,
            }.items())
            connection.executemany(
                "INSERT INTO institutions VALUES (" + ",".join(["?"] * 25) + ",NULL,NULL,NULL,NULL,NULL) "
                "ON CONFLICT(id) DO NOTHING", records(register, rows, year),
            )
            count = connection.execute("SELECT COUNT(*) FROM institutions").fetchone()[0]
            if not count:
                raise ValueError("Nenhum registro válido. O catálogo anterior foi preservado.")
            states_covered = connection.execute("SELECT COUNT(DISTINCT state) FROM institutions").fetchone()[0]
            connection.execute("INSERT INTO metadata VALUES ('states_covered', ?)", (str(states_covered),))
            connection.executescript(INDEXES + "ANALYZE;")
            if connection.execute("PRAGMA quick_check").fetchone()[0] != "ok":
                raise ValueError("A base importada falhou na verificação de integridade.")
        os.replace(tmp, output)
        return count
    finally:
        tmp.unlink(missing_ok=True)


@contextmanager
def text_input(opener):
    # Valida UTF-8 em fluxo e reabre o arquivo para importar, sem carregar o CSV inteiro.
    encoding = "utf-8-sig"
    try:
        with opener() as stream, io.TextIOWrapper(stream, encoding=encoding) as source:
            while source.read(1024 * 1024):
                pass
    except UnicodeDecodeError:
        encoding = "cp1252"
    with opener() as stream, io.TextIOWrapper(stream, encoding=encoding, newline="") as source:
        yield source


def import_zip(path, year, output):
    with ZipFile(path) as archive:
        def member(fragments):
            matches = [name for name in archive.namelist()
                       if name.lower().endswith(".csv")
                       and any(fragment in Path(name).name.upper() for fragment in fragments)]
            if len(matches) != 1:
                raise ValueError(f"Esperava uma tabela {' ou '.join(fragments)} no ZIP.")
            return matches[0]

        ies_path = member(("CADASTRO_IES", "ED_SUP_IES"))
        courses_path = member(("CADASTRO_CURSOS",))
        with text_input(lambda: archive.open(ies_path)) as ies, text_input(lambda: archive.open(courses_path)) as courses:
            return import_catalog(ies, courses, year, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", required=True, type=int)
    parser.add_argument("--output", type=Path, default=catalog_path())
    parser.add_argument("--zip", type=Path)
    parser.add_argument("--download", action="store_true", help="Baixar a edição publicada pelo Inep.")
    parser.add_argument("--ies", type=Path)
    parser.add_argument("--courses", type=Path)
    args = parser.parse_args()
    if args.download:
        if args.zip or args.ies or args.courses or args.year not in OFFICIAL_ARCHIVES:
            parser.error("--download aceita apenas a edição 2025, sem arquivos locais.")
        url = OFFICIAL_ARCHIVES[args.year]
        try:
            with tempfile.TemporaryDirectory() as directory:
                archive = Path(directory) / "inep.zip"
                with urlopen(url, timeout=45) as response, archive.open("wb") as target:
                    shutil.copyfileobj(response, target, length=1024 * 1024)
                count = import_zip(archive, args.year, args.output)
        except (BadZipFile, OSError, ValueError) as error:
            parser.exit(1, f"Falha ao baixar ou importar {url}: {error}\n")
    elif args.zip and not (args.ies or args.courses):
        count = import_zip(args.zip, args.year, args.output)
    elif not args.zip and args.ies and args.courses:
        with text_input(lambda: args.ies.open("rb")) as ies, text_input(lambda: args.courses.open("rb")) as courses:
            count = import_catalog(ies, courses, args.year, args.output)
    else:
        parser.error("Informe --download, --zip ou os dois arquivos --ies e --courses.")
    print(f"{count} registros importados para {args.output}")
    with closing(sqlite3.connect(args.output.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        institutions, municipalities, states = db.execute(
            "SELECT COUNT(DISTINCT ies_code), COUNT(DISTINCT city_code), COUNT(DISTINCT state) FROM institutions"
        ).fetchone()
    print(f"Edição {args.year}: {institutions} instituições, {municipalities} municípios com código IBGE e {states} UFs.")


if __name__ == "__main__":
    main()
