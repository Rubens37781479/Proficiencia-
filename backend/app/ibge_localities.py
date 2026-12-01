"""Read the last successful snapshot of the IBGE Localidades API."""
import json
import os
from pathlib import Path
from typing import Any

IBGE_URL = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado"
SHIPPED_CACHE = Path(__file__).with_name("ibge_localities.json")
STATES = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split()


def ibge_snapshot() -> dict[str, Any]:
    external = os.getenv("PROFICIENCIA_IBGE_CACHE")
    if external:
        try:
            data = json.loads(Path(external).read_text(encoding="utf-8"))
            if set(data["states"]) == set(STATES) and data["url"] == IBGE_URL and data["imported_at"]:
                return data
        except (OSError, ValueError, TypeError, KeyError):
            pass
    return json.loads(SHIPPED_CACHE.read_text(encoding="utf-8"))


def compile_localities(rows):
    states = {}
    seen_codes = set()
    for row in rows:
        state = row["UF-sigla"]
        code = str(row["municipio-id"])
        name = row["municipio-nome"]
        if state not in STATES or code in seen_codes or len(code) != 7 or not code.isdecimal() or not name:
            raise ValueError("Município inválido ou duplicado na resposta do IBGE.")
        seen_codes.add(code)
        entry = states.setdefault(state, {"name": row["UF-nome"], "municipalities": []})
        entry["municipalities"].append([code, name, row.get("regiao-imediata-id")])
    if set(states) != set(STATES) or len(seen_codes) < 5500:
        raise ValueError("A resposta do IBGE não cobre todos os estados e municípios esperados.")
    return states
