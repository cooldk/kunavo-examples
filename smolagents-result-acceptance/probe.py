"""Native smolagents result-acceptance fixtures. No provider, key, or live model."""

from __future__ import annotations

import json
import platform
import socket
from contextlib import contextmanager
from importlib.metadata import version
from unittest.mock import patch

from smolagents import Model, ToolCallingAgent
from smolagents.models import (
    ChatMessage,
    ChatMessageToolCall,
    ChatMessageToolCallFunction,
    MessageRole,
)


# This trusted, immutable input belongs to the application, not agent.state.
# The agent is deliberately told the input; secrecy is not the boundary.
REFERENCE_INPUT = (1, 2, 3)


def valid_content(value: object) -> bool:
    """Accept only this tiny task's exact schema and independently computed values."""
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except (ValueError, TypeError):
            return False
    if not isinstance(value, dict) or set(value) != {"count", "sum"}:
        return False
    # bool is a subclass of int, so isinstance(value, int) would be too loose.
    if any(type(value[key]) is not int for key in ("count", "sum")):
        return False
    return value == {"count": len(REFERENCE_INPUT), "sum": sum(REFERENCE_INPUT)}


class ScriptedModel(Model):
    """Return a synthetic final_answer tool call, then optional fallback text."""

    def __init__(self, answer: dict, fallback: str | None):
        super().__init__(model_id="offline-fixture")
        self.answer = answer
        self.fallback = fallback
        self.call_kinds: list[str] = []

    def generate(self, messages, tools_to_call_from=None, **kwargs):
        if tools_to_call_from:
            self.call_kinds.append("tool_call")
            if len(self.call_kinds) != 1:
                raise RuntimeError("fixture received an unexpected action call")
            return ChatMessage(
                role=MessageRole.ASSISTANT,
                tool_calls=[
                    ChatMessageToolCall(
                        function=ChatMessageToolCallFunction(
                            name="final_answer", arguments={"answer": self.answer}
                        ),
                        id="fixture-final",
                        type="function",
                    )
                ],
            )
        self.call_kinds.append("fallback_text")
        if self.fallback is None or len(self.call_kinds) != 2:
            raise RuntimeError("fixture received an unexpected fallback call")
        return ChatMessage(role=MessageRole.ASSISTANT, content=self.fallback)


@contextmanager
def guard_tcp_after_imports():
    """Guard these Python TCP entry points; this is NOT an OS network sandbox."""
    attempts: list[str] = []

    def reject(*args, **kwargs):
        attempts.append("blocked TCP attempt")
        raise RuntimeError("TCP access is not part of this fixture")

    with (
        patch.object(socket.socket, "connect", reject),
        patch.object(socket.socket, "connect_ex", reject),
        patch.object(socket, "create_connection", reject),
    ):
        yield attempts


def run_case(name: str, answer: dict, fallback: str | None, use_internal_check: bool):
    model = ScriptedModel(answer=answer, fallback=fallback)
    checks: list[bool] = []

    def check_answer(value, memory, *, agent):
        accepted = valid_content(value)
        checks.append(accepted)
        if not accepted:
            raise ValueError("Answer does not match the independently computed reference")
        return True

    agent = ToolCallingAgent(
        tools=[],
        model=model,
        max_steps=1,
        final_answer_checks=[check_answer] if use_internal_check else [],
        verbosity_level=-1,
        return_full_result=True,
    )
    result = agent.run("For [1, 2, 3], return a dictionary containing count and sum.")
    content_ok = valid_content(result.output)
    state_ok = result.state == "success"
    return {
        "case": name,
        "internal_check_enabled": use_internal_check,
        "internal_check_results": checks,
        "model_calls": model.call_kinds,
        "output": result.output,
        "state": result.state,
        "state_only_accepts": state_ok,
        "content_only_accepts": content_ok,
        "application_accepts": state_ok and content_ok,
    }


def main():
    assert version("smolagents") == "1.26.0", "Run with the pinned library version"
    good = {"count": 3, "sum": 6}
    bad = {"count": 3, "sum": 999}
    with guard_tcp_after_imports() as network_attempts:
        rows = [
            run_case("success_correct", good, None, True),
            run_case("success_wrong", bad, None, False),
            run_case("exhausted_correct", bad, json.dumps(good), True),
            run_case("exhausted_wrong", bad, json.dumps(bad), True),
        ]
    by_name = {row["case"]: row for row in rows}
    assert network_attempts == []
    assert [row["state"] for row in rows] == [
        "success", "success", "max_steps_error", "max_steps_error"
    ]
    assert [row["content_only_accepts"] for row in rows] == [True, False, True, False]
    assert [row["application_accepts"] for row in rows] == [True, False, False, False]
    assert by_name["success_wrong"]["state_only_accepts"] is True
    assert by_name["exhausted_correct"]["content_only_accepts"] is True
    assert [row["model_calls"] for row in rows] == [
        ["tool_call"], ["tool_call"],
        ["tool_call", "fallback_text"], ["tool_call", "fallback_text"],
    ]
    assert [row["internal_check_results"] for row in rows] == [[True], [], [False], [False]]
    # The fallback output differs from the answer the internal callback rejected.
    assert by_name["exhausted_correct"]["output"] == json.dumps(good)
    assert not valid_content({"count": 3, "sum": True})
    assert not valid_content({"count": 3, "sum": 6, "extra": "untrusted"})
    assert not valid_content('{"count":3,"sum":')
    assert not valid_content({"count": 3, "sum": "6"})
    print(json.dumps({
        "smolagents": version("smolagents"),
        "python": platform.python_version(),
        "model_boundary": "synthetic scripted responses; no provider or API key",
        "network_guard": "Python TCP entry points guarded after imports; not an OS sandbox",
        "guarded_tcp_attempts": len(network_attempts),
        "trusted_reference": {"count": len(REFERENCE_INPUT), "sum": sum(REFERENCE_INPUT)},
        "cases": rows,
        "checks": "all 14 assertions passed",
    }, indent=2))


if __name__ == "__main__":
    main()
