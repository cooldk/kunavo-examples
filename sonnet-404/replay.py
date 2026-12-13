"""Capture the paths emitted by two real SDKs. All HTTP responses are fixtures."""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass

import anthropic
import httpx2
import openai

ORIGIN = "https://gateway.invalid"
MODEL = "claude-sonnet-5"  # An example exact ID, not a promise of availability.
OTHER = "other-protocol-only"
CATALOG = [MODEL, OTHER]


@dataclass(frozen=True)
class Case:
    name: str
    client: str
    suffix: str
    model: str = MODEL


CASES = (
    Case("duplicate version", "anthropic", "/v1"),
    Case("missing version", "openai", ""),
    Case("unlisted alias", "anthropic", "", "sonnet"),
    Case("listed, wrong endpoint", "openai", "/v1", OTHER),
    Case("messages baseline", "anthropic", ""),
    Case("chat baseline", "openai", "/v1"),
)


@dataclass(frozen=True)
class Observation:
    name: str
    client: str
    base_url: str
    get_path: str
    get_status: int
    post_path: str
    post_status: int
    sent_model: str
    in_first_page: bool | None
    first_check: str


def first_check(path: str, status: int, listed: bool | None) -> str:
    """Pick an investigation, never infer access or outage from a 404."""
    if status != 404:
        return "success" if 200 <= status < 300 else "inspect HTTP error"
    if path.startswith("/v1/v1/"):
        return "duplicate /v1"
    if path in ("/chat/completions", "/messages"):
        return "missing /v1"
    if listed is False:
        return "check exact ID, aliases and pagination"
    if listed is None:
        return "inspect catalog response"
    return "check endpoint support and access"


def fixture(req: httpx2.Request, model: str | None) -> httpx2.Response:
    """Model a gateway with two inference paths and a two-ID catalog."""
    path = req.url.path
    if req.method == "GET" and path == "/v1/models":
        return httpx2.Response(200, json={
            "object": "list", "has_more": False,
            "data": [
                {"id": item, "type": "model", "display_name": item,
                 "object": "model", "owned_by": "fixture",
                 "created": 0, "created_at": "1970-01-01T00:00:00Z"}
                for item in CATALOG
            ],
        })
    if req.method == "POST" and model == MODEL:
        if path == "/v1/messages":
            return httpx2.Response(200, json={
                "id": "msg_fixture", "type": "message", "model": MODEL,
                "role": "assistant", "content": [{"type": "text", "text": "ok"}],
                "stop_reason": "end_turn", "stop_sequence": None,
                "usage": {"input_tokens": 1, "output_tokens": 1},
            })
        if path == "/v1/chat/completions":
            return httpx2.Response(200, json={
                "id": "chatcmpl_fixture", "object": "chat.completion",
                "model": MODEL, "created": 0,
                "choices": [{"index": 0, "finish_reason": "stop",
                             "message": {"role": "assistant", "content": "ok"}}],
            })
    # Deliberately indistinguishable bodies. The method, path and model give context.
    return httpx2.Response(404, json={
        "type": "error",
        "error": {"type": "not_found_error", "message": "not found"},
    })


def replay(case: Case) -> Observation:
    calls: list[tuple[str, str, int, str | None]] = []

    def record(req: httpx2.Request) -> httpx2.Response:
        if req.url.host != "gateway.invalid":
            raise ValueError("Unexpected host in mock request")
        model = json.loads(req.content)["model"] if req.method == "POST" else None
        response = fixture(req, model)
        calls.append((req.method, req.url.path, response.status_code, model))
        return response

    sdk = {"anthropic": anthropic.Anthropic, "openai": openai.OpenAI}[case.client]
    base = ORIGIN + case.suffix
    transport = httpx2.MockTransport(record)
    with sdk(
        api_key="offline-fixture", base_url=base, max_retries=0,
        http_client=httpx2.Client(transport=transport, trust_env=False),
    ) as client:
        try:
            ids = {item.id for item in client.models.list().data}
        except (anthropic.NotFoundError, openai.NotFoundError):
            ids = None
        # Even when discovery failed, exercise POST against the in-memory stub.
        endpoint = client.messages if case.client == "anthropic" else client.chat.completions
        try:
            endpoint.create(
                model=case.model, max_tokens=8,
                messages=[{"role": "user", "content": "synthetic"}],
            )
        except (anthropic.NotFoundError, openai.NotFoundError):
            pass

    if [call[0] for call in calls] != ["GET", "POST"]:
        raise RuntimeError("SDK request sequence changed")
    (_, get_path, get_status, _), (_, post_path, status, sent) = calls
    if not isinstance(sent, str):
        raise RuntimeError("Expected a serialized model ID")
    listed = None if ids is None else sent in ids
    return Observation(case.name, case.client, base, get_path, get_status,
                       post_path, status, sent, listed, first_check(post_path, status, listed))


if __name__ == "__main__":
    print(json.dumps([asdict(replay(case)) for case in CASES], indent=2))
