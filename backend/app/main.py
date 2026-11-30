import os
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StrictInt

from .catalog import (AREAS, CHOICES, LEGACY_QUESTIONS, LEGACY_QUESTIONNAIRE_VERSION,
                      QUESTIONS, QUESTIONNAIRE_VERSION, SCORING_VERSION,
                      SUPPLEMENT_VERSION, Question, supplement_questions)
from .occupation_catalog import OccupationCatalog, get_occupation_catalog
from .recommendation import RecommendationEngine

app = FastAPI(title="Proficiência", version="1.0.0")
origins = [origin.strip() for origin in os.getenv("PROFICIENCIA_CORS_ORIGINS", "").split(",") if origin.strip()]
if origins:
    if "*" in origins:
        raise RuntimeError("Configure origens CORS explícitas.")
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
                       allow_headers=["Content-Type"])

profiles = {area: data.dimension_weights() for area, data in AREAS.items()}
engine = RecommendationEngine(QUESTIONS, profiles)
legacy_engine = RecommendationEngine(LEGACY_QUESTIONS, profiles)
general_versions = {
    QUESTIONNAIRE_VERSION: (QUESTIONS, engine),
    LEGACY_QUESTIONNAIRE_VERSION: (LEGACY_QUESTIONS, legacy_engine),
}
Interest = Annotated[StrictInt, Field(ge=0, le=4)]


@app.exception_handler(RequestValidationError)
async def invalid_request(_request: Request, error: RequestValidationError) -> JSONResponse:
    details = [{key: item[key] for key in ("loc", "msg", "type")} for item in error.errors()]
    return JSONResponse(status_code=422, content={"detail": details})


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    id: Annotated[str, Field(min_length=1, max_length=80)]
    value: Interest


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    version: Annotated[str, Field(min_length=1, max_length=40)]
    answers: Annotated[list[Answer], Field(max_length=max(len(questions) for questions, _ in general_versions.values()))]


class PublicQuestion(BaseModel):
    id: str
    prompt: str


class Questionnaire(BaseModel):
    version: str
    choices: list[str]
    questions: list[PublicQuestion]


class Evidence(PublicQuestion):
    value: Interest


class DimensionResult(BaseModel):
    id: str
    label: str
    answered: int
    score: float | None


class AreaResult(BaseModel):
    id: str
    rank: int
    score: float
    direct_score: float
    profile_score: float
    answered: int
    dimensions: list[str]
    evidence: list[Evidence]


class GeneralResult(BaseModel):
    version: str
    scoring_version: str
    threshold: float
    answered: int
    total: int
    dimensions: list[DimensionResult]
    recommendations: list[AreaResult]
    insufficient: list[str]


class SpecialtyResult(BaseModel):
    id: str
    label: str
    score: int


class SupplementResult(BaseModel):
    version: str
    area: str
    specialties: list[SpecialtyResult]


class AreaMetadata(BaseModel):
    specialties: list[str]
    skills: list[str]
    dimensions: list[str]


def questionnaire(questions: tuple[Question, ...], version: str) -> Questionnaire:
    return Questionnaire(version=version, choices=list(CHOICES), questions=[
        PublicQuestion(id=question.id, prompt=question.prompt) for question in questions
    ])


def validate_submission(submission: Submission, version: str,
                        questions: tuple[Question, ...]) -> dict[str, int]:
    if submission.version != version:
        raise HTTPException(409, "Versão do questionário indisponível. Recomece a avaliação.")
    ids = {question.id for question in questions}
    answers: dict[str, int] = {}
    for answer in submission.answers:
        if answer.id not in ids:
            raise HTTPException(422, "A avaliação contém uma pergunta desconhecida.")
        if answer.id in answers:
            raise HTTPException(422, "A avaliação contém uma resposta duplicada.")
        answers[answer.id] = answer.value
    return answers


def require_area(area: str) -> None:
    if area not in AREAS:
        raise HTTPException(404, "Área profissional desconhecida.")


@app.get("/api/questionnaire", response_model=Questionnaire)
def general_questionnaire(response: Response):
    response.headers["Cache-Control"] = "no-store"
    return questionnaire(QUESTIONS, QUESTIONNAIRE_VERSION)


@app.get("/api/areas", response_model=dict[str, AreaMetadata])
def area_catalog(provider: Annotated[OccupationCatalog, Depends(get_occupation_catalog)]):
    return {area: provider.describe(area) for area in AREAS}


@app.post("/api/evaluations", response_model=GeneralResult)
def evaluate(submission: Submission, response: Response):
    response.headers["Cache-Control"] = "no-store"
    version = general_versions.get(submission.version)
    if version is None:
        raise HTTPException(409, "Versão do questionário indisponível. Recomece a avaliação.")
    questions, scorer = version
    answers = validate_submission(submission, submission.version, questions)
    return {**scorer.evaluate(answers), "version": submission.version, "scoring_version": SCORING_VERSION}


@app.get("/api/areas/{area}/questionnaire", response_model=Questionnaire)
def area_questionnaire(area: str):
    require_area(area)
    return questionnaire(supplement_questions(area), SUPPLEMENT_VERSION)


@app.post("/api/areas/{area}/evaluations", response_model=SupplementResult)
def evaluate_area(area: str, submission: Submission, response: Response):
    require_area(area)
    response.headers["Cache-Control"] = "no-store"
    questions = supplement_questions(area)
    answers = validate_submission(submission, SUPPLEMENT_VERSION, questions)
    specialties = [
        {"id": question.id, "label": label, "score": answers[question.id] * 25}
        for question, (label, _) in zip(questions, AREAS[area].specialties, strict=True)
        if question.id in answers
    ]
    specialties.sort(key=lambda item: (-item["score"], item["id"]))
    return {"version": SUPPLEMENT_VERSION, "area": area, "specialties": specialties}
