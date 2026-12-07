"""Compare native BentoML response bodies with actual SSE-client decoding.

Synthetic text only. No model, key, cloud, HTTP listener, or external request.
Run normally: the first process re-execs this file in a minimal child environment.
"""
import os
import subprocess
import sys

if __name__ == "__main__" and sys.argv[1:] != ["--isolated-worker"]:
    # Only these non-credential settings cross the child boundary. Do not copy
    # API keys, BentoCloud configuration, proxies or tracing exporter settings.
    child_env = {name: os.environ[name] for name in ("PATH", "TMPDIR", "LANG") if name in os.environ}
    raise SystemExit(subprocess.run([sys.executable, __file__, "--isolated-worker"], env=child_env).returncode)

import asyncio
import importlib.metadata as metadata
import json
import socket
import tempfile
from typing import AsyncGenerator

sandbox = tempfile.TemporaryDirectory(prefix="bentoml-framing-fixture-")
os.environ["BENTOML_HOME"] = sandbox.name
os.environ["BENTOML_DO_NOT_TRACK"] = "true"

connection_attempts = []
def deny_connection(*args, **kwargs):
    connection_attempts.append("Python socket connection attempted")
    raise RuntimeError("This fixture must not open socket connections")

# Guard installed before third-party imports. This is not an OS network sandbox:
# DNS/UDP, native code and unrelated subprocess networking are not intercepted.
socket.socket.connect = deny_connection
socket.socket.connect_ex = deny_connection
socket.create_connection = deny_connection

import bentoml
import httpx
from httpx_sse import EventSource, SSEError
from pydantic import BaseModel

class Delta(BaseModel):
    seq: int
    text: str

# Newlines live inside JSON strings; UTF-8 characters make byte-splitting real.
PAYLOAD = [{"seq": 1, "text": "你\nA"}, {"seq": 2, "text": "🙂\r\nB"}]

@bentoml.service(metrics={"enabled": False}, tracing={"sample_rate": 0.0})
class FramingFixture:
    @bentoml.api
    async def raw_text(self) -> AsyncGenerator[str, None]:
        for item in PAYLOAD:
            yield item["text"]

    @bentoml.api
    async def objects(self) -> AsyncGenerator[Delta, None]:
        for item in PAYLOAD:
            yield Delta(**item)

    @bentoml.api
    async def explicit_sse(self) -> AsyncGenerator[str, None]:
        for item in PAYLOAD:
            data = Delta(**item).model_dump_json()
            yield f"id: {item['seq']}\nevent: delta\ndata: {data}\n\n"

class ReplayBody(httpx.AsyncByteStream):
    def __init__(self, chunks):
        self.chunks = chunks
    async def __aiter__(self):
        for chunk in self.chunks:
            yield chunk

async def decode_sse(chunks, content_type):
    # Real httpx-sse parser; only the already-observed body's fragmentation is
    # synthetic. Response iteration is in memory, without HTTP transport.
    response = httpx.Response(200, headers={"content-type": content_type}, stream=ReplayBody(chunks))
    try:
        return [{"id": event.id, "event": event.event, "data": event.data}
                async for event in EventSource(response).aiter_sse()]
    finally:
        await response.aclose()

checks = []
def check(condition, name):
    if not condition:
        raise AssertionError(name)
    checks.append(name)

async def main():
    app = FramingFixture.to_asgi()
    observed = {}
    async def capture(scope, receive, send):
        frames = []
        async def record(message):
            if message["type"] == "http.response.body" and message.get("body"):
                frames.append(message["body"])
            await send(message)
        await app(scope, receive, record)
        observed[scope["path"]] = frames

    native = []
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=capture)
        async with httpx.AsyncClient(transport=transport, base_url="http://fixture.invalid", trust_env=False) as client:
            for route in ("raw_text", "objects", "explicit_sse"):
                response = await client.post("/" + route, json={})
                frames = observed["/" + route]
                check(response.status_code == 200, route + ": native status")
                check(response.headers["content-type"].split(";")[0] == "text/event-stream", route + ": native content type")
                check(b"".join(frames) == response.content, route + ": ASGI capture matches client body")
                check(len(frames) == 2, route + ": two native nonempty ASGI body messages")
                plans = {"asgi_messages": frames, "coalesced": [response.content],
                         "one_byte": [bytes([b]) for b in response.content]}
                results = {}
                for name, chunks in plans.items():
                    events = await decode_sse(chunks, response.headers["content-type"])
                    if route == "explicit_sse":
                        check([e["id"] for e in events] == ["1", "2"], route + ": IDs under " + name)
                        check([e["event"] for e in events] == ["delta", "delta"], route + ": event names under " + name)
                        check([json.loads(e["data"]) for e in events] == PAYLOAD, route + ": data under " + name)
                    else:
                        check(events == [], route + ": no framed SSE events under " + name)
                    results[name] = {"input_chunks": len(chunks), "decoded_events": len(events)}
                native.append({"route": route, "status": response.status_code,
                               "content_type": response.headers["content-type"],
                               "asgi_body_bytes": [len(frame) for frame in frames],
                               "body_utf8": response.text, "sse_parser": results})

    check(native[0]["body_utf8"] == "".join(x["text"] for x in PAYLOAD), "raw text unchanged")
    expected_objects = "".join(Delta(**x).model_dump_json() for x in PAYLOAD)
    check(native[1]["body_utf8"] == expected_objects, "native object serialization is concatenated JSON here")
    try:
        json.loads(native[1]["body_utf8"])
    except json.JSONDecodeError as error:
        check(error.msg == "Extra data", "concatenated objects are not one JSON document")
    else:
        raise AssertionError("unexpected single JSON document")

    # Negative control: the SSE parser is not merely accepting arbitrary bodies.
    try:
        await decode_sse([native[2]["body_utf8"].encode()], "text/plain")
    except SSEError:
        wrong_header_rejected = True
    else:
        wrong_header_rejected = False
    check(wrong_header_rejected, "SSE parser rejects an incorrect response content type")
    check(not connection_attempts, "no guarded socket connection attempts")
    print(json.dumps({"versions": {name: metadata.version(name) for name in ("bentoml", "httpx", "httpx-sse", "pydantic", "starlette")},
                      "python": sys.version.split()[0], "fixture": "synthetic text; native BentoML service and SSE parser",
                      "native_responses": native, "wrong_header_control": "rejected",
                      "checks_passed": len(checks), "guarded_socket_attempts": len(connection_attempts),
                      "boundary": "in-process ASGI; recorded ASGI body messages are not TCP packets; replay fragmentation is synthetic"},
                     ensure_ascii=False, indent=2))

if __name__ == "__main__":
    try:
        asyncio.run(main())
    finally:
        sandbox.cleanup()
