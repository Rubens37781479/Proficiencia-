"""Stateless form generation and evidence-based academic scoring."""
import json
import os
import random
import re
import secrets
from collections import defaultdict
from dataclasses import replace
from math import isfinite

from .catalog import CHOICES
from .integrated_bank import ITEMS
from .vocational_bank import QUESTIONS_60

VERSION = "geral-5"
ACADEMIC_VERSION = "ipu-1"
INTERESTS = "Interesses profissionais"
ACADEMIC = "Conhecimentos acadêmicos"
HABITS = "Hábitos e dificuldades"
SKIP = "Não sei ou prefiro não responder"
LABELS = {
    "matematica": "Matemática e suas Tecnologias",
    "natureza": "Ciências da Natureza e suas Tecnologias",
    "linguagens": "Linguagens, Códigos e suas Tecnologias",
    "humanas": "Ciências Humanas e suas Tecnologias",
    "redacao": "Competências de redação",
}
MIN_ITEMS = 2
MIN_AREAS = 3
LIMITS = tuple(float(value) for value in os.getenv("PROFICIENCIA_PRIORITY_BANDS", "15,9,5").split(","))
IPU_WEIGHTS = json.loads(os.getenv("PROFICIENCIA_IPU_WEIGHTS", "{}")) or dict.fromkeys(LABELS, 1)
if (len(LIMITS) != 3 or not all(isfinite(x) and 0 <= x <= 100 for x in LIMITS)
        or list(LIMITS) != sorted(set(LIMITS), reverse=True)):
    raise ValueError("Limites de prioridade inválidos.")
if (set(IPU_WEIGHTS) != set(LABELS) or not all(isinstance(x, (int, float)) and isfinite(x) and 0 < x <= 1000
                                              for x in IPU_WEIGHTS.values())):
    raise ValueError("Pesos do IPU inválidos.")

FORMS = (
    """
    ambiente-1 ambiente-4 ambiente-7 ambiente-8 criatividade-1 criatividade-10 criatividade-3 criatividade-4
    criatividade-5 criatividade-6 criatividade-7 criatividade-8 interesses-1 interesses-10 interesses-2 interesses-4
    interesses-5 interesses-8 investigacao-10 investigacao-6 investigacao-9 organizacao-10 organizacao-2
    organizacao-3 organizacao-6 organizacao-8 organizacao-9 relacoes-5 relacoes-7 relacoes-9
    """,
    """
    ambiente-10 ambiente-2 ambiente-3 ambiente-5 ambiente-8 criatividade-10 criatividade-2 criatividade-3
    criatividade-4 criatividade-6 criatividade-7 interesses-10 interesses-2 interesses-3 interesses-4 interesses-5
    interesses-7 interesses-8 investigacao-10 investigacao-2 investigacao-7 organizacao-1 organizacao-10
    organizacao-4 organizacao-5 organizacao-7 organizacao-8 relacoes-2 relacoes-3 relacoes-8
    """,
)
INTEREST_BANK = {question.id: question for question in QUESTIONS_60}
SHARED_INTERESTS = {
    "ambiente-1": ("agrarias",),
    "criatividade-3": ("design",),
    "criatividade-5": ("educacao",),
    "criatividade-6": ("biologicas",),
    "criatividade-8": ("comunicacao",),
    "interesses-2": ("psicologia",),
    "interesses-7": ("saude",),
    "interesses-8": ("tecnologia",),
    "investigacao-2": ("agrarias",),
    "investigacao-7": ("exatas",),
    "organizacao-3": ("negocios",),
    "organizacao-7": ("negocios",),
    "organizacao-10": ("direito",),
    "relacoes-2": ("comunicacao",),
    "relacoes-3": ("humanas",),
}
SHARED_PROMPTS = {
    "interesses-8": "Montar um protótipo físico ou digital para tornar um recurso mais fácil de usar.",
    "organizacao-10": "Planejar a coleta de dados de um estudo e combinar como respeitar as regras de consentimento.",
}
HABIT_ITEMS = (
    ("Qual área você sente mais necessidade de praticar?", (*LABELS.values(), "Nenhuma em especial")),
    ("Em uma semana comum, com que frequência você estuda fora das aulas?",
     ("Raramente", "1 a 2 dias", "3 a 4 dias", "5 dias ou mais", "Prefiro não responder")),
    ("Como você costuma organizar o que vai estudar?",
     ("Escolho na hora", "Anoto algumas tarefas", "Uso um plano simples", "Ajusto meu plano conforme avanço", "Prefiro não responder")),
    ("Ao ler um texto longo, com que frequência você perde o fio da ideia principal?",
     ("Quase sempre", "Muitas vezes", "Às vezes", "Raramente", "Prefiro não responder")),
    ("Quando um problema parece difícil, por onde você costuma começar?",
     ("Espero ver a solução", "Tento uma conta de imediato", "Separo dados e objetivo", "Comparo estratégias", "Prefiro não responder")),
)


def form_id():
    counts = (int(os.getenv("PROFICIENCIA_INTEREST_ITEMS", "30")),
              int(os.getenv("PROFICIENCIA_ITEMS_PER_ENEM_AREA", "5")),
              int(os.getenv("PROFICIENCIA_HABIT_ITEMS", "5")))
    token = "-".join(map(str, (*counts, secrets.token_hex(8))))
    parse_form(token)
    return token


def parse_form(token):
    if not re.fullmatch(r"[0-9]{2}-[0-9]-[0-9]-[a-f0-9]{16}", token or ""):
        raise ValueError("Formato da avaliação inválido.")
    raw_v, raw_a, raw_h, seed = token.split("-")
    v, a, h = int(raw_v), int(raw_a), int(raw_h)
    if not (26 <= v <= 60 and 3 <= a <= 6 and 1 <= h <= 5):
        raise ValueError("Distribuição da avaliação inválida.")
    return v, a, h, int(seed, 16)


def build_form(token):
    vocational_count, academic_count, habits_count, seed = parse_form(token)
    rng = random.Random(seed)
    curated = [INTEREST_BANK["v4-" + item] for item in FORMS[seed % len(FORMS)].split()]
    required, additional, by_area = [], [], defaultdict(int)
    for question in curated:
        area = question.areas[0]
        (required if by_area[area] < 2 else additional).append(question)
        by_area[area] += 1
    outside = [item for item in QUESTIONS_60 if item not in curated]
    rng.shuffle(outside)
    interests = (required + additional + outside)[:vocational_count]
    rng.shuffle(interests)
    interests = [replace(q, areas=(*q.areas, *SHARED_INTERESTS.get(q.id[3:], ())),
                         prompt=SHARED_PROMPTS.get(q.id[3:], q.prompt)) for q in interests]
    knowledge = []
    for items in ITEMS.values():
        core = items[:4]
        if academic_count == 3:
            selected = [core[0], rng.choice(core[1:3]), core[3]]
        elif academic_count == 5:
            selected = [*core, rng.choice(items[4:])]
        else:
            selected = items if academic_count == 6 else core
        knowledge.extend(selected)
    rng.shuffle(knowledge)
    habits = [dict(id=f"h5-{index}", prompt=prompt, choices=choices, category=HABITS)
              for index, (prompt, choices) in enumerate(HABIT_ITEMS[:habits_count], 1)]
    public = [
        *(dict(id=q.id, prompt=q.prompt, category=INTERESTS) for q in interests),
        *(dict(id=q.id, prompt=q.prompt, choices=(*q.choices, SKIP), category=ACADEMIC) for q in knowledge),
        *habits,
    ]
    return tuple(interests), knowledge, public


def priority_rows(scores, official=None):
    weights = official if (official and set(official) == set(LABELS) and sum(official.values()) > 0) else dict.fromkeys(LABELS, 1)
    total = sum(weights[key] for key, score in scores.items() if score is not None)
    rows = []
    for key, label in LABELS.items():
        score = scores.get(key)
        weight = weights[key] / total if total and score is not None else None
        priority = round((100 - score) * weight, 2) if weight is not None else None
        label_name = (
            "Dados insuficientes" if score is None else "Prioridade alta" if priority is not None and priority >= LIMITS[0]
            else "Precisa de reforço" if priority is not None and priority >= LIMITS[1]
            else "Continue evoluindo" if score < 80 or (priority or 0) >= LIMITS[2] else "Bom desempenho observado"
        )
        rows.append({"id": key, "label": label, "priority": priority, "relative_weight": weight, "classification": label_name})
    return sorted(rows, key=lambda row: row["priority"] if row["priority"] is not None else -1, reverse=True)


def academic_result(questions, answers):
    areas = {}
    for key in LABELS:
        assigned = [question for question in questions if question.area == key]
        observed = [question for question in assigned if answers.get(question.id, 4) < len(question.choices)]
        right = [question for question in observed if answers[question.id] == question.correct]
        wrong = [question for question in observed if question not in right]
        areas[key] = {"correct": len(right), "answered": len(observed), "total": len(assigned),
                      "score": round(100 * len(right) / len(observed), 2) if len(observed) >= MIN_ITEMS else None,
                      "strengths": list(dict.fromkeys(question.topic for question in right)) if len(observed) >= MIN_ITEMS else [],
                      "topics": list(dict.fromkeys(question.topic for question in wrong)) if len(observed) >= MIN_ITEMS else []}
    scores = {key: value["score"] for key, value in areas.items() if value["score"] is not None}
    observed_total = sum(area["answered"] for area in areas.values())
    ipu = (round(sum(value * IPU_WEIGHTS[key] for key, value in scores.items()) / sum(IPU_WEIGHTS[key] for key in scores), 2)
           if len(scores) >= MIN_AREAS else None)
    declared = answers.get("h5-1")
    habits = []
    for item_id, advice in {
        "h5-2": "Planeje blocos curtos em dias fixos para criar regularidade.",
        "h5-3": "Antes de começar, anote um tema e uma tarefa de revisão.",
        "h5-4": "Ao ler textos longos, anote a ideia principal de cada trecho.",
        "h5-5": "Antes de calcular, identifique os dados e o que o problema pede.",
    }.items():
        if answers.get(item_id) in (0, 1):
            habits.append(advice)
    return {
        "version": ACADEMIC_VERSION, "ipu": ipu, "answered": observed_total, "total": len(questions),
        "status": "complete" if observed_total == len(questions) else "partial" if ipu is not None else "insufficient",
        "areas": [{**row, **areas[row["id"]]} for row in priority_rows(scores)],
        "declared": list(LABELS.values())[declared] if declared is not None and declared < len(LABELS) else None,
        "habits": habits,
        "feedback": [
            {"id": q.id, "area": q.area, "topic": q.topic, "skill": q.skill, "difficulty": q.difficulty,
             "source": q.source, "prompt": q.prompt, "expected": q.choices[q.correct], "explanation": q.explanation,
             "correct": answers.get(q.id) == q.correct, "answered": answers.get(q.id, 4) < len(q.choices)}
            for q in questions
        ],
    }
