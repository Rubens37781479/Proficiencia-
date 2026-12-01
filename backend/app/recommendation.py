from dataclasses import dataclass
from fractions import Fraction
from typing import Mapping

from .catalog import DIMENSIONS, Question


@dataclass(frozen=True)
class Criteria:
    threshold: Fraction = Fraction(75)
    direct_share: Fraction = Fraction(4, 5)
    min_direct: int = 2
    min_dimension: int = 3
    explore_threshold: Fraction = Fraction(60)


class RecommendationEngine:
    def __init__(self, questions: tuple[Question, ...], profiles: Mapping[str, Mapping[str, int]],
                 criteria: Criteria = Criteria()):
        if not 0 <= criteria.threshold <= 100 or not 0 < criteria.direct_share < 1:
            raise ValueError("Limite ou proporção de pesos inválidos.")
        if criteria.min_direct < 2 or criteria.min_dimension < 1:
            raise ValueError("Mínimo de evidências inválido.")
        self.questions = {question.id: question for question in questions}
        if len(self.questions) != len(questions):
            raise ValueError("Perguntas duplicadas na configuração.")
        for question in questions:
            if (type(question.weight) is not int or question.weight <= 0
                    or not question.areas or len(set(question.areas)) != len(question.areas)
                    or not set(question.areas) <= profiles.keys()
                    or not self.valid_dimensions(question.dimensions)):
                raise ValueError(f"Configuração inválida para a pergunta {question.id}.")
        if any(
            not profile or not profile.keys() <= DIMENSIONS.keys()
            or any(type(weight) is not int or weight <= 0 for weight in profile.values())
            for profile in profiles.values()
        ):
            raise ValueError("Dimensões de área inválidas.")
        self.profiles = {area: dict(weights) for area, weights in profiles.items()}
        self.criteria = criteria

    @staticmethod
    def valid_dimensions(dimensions: str) -> bool:
        return bool(dimensions) and len(set(dimensions)) == len(dimensions) and set(dimensions) <= DIMENSIONS.keys()

    @staticmethod
    def mean(items: list[tuple[Question, int]]) -> Fraction:
        return Fraction(
            25 * sum(question.weight * value for question, value in items),
            sum(question.weight for question, _ in items),
        )

    def evaluate(self, answers: Mapping[str, int]) -> dict:
        for question_id, value in answers.items():
            if question_id not in self.questions or type(value) is not int or not 0 <= value <= 4:
                raise ValueError(f"Resposta inválida para {question_id}.")

        answered = [(question, answers[question_id])
                    for question_id, question in self.questions.items() if question_id in answers]
        dimensions = {}
        for code, label in DIMENSIONS.items():
            samples = [(question, value) for question, value in answered if code in question.dimensions]
            dimensions[code] = {
                "id": code, "label": label, "answered": len(samples),
                "score": self.mean(samples) if len(samples) >= self.criteria.min_dimension else None,
            }

        ranked = []
        insufficient = []
        for area, profile in self.profiles.items():
            direct = [(question, value) for question, value in answered if area in question.areas]
            supported = [dimensions[code] for code in profile if dimensions[code]["score"] is not None]
            if len(direct) < self.criteria.min_direct or not supported:
                insufficient.append(area)
                continue

            direct_score = self.mean(direct)
            profile_score = (
                sum(dimension["score"] * profile[dimension["id"]] for dimension in supported)
                / sum(profile[dimension["id"]] for dimension in supported)
            )
            score = direct_score * self.criteria.direct_share + profile_score * (1 - self.criteria.direct_share)
            evidence = sorted(direct, key=lambda item: (-item[1], item[0].id))
            ranked.append({
                "id": area, "score": score, "direct_score": direct_score, "profile_score": profile_score,
                "answered": len(direct), "dimensions": [dimension["id"] for dimension in supported],
                "evidence": [{"id": question.id, "prompt": question.prompt, "value": value}
                             for question, value in evidence],
            })

        ranked.sort(key=lambda area: (-area["score"], area["id"]))
        recommendations = []
        exploration = []
        affinities = []
        previous_score = None
        rank = 0
        for index, area in enumerate(ranked):
            exact_score = area["score"]
            if exact_score != previous_score:
                rank = index + 1
            previous_score = exact_score
            band = ("muito-alta" if exact_score >= 90 else "alta" if exact_score >= self.criteria.threshold
                    else "aprofundamento" if exact_score >= self.criteria.explore_threshold
                    else "moderado" if exact_score >= 40 else "baixo")
            affinity = {"id": area["id"], "score": float(exact_score), "band": band}
            affinities.append(affinity)
            if exact_score >= self.criteria.threshold:
                recommendations.append({**area, **affinity, "rank": rank,
                                        "direct_score": float(area["direct_score"]),
                                        "profile_score": float(area["profile_score"])})
            elif exact_score >= self.criteria.explore_threshold:
                exploration.append(affinity)

        return {
            "dimensions": [{**item, "score": float(item["score"]) if item["score"] is not None else None}
                           for item in dimensions.values()],
            "recommendations": recommendations,
            "exploration": exploration,
            "affinities": affinities,
            "insufficient": sorted(insufficient),
            "threshold": float(self.criteria.threshold),
            "answered": len(answered),
            "total": len(self.questions),
        }
