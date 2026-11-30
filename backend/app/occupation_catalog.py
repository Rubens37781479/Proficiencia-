"""Occupational metadata boundary. Providers only receive public catalog IDs."""

from typing import Protocol

from .catalog import AREAS


class OccupationCatalog(Protocol):
    def describe(self, area: str) -> dict[str, list[str]]: ...


class LocalOccupationCatalog:
    def describe(self, area: str) -> dict[str, list[str]]:
        data = AREAS[area]
        return {
            "specialties": [label for label, _ in data.specialties],
            "skills": list(data.skills),
            "dimensions": list(data.profile),
        }


def get_occupation_catalog() -> OccupationCatalog:
    return LocalOccupationCatalog()
