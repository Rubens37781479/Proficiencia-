from collections import defaultdict
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StrictInt

VERSION = "diagnostico-1"
router = APIRouter(prefix="/api/academic", tags=["Preparação universitária"])

# Questões autorais. As alternativas são preservadas por versão.
BANK = (
    ("mat-1", "Matemática", "Porcentagem", "Um livro de R$ 80 recebeu desconto de 25%. Qual é o novo preço?", ["R$ 55", "R$ 60", "R$ 65"], 1, "25% de 80 é 20. Subtraia 20 do preço inicial."),
    ("mat-2", "Matemática", "Funções", "Um serviço cobra R$ 10 fixos e R$ 4 por unidade. Qual expressão dá o custo de x unidades?", ["10x + 4", "14x", "10 + 4x"], 2, "A parcela fixa é 10 e o custo variável é 4 vezes a quantidade."),
    ("fis-1", "Física", "Mecânica", "Uma bicicleta percorre 120 m em 20 s, em velocidade constante. Qual é a velocidade?", ["4 m/s", "6 m/s", "12 m/s"], 1, "Divida os 120 metros pelos 20 segundos."),
    ("fis-2", "Física", "Eletricidade", "Dois aparelhos estão em paralelo. Um é desligado. O que pode acontecer com o outro?", ["Pode continuar ligado", "Sempre desliga", "Precisa estar em série para continuar"], 0, "Cada ramo de um circuito paralelo tem seu próprio caminho para a corrente."),
    ("qui-1", "Química", "Estequiometria", "Na reação 2 H₂ + O₂ → 2 H₂O, quantas moléculas de H₂ reagem com uma de O₂?", ["Uma", "Duas", "Quatro"], 1, "Os coeficientes indicam duas moléculas de hidrogênio para uma de oxigênio."),
    ("qui-2", "Química", "Misturas", "Qual método separa principalmente areia de água?", ["Decantação magnética", "Evaporação da areia", "Filtração"], 2, "O filtro retém o sólido que não está dissolvido na água."),
    ("bio-1", "Biologia", "Ecologia", "Em uma cadeia alimentar, qual organismo introduz energia ao realizar fotossíntese?", ["Planta", "Fungo decompositor", "Herbívoro"], 0, "Produtores fotossintéticos transformam energia luminosa em energia química."),
    ("bio-2", "Biologia", "Genética", "Em um modelo mendeliano simples Aa × aa, qual proporção esperada dos descendentes é aa?", ["0%", "25%", "50%"], 2, "O primeiro genitor fornece a em metade dos casos. O segundo sempre fornece a."),
    ("hum-1", "Ciências Humanas", "Fontes históricas", "Duas fontes discordam sobre um acontecimento. Qual é o próximo passo mais informativo?", ["Descartar ambas", "Comparar autoria, data e contexto", "Escolher a mais longa"], 1, "O contexto ajuda a entender perspectivas e limites de cada fonte."),
    ("hum-2", "Ciências Humanas", "Cartografia", "Num mapa 1:100.000, quanto 1 cm representa no terreno?", ["100 m", "10 km", "1 km"], 2, "Cem mil centímetros correspondem a um quilômetro."),
    ("lin-1", "Linguagens", "Interpretação", "Em 'Embora estivesse cansada, concluiu a tarefa', qual relação é introduzida por 'embora'?", ["Concessão", "Finalidade", "Causa"], 0, "A concessão introduz uma condição que poderia impedir a ação, mas não a impede."),
    ("lin-2", "Linguagens", "Argumentação", "Qual recurso sustenta melhor uma afirmação sobre hábitos de leitura?", ["Repetir a afirmação", "Dados de pesquisa com método descrito", "Usar mais exclamações"], 1, "Uma fonte verificável permite avaliar o alcance da afirmação."),
    ("red-1", "Redação", "Estrutura argumentativa", "Em um texto argumentativo, qual é a função da tese?", ["Copiar o tema", "Enumerar as fontes", "Apresentar o ponto de vista defendido"], 2, "A tese orienta os argumentos que sustentam o ponto de vista."),
    ("red-2", "Redação", "Coesão", "Qual conector sinaliza uma conclusão em relação ao argumento anterior?", ["Portanto", "Por exemplo", "Apesar disso"], 0, "Portanto indica uma conclusão decorrente das ideias anteriores."),
)
ITEMS = {item[0]: item for item in BANK}
DISCIPLINES = sorted({item[1] for item in BANK})


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: Annotated[str, Field(max_length=20)]
    value: Annotated[StrictInt, Field(ge=0, le=2)]


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal["diagnostico-1"]
    answers: Annotated[list[Answer], Field(max_length=len(BANK))]


@router.get("/questionnaire")
def academic_questionnaire(discipline: str | None = None):
    if discipline is not None and discipline not in DISCIPLINES:
        raise HTTPException(404, "Disciplina desconhecida.")
    return {"version": VERSION, "disciplines": DISCIPLINES, "questions": [
        {"id": key, "discipline": area, "topic": topic, "prompt": prompt, "choices": choices}
        for key, area, topic, prompt, choices, _, _ in BANK if discipline is None or area == discipline
    ]}


@router.post("/evaluations")
def academic_evaluation(body: Submission, response: Response):
    response.headers["Cache-Control"] = "no-store"
    seen = set()
    feedback = []
    results = defaultdict(list)
    for answer in body.answers:
        if answer.id not in ITEMS or answer.id in seen:
            raise HTTPException(422, "Questão acadêmica desconhecida ou repetida.")
        seen.add(answer.id)
        key, discipline, topic, _, choices, correct, explanation = ITEMS[answer.id]
        ok = answer.value == correct
        results[discipline].append(ok)
        feedback.append({"id": key, "discipline": discipline, "topic": topic, "correct": ok,
                         "expected": choices[correct], "explanation": explanation})
    breakdown = []
    for discipline in DISCIPLINES:
        samples = results[discipline]
        ratio = sum(samples) / len(samples) if samples else None
        category = ("Evidências insuficientes" if len(samples) < 2 else "Prioridade de estudo" if ratio == 0
                    else "Bom desempenho observado" if ratio == 1 else "Conteúdo em desenvolvimento")
        breakdown.append({"discipline": discipline, "answered": len(samples), "correct": sum(samples), "category": category})
    return {"version": VERSION, "answered": len(feedback), "correct": sum(item["correct"] for item in feedback),
            "breakdown": breakdown, "feedback": feedback}

class WeightedGrade(BaseModel):
    model_config = ConfigDict(extra="forbid")
    score: Annotated[float, Field(ge=0, le=1000, allow_inf_nan=False)]
    weight: Annotated[float | None, Field(ge=0, le=1000, allow_inf_nan=False)] = None


class GoalProjection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    grades: Annotated[list[WeightedGrade], Field(min_length=2, max_length=12)]
    target: Annotated[float, Field(ge=0, le=1000, allow_inf_nan=False)]


@router.post("/projection")
def project_goal(body: GoalProjection, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if any(grade.weight is None for grade in body.grades):
        return {"current": None, "gap": None, "reason": "Informe todos os pesos do mesmo processo seletivo."}
    grades = [(grade.score, grade.weight or 0) for grade in body.grades]
    total = sum(weight for _, weight in grades)
    if not total:
        return {"current": None, "gap": None, "reason": "A soma dos pesos precisa ser positiva."}
    current = sum(score * weight for score, weight in grades) / total
    return {"current": round(current, 2), "gap": round(body.target - current, 2), "reason": None}
