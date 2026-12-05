# FastMCP STDIO: a launcher variable is not automatically a server variable

Four real FastMCP client/server sessions show the environment boundary without
using any real secret. Maintained by Kunavo's operator, with AI-assisted code and
writing. This is a local transport exercise, not a remote Kunavo integration.

From this directory on a POSIX system with Python 3.12:

```sh
python3.12 -m venv .venv-fastmcp
.venv-fastmcp/bin/python -m pip install -r requirements-fastmcp.txt
env -i PATH=/usr/bin:/bin .venv-fastmcp/bin/python -I fastmcp_env.py
```

The experiment launches four independent STDIO servers using `StdioTransport`.
Each exposes exactly one fixture tool. That tool runs the existing
[environment-presence checker](../mcp-env-presence/) inside the server process and
returns only its state and exit code. Socket connections are disabled in both the
client and server. No user configurations, `.env` files or actual credentials are
loaded by the fixture.

The launching process has a synthetic `FIXTURE_MCP_SETTING` value in every case:

| Explicit transport `env` configuration | Observed server state | Checker exit |
|---|---|---|
| Omit the setting | `unset` | 1 |
| Set it to an empty string | `empty` | 1 |
| Set it to a synthetic nonempty string | `present` | 0 |
| Set it to one space | `present` | 0 |

The December 5, 2026 run used FastMCP 4.2.7, MCP SDK 2.3.0 and Python 3.12.13.
All six assertions passed across the four actual tool calls, including tool
inventory and checks that synthetic sentinel values were absent from results.

FastMCP's [official transport documentation](https://gofastmcp.com/docs/clients/transports)
explains that STDIO inherits an allowlist and merges explicit `env` values over it.
This example uses a name outside that allowlist. The checker deliberately treats
whitespace as present: this does not mean a token or other setting is valid.

The results describe these explicit local child-process launches only. They do
not inspect a running GUI/IDE's environment, validate an API credential, connect
to a remote MCP service, test HTTP transport or claim that all platform versions
have identical environment behavior.
