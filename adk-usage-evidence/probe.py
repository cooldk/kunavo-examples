"""Model-free ADK usage evidence probe; synthetic responses, no billed calls.

MIT example maintained by Kunavo, prepared with AI assistance.
This is an application-side accounting demonstration, not an ADK bug report.
"""
from __future__ import annotations

import asyncio
import importlib.metadata
import json
import logging
import socket
from typing import AsyncGenerator

from google.adk.agents import LlmAgent
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.events import Event
from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_response import LlmResponse
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types


def usage(prompt: int | None, output: int | None, total: int | None):
    return types.GenerateContentResponseUsageMetadata(
        prompt_token_count=prompt, candidates_token_count=output,
        total_token_count=total,
    )


def response(text: str, tokens=None, *, partial: bool = False):
    return LlmResponse(
        content=types.Content(role="model", parts=[types.Part(text=text)]),
        usage_metadata=tokens, partial=partial,
    )


class ScriptedModel(BaseLlm):
    """Runs real ADK orchestration with explicitly synthetic model responses."""

    model: str = "offline-accounting-fixture"
    scenario: str

    async def generate_content_async(self, llm_request, stream=False) -> AsyncGenerator[LlmResponse, None]:
        if self.scenario == "reported":
            yield response("ok", usage(10, 3, 13))
        elif self.scenario == "zero":
            yield response("ok", usage(0, 0, 0))
        elif self.scenario == "missing":
            yield response("ok")
        elif self.scenario == "incomplete":
            yield response("ok", usage(10, None, None))
        elif self.scenario == "partial_then_final":
            yield response("o", usage(10, 1, 11), partial=True)
            yield response("k", usage(10, 2, 12), partial=True)
            yield response("ok", usage(10, 3, 13))
        elif self.scenario == "interrupted":
            yield response("o", usage(10, 1, 11), partial=True)
            raise RuntimeError("synthetic interruption before final response")
        else:
            raise AssertionError(self.scenario)


def evidence_row(scenario: str, events: list, error: str | None):
    # This probe has exactly one scripted model call per Runner invocation.
    # Production tool loops can contain multiple completed model responses and
    # require request-level identity, not this single-call selection rule.
    model_events = [e for e in events if e.author == "accounting_probe"]
    completed = [e for e in model_events if not e.partial and not e.error_code and e.content is not None]
    if len(completed) > 1:
        raise ValueError("This single-call example cannot collapse multiple model turns")
    final = completed[0] if completed else None
    u = final.usage_metadata if final else None
    fields = {name: getattr(u, name, None) if u else None for name in
              ("prompt_token_count", "candidates_token_count", "total_token_count")}
    measured = all(v is not None for v in fields.values())
    return {
        "scenario": scenario,
        "outcome": "unresolved" if error or any(e.error_code for e in model_events) or len(completed) != 1 else "completed",
        "events_seen": len(model_events),
        "partial_events_ignored": sum(bool(e.partial) for e in model_events),
        "completed_responses": len(completed),
        "error_events": sum(bool(e.error_code) for e in model_events),
        "usage_status": "reported" if measured else "incomplete" if u is not None else "unknown",
        **fields,
        "naive_sum_of_event_total_tokens": sum(
            e.usage_metadata.total_token_count or 0 for e in model_events if e.usage_metadata
        ),
        # Tokens do not establish a currency amount. No prices or invoice were used.
        "billed_cost_usd": None,
        "billed_cost_status": "unknown",
        "error": error,
    }


async def run_case(scenario: str):
    sessions = InMemorySessionService()
    session = await sessions.create_session(app_name="usage_probe", user_id="synthetic_user")
    agent = LlmAgent(name="accounting_probe", model=ScriptedModel(scenario=scenario))
    runner = Runner(app_name="usage_probe", agent=agent, session_service=sessions)
    events = []
    error = None
    try:
        async for event in runner.run_async(
            user_id="synthetic_user", session_id=session.id,
            new_message=types.Content(role="user", parts=[types.Part(text="synthetic fixture")]),
            run_config=RunConfig(streaming_mode=StreamingMode.SSE),
        ):
            events.append(event)
    except RuntimeError as exc:
        error = str(exc)
    persisted = await sessions.get_session(app_name="usage_probe", user_id="synthetic_user", session_id=session.id)
    row = evidence_row(scenario, events, error)
    row["persisted_model_events"] = sum(e.author == "accounting_probe" for e in persisted.events)
    return row


async def main():
    scenarios = ["reported", "zero", "missing", "incomplete", "partial_then_final", "interrupted"]
    rows = [await run_case(s) for s in scenarios]
    by = {r["scenario"]: r for r in rows}
    assert by["reported"]["total_token_count"] == 13
    assert by["zero"]["usage_status"] == "reported" and by["zero"]["total_token_count"] == 0
    assert by["missing"]["usage_status"] == "unknown" and by["missing"]["total_token_count"] is None
    assert by["incomplete"]["usage_status"] == "incomplete" and by["incomplete"]["candidates_token_count"] is None
    assert by["partial_then_final"]["total_token_count"] == 13
    assert by["partial_then_final"]["naive_sum_of_event_total_tokens"] == 36
    assert by["partial_then_final"]["partial_events_ignored"] == 2
    assert by["interrupted"]["outcome"] == "unresolved" and by["interrupted"]["total_token_count"] is None
    assert by["interrupted"]["completed_responses"] == 0
    assert by["interrupted"]["error_events"] == 1
    assert by["partial_then_final"]["persisted_model_events"] == 1
    assert by["interrupted"]["persisted_model_events"] == 1
    assert all(r["billed_cost_usd"] is None for r in rows)
    assert evidence_row("empty", [], None)["outcome"] == "unresolved"
    error_only = Event(author="accounting_probe", error_code="synthetic_error")
    assert evidence_row("error_only", [error_only], None)["outcome"] == "unresolved"
    print(json.dumps({"google_adk": importlib.metadata.version("google-adk"),
                      "google_genai": importlib.metadata.version("google-genai"),
                      "model_calls": "synthetic only",
                      "runtime_network_guard": "TCP connect/connect_ex/create_connection blocked after imports; not an OS sandbox",
                      "assertions_passed": 15, "rows": rows}, indent=2))


if __name__ == "__main__":
    # Import-time dependency loading is complete before installing the guard.
    # Guard common TCP connection paths after imports. This is not an OS
    # network sandbox and does not claim to intercept DNS or UDP APIs.
    def deny_connect(*args, **kwargs):
        raise AssertionError("Network access is forbidden during this model-free probe")
    logging.getLogger("google_adk").setLevel(logging.CRITICAL)
    socket.socket.connect = deny_connect
    socket.socket.connect_ex = deny_connect
    socket.create_connection = deny_connect
    asyncio.run(main())
