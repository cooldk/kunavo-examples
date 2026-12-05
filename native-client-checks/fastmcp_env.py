"""Four real FastMCP STDIO launches, using only synthetic environment values."""

import asyncio
import contextlib
import importlib.metadata
import importlib.util
import io
import json
import os
from pathlib import Path
import platform
import socket
import sys

NAME = "FIXTURE_MCP_SETTING"


def deny_network(sock, address):
    raise RuntimeError("Network disabled: this fixture uses STDIO only")


def run_server():
    socket.socket.connect = deny_network
    from fastmcp import FastMCP

    checker_path = Path(__file__).resolve().parents[1] / "mcp-env-presence" / "env_presence.py"
    spec = importlib.util.spec_from_file_location("presence", checker_path)
    checker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(checker)
    server = FastMCP("synthetic-environment-check")

    @server.tool
    def fixture_presence() -> dict:
        """Return the synthetic setting's presence, never its value."""
        buffer = io.StringIO()
        with contextlib.redirect_stdout(buffer):
            exit_code = checker.main([NAME])
        payload = json.loads(buffer.getvalue())
        return {"state": payload["variables"][0]["state"], "checker_exit": exit_code}

    server.run(transport="stdio", show_banner=False)


async def run_client():
    socket.socket.connect = deny_network
    from fastmcp import Client
    from fastmcp.client.transports import StdioTransport

    # Prove this non-allowlisted setting in the launching process is not enough.
    os.environ[NAME] = "SYNTHETIC_PARENT_SENTINEL"
    cases = [
        ("omitted", {}, "unset", 1),
        ("explicit_empty", {NAME: ""}, "empty", 1),
        ("explicit_present", {NAME: "SYNTHETIC_CHILD_SENTINEL"}, "present", 0),
        ("explicit_whitespace", {NAME: " "}, "present", 0),
    ]
    results = []
    for label, additions, expected, exit_code in cases:
        transport = StdioTransport(command=sys.executable,
                                   args=["-I", str(Path(__file__).resolve()), "--server"],
                                   env={"FASTMCP_LOG_LEVEL": "ERROR", **additions})
        async with Client(transport) as client:
            tools = await client.list_tools()
            result = await client.call_tool("fixture_presence", {})
            data = result.structured_content
        results.append({"case": label, "tool_names": [tool.name for tool in tools],
                        "result": data, "expected_state": expected, "expected_exit": exit_code})
    checks = {row["case"]: row["result"] == {"state": row["expected_state"], "checker_exit": row["expected_exit"]}
              for row in results}
    checks["only_explicit_fixture_tool"] = all(row["tool_names"] == ["fixture_presence"] for row in results)
    encoded = json.dumps(results)
    checks["sentinels_not_in_result"] = "SYNTHETIC_PARENT_SENTINEL" not in encoded and "SYNTHETIC_CHILD_SENTINEL" not in encoded
    print(json.dumps({"python": platform.python_version(), "fastmcp": importlib.metadata.version("fastmcp"),
                      "mcp": importlib.metadata.version("mcp"), "cases": results, "assertions": checks,
                      "passed": sum(checks.values()), "total": len(checks),
                      "limits": "Local STDIO only, not HTTP transport, GUI inheritance, credential validity, or a remote service test"}, indent=2))
    return 0 if all(checks.values()) else 1


if __name__ == "__main__":
    if sys.argv[1:] == ["--server"]:
        run_server()
    elif not sys.argv[1:]:
        raise SystemExit(asyncio.run(run_client()))
    else:
        raise SystemExit("Usage: python fastmcp_env.py")
