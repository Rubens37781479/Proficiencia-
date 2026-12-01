from collections import defaultdict
from typing import Annotated, Literal
from math import isfinite

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StrictInt

from .institutions import course_key, snapshot
from .selection_catalog import Area as EnemArea, Score, admissions_for
from .integrated import priority_rows

VERSION = "diagnostico-1"
EXTENDED = "diagnostico-2"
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
EXTENSION = (
    ("mat-3", "Matemática", "Estatística", "A média de 4, 6 e 8 é 6. Qual valor deve ser adicionado para que a nova média seja 7?", ["7", "10", "12"], 1, "O total anterior é 18. Para quatro valores com média 7, o total precisa ser 28."),
    ("mat-4", "Matemática", "Interpretação de gráficos", "Um gráfico de receita tem os pontos (0, 10) e (2, 18). Se a variação é linear, de quanto cresce a receita por unidade?", ["4", "8", "9"], 0, "A diferença vertical é 8 em duas unidades horizontais. A taxa é 8 dividido por 2."),
    ("fis-3", "Física", "Energia", "Dois objetos de mesma massa estão a alturas de 2 m e 6 m. Qual tem maior energia potencial gravitacional?", ["O de 2 m", "São iguais", "O de 6 m"], 2, "Para a mesma massa e o mesmo referencial, a energia potencial é proporcional à altura."),
    ("qui-3", "Química", "Concentração", "Ao acrescentar água a uma solução, sem retirar soluto, o que acontece com a concentração?", ["Diminui", "Aumenta", "Permanece a mesma"], 0, "A quantidade de soluto não muda, mas o volume da solução aumenta."),
    ("bio-3", "Biologia", "Investigação científica", "Para investigar efeito da luz em mudas, qual comparação isola melhor a variável?", ["Variar luz e água", "Variar a luz e manter a água igual", "Usar espécies diferentes"], 1, "Variar apenas a luz reduz a interferência de outras condições no resultado."),
    ("hum-3", "Ciências Humanas", "História e cidadania", "Um mapa antigo omite parte dos bairros de uma cidade. O que ajuda a interpretar a omissão?", ["Considerar quem produziu o mapa e para qual finalidade", "Concluir que os bairros não existiam", "Ignorar o contexto e medir a distância"], 0, "As finalidades e a perspectiva da fonte influenciam o que aparece no documento."),
    ("lin-3", "Linguagens", "Coesão referencial", "Em 'Joana encontrou Ana e lhe entregou o livro', a quem o pronome 'lhe' se refere mais diretamente?", ["Joana", "Ana", "O livro"], 1, "O pronome funciona como objeto indireto da entrega e retoma a pessoa que recebe o livro."),
    ("red-3", "Redação", "Desenvolvimento de argumentos", "Qual parágrafo desenvolve melhor a tese de que bibliotecas ampliam oportunidades de estudo?", ["Um que só repete a tese", "Um que muda de tema", "Um que traz um exemplo verificável e explica sua relação com a tese"], 2, "Uma evidência ligada explicitamente à tese ajuda a sustentar o argumento."),
)
BANKS = {VERSION: BANK, EXTENDED: BANK + EXTENSION}
LEVELS = {item[0]: "intermediária" for item in EXTENSION}
DISCIPLINES = sorted({item[1] for item in BANK})


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: Annotated[str, Field(max_length=20)]
    value: Annotated[StrictInt, Field(ge=0, le=2)]


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal["diagnostico-1", "diagnostico-2"]
    answers: Annotated[list[Answer], Field(max_length=len(BANKS[EXTENDED]))]


@router.get("/questionnaire")
def academic_questionnaire(discipline: str | None = None, version: Literal["diagnostico-1", "diagnostico-2"] = VERSION):
    if discipline is not None and discipline not in DISCIPLINES:
        raise HTTPException(404, "Disciplina desconhecida.")
    return {"version": version, "disciplines": DISCIPLINES, "questions": [
        {"id": key, "discipline": area, "topic": topic, "prompt": prompt, "choices": choices,
         "difficulty": LEVELS.get(key, "introdutória"), "source": "Autoral — Proficiência"}
        for key, area, topic, prompt, choices, _, _ in BANKS[version] if discipline is None or area == discipline
    ]}


@router.post("/evaluations")
def academic_evaluation(body: Submission, response: Response):
    response.headers["Cache-Control"] = "no-store"
    items = {row[0]: row for row in BANKS[body.version]}
    seen = set()
    feedback = []
    results = defaultdict(list)
    for answer in body.answers:
        if answer.id not in items or answer.id in seen:
            raise HTTPException(422, "Questão acadêmica desconhecida ou repetida.")
        seen.add(answer.id)
        key, discipline, topic, _, choices, correct, explanation = items[answer.id]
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
    return {"version": body.version, "answered": len(feedback), "correct": sum(item["correct"] for item in feedback),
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


AREAS = ("matematica", "natureza", "linguagens", "humanas", "redacao")
PEDAGOGICAL_AREAS = {
    "tecnologia": ("matematica",), "saude": ("natureza",), "direito": ("humanas", "redacao"),
    "engenharia": ("matematica", "natureza"), "negocios": ("matematica", "linguagens"),
    "educacao": ("linguagens", "humanas"), "psicologia": ("humanas", "natureza"),
    "design": ("linguagens",), "comunicacao": ("linguagens", "redacao"),
    "humanas": ("humanas", "redacao"), "exatas": ("matematica", "natureza"),
    "biologicas": ("natureza",), "agrarias": ("natureza", "matematica"),
}
PEDAGOGICAL_COURSES = {
    "medicina": ("natureza", "matematica"), "sistemas de informacao": ("matematica", "linguagens"),
    "pedagogia": ("linguagens", "redacao"), "psicologia": ("humanas", "natureza"),
}


class Preparation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scores: dict[EnemArea, Score] = Field(default_factory=dict)
    target: Annotated[float, Field(gt=0, le=1000, allow_inf_nan=False)] | None = None
    offer_id: Annotated[str, Field(max_length=250)] | None = None
    reference: Annotated[int, Field(ge=0, le=1000)] | None = None
    observed: dict[EnemArea, Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)] | None] | None = None
    goal_area: Annotated[str, Field(max_length=40)] | None = None
    goal_course: Annotated[str, Field(max_length=150)] | None = None


@router.post("/preparation")
def preparation(body: Preparation, response: Response):
    response.headers["Cache-Control"] = "no-store"
    references = []
    if body.offer_id and not body.offer_id.startswith("official-"):
        with snapshot() as (db, _):
            offer = db.execute(
                "SELECT ies_code, course_code, campus_code FROM institutions WHERE id = ?", (body.offer_id,),
            ).fetchone() if db else None
        if offer:
            try:
                references = [item for item in admissions_for(offer["course_code"])
                              if (item.ies_code, item.course_code, item.campus_code)
                              == (offer["ies_code"], offer["course_code"], offer["campus_code"])]
            except (ValueError, OSError):
                raise HTTPException(503, "A fonte de referências de ingresso está indisponível.") from None
    selected = body.reference if body.reference is not None else (0 if len(references) == 1 else None)
    reference = references[selected] if selected is not None and selected < len(references) else None
    declared = reference.enem_weights if reference else {}
    weighted = (set(declared) == set(AREAS)
                and all(isfinite(weight) and weight >= 0 for weight in declared.values())
                and any(declared.values()))
    weights = declared if weighted else dict.fromkeys(AREAS, 1)
    if body.observed is not None:
        emphasized = PEDAGOGICAL_COURSES.get(course_key(body.goal_course or ""), PEDAGOGICAL_AREAS.get(body.goal_area, ()))
        suggested = {area: 1.5 if area in emphasized else 1 for area in AREAS}
        return {"study_areas": priority_rows(body.observed, weights if weighted else suggested),
                "weight_basis": "official" if weighted else "pedagogical" if emphasized else "equal",
                "method": "weighted" if weighted else "simple", "references": references,
                "reference": selected if reference else None}
    target = body.target if body.target is not None else reference.cutoff if reference else None
    complete = set(body.scores) == set(AREAS)
    total = sum(weights.values())
    mean = sum(body.scores[area] * weights[area] for area in AREAS) / total if complete else None
    gap = round(target - mean, 2) if target is not None and mean is not None else None
    details = []
    for area in AREAS:
        score = body.scores.get(area)
        minimum = reference.minimum_scores.get(area) if reference else None
        gain = min(50, 1000 - score) * weights[area] / total if complete else None
        details.append({"id": area, "score": score, "weight": declared.get(area),
                        "minimum": minimum, "below_minimum": minimum is not None and score is not None and score < minimum,
                        "possible_gain": round(gain, 2) if gain is not None else None})
    ordered = sorted(details, key=lambda item: (item["below_minimum"],
                     min(item["possible_gain"] or 0, gap) if gap is not None and gap > 0 else 0,
                     item["possible_gain"] or 0), reverse=True)
    priorities = [item["id"] for item in ordered if item["below_minimum"] or (gap is not None and gap > 0
                  and (item["possible_gain"] or 0) > 0)][:2]
    return {"current": round(mean, 2) if mean is not None else None,
            "method": "weighted" if weighted else "simple", "gap": gap, "target": target,
            "areas": details, "priorities": priorities, "references": references, "reference": selected if reference else None}
