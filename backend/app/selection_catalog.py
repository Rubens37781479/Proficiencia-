"""Sourced historical selection references, kept apart from census records."""
import json
import os
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator

Area = Literal["matematica", "natureza", "linguagens", "humanas", "redacao"]
Score = Annotated[float, Field(ge=0, le=1000, allow_inf_nan=False)]


class SelectionReference(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    ies_code: str
    course_code: str
    campus_code: str | None
    edition: str
    shift: str | None
    competition_category: str
    process: str
    source: str
    cutoff: Score | None = None
    enem_weights: dict[Area, Score] = Field(default_factory=dict)
    minimum_scores: dict[Area, Score] = Field(default_factory=dict)

    @field_validator("source")
    @classmethod
    def official_link(cls, value):
        parsed = urlsplit(value)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username:
            raise ValueError("Informe um link HTTPS para a fonte oficial.")
        return value


@lru_cache(maxsize=2)
def published_references(path: Path, revision: int):
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list):
        raise ValueError("A fonte de ingresso deve ser uma lista de registros.")
    return [SelectionReference.model_validate(row) for row in rows]


def admissions_for(course_code: str) -> list[SelectionReference]:
    configured = os.getenv("PROFICIENCIA_ADMISSIONS_FILE")
    if not configured:
        return []
    path = Path(configured)
    return [record for record in published_references(path, path.stat().st_mtime_ns)
            if record.course_code == course_code]
