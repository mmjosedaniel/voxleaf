"""Load the frozen summary schemas and their offline references."""

from __future__ import annotations

import json
from collections.abc import Mapping
from pathlib import Path
from typing import Any, Final, cast

from referencing import Registry, Resource

_V1_SCHEMA_PATH: Final = (
    Path(__file__).resolve().parents[3]
    / "benchmarks"
    / "tts"
    / "schemas"
    / "summary-v1.schema.json"
)
_V2_SCHEMA_PATH: Final = _V1_SCHEMA_PATH.with_name("summary-v2.schema.json")

type JsonSchema = bool | Mapping[str, Any]


class SummaryValidationError(ValueError):
    """Content-free summary rejection."""

    def __init__(self, code: str) -> None:
        super().__init__(f"tts-benchmark-summary:{code}")
        self.code = code


def schema_registry() -> Registry[JsonSchema]:
    registry: Registry[JsonSchema] = Registry()
    for path, identifier in (
        (_V1_SCHEMA_PATH, "urn:voxleaf:benchmark:tts-feasibility-summary:v1"),
        (_V2_SCHEMA_PATH, "urn:voxleaf:benchmark:tts-feasibility-summary:v2"),
    ):
        schema = load_schema(path)
        resource = cast(
            Resource[JsonSchema],
            Resource.from_contents(cast(Mapping[str, Any], schema)),
        )
        registry = registry.with_resource(identifier, resource)
    return registry


def load_schema(path: Path) -> Mapping[str, object]:
    value = cast(object, json.loads(path.read_text(encoding="utf-8")))
    if not isinstance(value, dict):
        raise SummaryValidationError("invalid-schema")
    return cast(Mapping[str, object], value)
