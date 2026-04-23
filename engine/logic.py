"""Logic Evaluator — walks the flow graph and decides what to execute."""
from __future__ import annotations
import json
from typing import Any


class FlowLogic:
    def __init__(self, nodes: list[dict[str, Any]]) -> None:
        # Build lookup by id
        self._nodes: dict[str, dict[str, Any]] = {n["id"]: n for n in nodes}

    def get_triggers(self) -> list[dict[str, Any]]:
        return [n for n in self._nodes.values() if n["type"] == "TRIGGER"]

    def get_config(self, node_id: str) -> dict[str, Any]:
        node = self._nodes.get(node_id, {})
        raw = node.get("config_json", "{}")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {}

    def evaluate_condition(self, expression: str, context: dict[str, Any]) -> bool:
        """Evaluate a simple boolean expression with limited context variables."""
        try:
            return bool(eval(expression, {"__builtins__": {}}, context))  # noqa: S307
        except Exception:
            return False
