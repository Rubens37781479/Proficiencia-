from collections import defaultdict
from .catalog import AREAS, Question


MODES = {"breve": 5, "foco": 8}
SITUATIONS = (
    "Acompanhar um projeto de {field} para observar como a equipe toma decisões.",
    "Pesquisar um problema real em {field} e comparar duas formas de investigá-lo.",
    "Conversar com pessoas sobre uma dificuldade em {field} e registrar suas necessidades.",
    "Desenhar uma solução inicial para um desafio de {field} e pedir retorno antes de continuar.",
)


def adaptive_selection(area: str, mode: str) -> tuple[tuple[Question, str], ...]:
    specialties = AREAS[area].specialties
    bank = [(prompt, label) for label, prompt in specialties]
    bank += [(situation.format(field=label.lower()), label)
             for situation in SITUATIONS for label, _ in specialties]
    bank = bank[:15]
    if mode == "foco":
        indices = list(range(MODES[mode]))
    else:
        indices = [0, 1, 2, len(specialties), len(specialties) + 1]
    return tuple(
        (Question(f"{area}-adapt-{index + 1}", bank[index][0], (area,), ""), bank[index][1])
        for index in indices
    )


def summarize(items: tuple[tuple[Question, str], ...], answers: dict[str, int]) -> list[dict]:
    groups = defaultdict(list)
    for question, label in items:
        if question.id in answers:
            groups[label].append(answers[question.id])
    return sorted((
        {"id": next(q.id for q, name in items if name == label),
         "label": label, "score": round(25 * sum(values) / len(values))}
        for label, values in groups.items()
    ), key=lambda row: (-row["score"], row["id"]))
