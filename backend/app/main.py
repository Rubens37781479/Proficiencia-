import os
from typing import Annotated, Literal
from fractions import Fraction

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StrictInt

from .adaptive import MODES, adaptive_selection, summarize
from .academic import router as academic_router
from . import integrated
from .institutions import router as institutions_router
from .catalog import (AREAS, CHOICES, LEGACY_QUESTIONS, LEGACY_QUESTIONNAIRE_VERSION,
                      QUESTIONS, QUESTIONNAIRE_VERSION, SCORING_VERSION,
                      SUPPLEMENT_VERSION, Question, supplement_questions)
from .occupation_catalog import OccupationCatalog, get_occupation_catalog
from .recommendation import Criteria, RecommendationEngine
from .vocational_bank import QUESTIONS_60, UNKNOWN, VERSION

app = FastAPI(title="Proficiência", version="4.0.0")
app.include_router(academic_router)
app.include_router(institutions_router)
origins = [origin.strip() for origin in os.getenv("PROFICIENCIA_CORS_ORIGINS", "").split(",") if origin.strip()]
if origins:
    if "*" in origins:
        raise RuntimeError("Configure origens CORS explícitas.")
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
                       allow_headers=["Content-Type"])

profiles = {area: data.dimension_weights() for area, data in AREAS.items()}
engine = RecommendationEngine(QUESTIONS, profiles)
legacy_engine = RecommendationEngine(LEGACY_QUESTIONS, profiles)
full_engine = RecommendationEngine(QUESTIONS_60, profiles, Criteria(min_direct=3, min_dimension=5))
integrated_criteria = Criteria(threshold=Fraction(os.getenv("PROFICIENCIA_VOCATIONAL_THRESHOLD", "75")),
                               min_direct=3, min_dimension=5)
general_versions = {
    VERSION: (QUESTIONS_60, full_engine),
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
    value: Annotated[StrictInt, Field(ge=0, le=5)]


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)
    version: Annotated[str, Field(min_length=1, max_length=40)]
    answers: Annotated[list[Answer], Field(max_length=95)]
    form: Annotated[str, Field(max_length=30)] | None = None


class PublicQuestion(BaseModel):
    id: str
    prompt: str
    category: str | None = None
    choices: list[str] | None = None


class Questionnaire(BaseModel):
    version: str
    choices: list[str]
    questions: list[PublicQuestion]
    form: str | None = None


class Evidence(PublicQuestion):
    value: Interest


class DimensionResult(BaseModel):
    id: str
    label: str
    answered: int
    score: float | None


class AreaResult(BaseModel):
    band: str
    id: str
    rank: int
    score: float
    direct_score: float
    profile_score: float
    answered: int
    dimensions: list[str]
    evidence: list[Evidence]


class Affinity(BaseModel):
    id: str
    score: float
    band: str


class GeneralResult(BaseModel):
    exploration: list[Affinity]
    affinities: list[Affinity]
    unknown: int
    version: str
    scoring_version: str
    threshold: float
    answered: int
    total: int
    dimensions: list[DimensionResult]
    recommendations: list[AreaResult]
    insufficient: list[str]
    academic: dict | None = None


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
    choices = list(CHOICES)
    if version == VERSION:
        choices.append("Ainda não conheço esta atividade")
    return Questionnaire(version=version, choices=choices, questions=[
        PublicQuestion(id=question.id, prompt=question.prompt, category=question.category) for question in questions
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
        if answer.value == UNKNOWN and version != VERSION:
            raise HTTPException(422, "Esta versão não possui a alternativa de desconhecimento.")
        answers[answer.id] = answer.value
    return answers


def require_area(area: str) -> None:
    if area not in AREAS:
        raise HTTPException(404, "Área profissional desconhecida.")


@app.get("/api/questionnaire", response_model=Questionnaire, response_model_exclude_none=True)
def general_questionnaire(response: Response, version: str = integrated.VERSION, form: str | None = None):
    response.headers["Cache-Control"] = "no-store"
    if version == integrated.VERSION:
        try:
            token = form if form is not None else integrated.form_id()
            _, _, questions = integrated.build_form(token)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        return {"version": version, "choices": [*CHOICES, "Ainda não conheço esta atividade"],
                "questions": questions, "form": token}
    selected = general_versions.get(version)
    if selected is None:
        raise HTTPException(404, "Versão do questionário indisponível.")
    return questionnaire(selected[0], version)


@app.get("/api/areas", response_model=dict[str, AreaMetadata])
def area_catalog(provider: Annotated[OccupationCatalog, Depends(get_occupation_catalog)]):
    return {area: provider.describe(area) for area in AREAS}


@app.post("/api/evaluations", response_model=GeneralResult)
def evaluate(submission: Submission, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if submission.version == integrated.VERSION:
        try:
            interests, knowledge, public = integrated.build_form(submission.form)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        limits = {question["id"]: len(question.get("choices", (*CHOICES, ""))) for question in public}
        answers = {}
        for answer in submission.answers:
            if answer.id in answers or answer.id not in limits or answer.value >= limits[answer.id]:
                raise HTTPException(422, "Pergunta inválida, alternativa incompatível ou resposta duplicada.")
            answers[answer.id] = answer.value
        interest_ids = {question.id for question in interests}
        known = {key: value for key, value in answers.items() if key in interest_ids and value != UNKNOWN}
        ranked = RecommendationEngine(interests, profiles, integrated_criteria).evaluate(known)
        return {**ranked, "answered": len(answers), "total": len(public),
                "unknown": sum(key in interest_ids and value == UNKNOWN for key, value in answers.items()),
                "version": integrated.VERSION, "scoring_version": "riasec-3",
                "academic": integrated.academic_result(knowledge, answers)}
    version = general_versions.get(submission.version)
    if version is None:
        raise HTTPException(409, "Versão do questionário indisponível. Recomece a avaliação.")
    questions, scorer = version
    answers = validate_submission(submission, submission.version, questions)
    known = {key: value for key, value in answers.items() if value != UNKNOWN}
    return {**scorer.evaluate(known), "unknown": len(answers) - len(known),
            "version": submission.version, "scoring_version": "riasec-2" if submission.version == VERSION else SCORING_VERSION}


@app.get("/api/areas/{area}/questionnaire", response_model=Questionnaire)
def area_questionnaire(area: str, mode: Literal["breve", "foco"] | None = None):
    require_area(area)
    if mode:
        return questionnaire(tuple(question for question, _ in adaptive_selection(area, mode)), f"aprofundamento-2-{mode}")
    return questionnaire(supplement_questions(area), SUPPLEMENT_VERSION)


@app.post("/api/areas/{area}/evaluations", response_model=SupplementResult)
def evaluate_area(area: str, submission: Submission, response: Response):
    require_area(area)
    response.headers["Cache-Control"] = "no-store"
    mode = submission.version.removeprefix("aprofundamento-2-")
    if mode in MODES and submission.version == f"aprofundamento-2-{mode}":
        selected = adaptive_selection(area, mode)
        answers = validate_submission(submission, f"aprofundamento-2-{mode}", tuple(q for q, _ in selected))
        return {"version": submission.version, "area": area, "specialties": summarize(selected, answers)}
    questions = supplement_questions(area)
    answers = validate_submission(submission, SUPPLEMENT_VERSION, questions)
    specialties = [
        {"id": question.id, "label": label, "score": answers[question.id] * 25}
        for question, (label, _) in zip(questions, AREAS[area].specialties, strict=True)
        if question.id in answers
    ]
    specialties.sort(key=lambda item: (-item["score"], item["id"]))
    return {"version": SUPPLEMENT_VERSION, "area": area, "specialties": specialties}
