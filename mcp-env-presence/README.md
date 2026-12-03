# Is an environment variable missing, empty, or nonempty?

A configuration checker can recognize `${DOCS_MCP_TOKEN}` and still know nothing about the variable's value. This small Python command checks explicit variable names in its own process and reports one of three states, without printing values.

Maintained by Kunavo's operator and prepared with AI assistance. The tests use synthetic child-process environments, not real credentials. This example is independent of the hosted API and needs no account, package installation, or network request.

## Run it

From this directory, with Python 3.9 or newer:

```sh
python3 env_presence.py DOCS_MCP_TOKEN PROJECT_ROOT
```

Pass names only. Do not paste a token or a `NAME=value` assignment into the command arguments. The output contains only the requested names and their states:

```json
{
  "scope": "current-process",
  "variables": [
    {"name": "DOCS_MCP_TOKEN", "state": "empty"},
    {"name": "PROJECT_ROOT", "state": "present"}
  ]
}
```

This output is illustrative. Your result depends on the process environment inherited when you start Python.

| State | Meaning |
| --- | --- |
| `unset` | The name is absent from this process's environment. |
| `empty` | The name exists and its value is exactly the empty string. |
| `present` | The value contains at least one character. Spaces, tabs, and newlines count as characters. |

Exit code 0 means all requested variables are `present`, 1 means at least one is `unset` or `empty`, and 2 means invalid arguments. Duplicate names appear once, in first-occurrence order. Names use the conventional ASCII pattern `[A-Za-z_][A-Za-z0-9_]*`; platform-specific names outside that pattern are not supported. On Windows, Python's environment mapping normalizes keys to uppercase.

The command does not scan every variable, load `.env`, parse MCP configuration, modify the environment, launch an MCP server, or make a connection. It reads only the explicitly requested names. It reports no value, length, hash, or value fragment, including for invalid command arguments. Variable names themselves are included in the output, so review them before sharing a report.

## What a result proves

`present` does not mean a usable token. Whitespace-only values, expired credentials, and arbitrary strings all count as present. This command does not decide whether a particular application's credential is valid.

A terminal result also does not prove that an already-running editor or desktop client inherited the same environment. Run the check in the launch context you are investigating, and use the client's own diagnostics for the client's actual connection. This script has no access to another running process's environment. It reports Python's process-environment mapping, not subsequent changes made in a different shell.

Kunavo's [browser MCP configuration checker](https://kunavo.com/workflows/claude-code-mcp-checker?utm_source=github&utm_medium=example&utm_campaign=mcp_env_presence_20261204) accepts an optional list of variable names. That list cannot establish whether those variables exist, are empty, or reach a real client. Keep the browser's static checks and this local process check separate.

## Reproduce the checks

```sh
python3 -m unittest -v
```

Eight test methods start the actual command with deliberately constructed `env` dictionaries and no shell. They cover missing, empty, nonempty, whitespace-only, mixed and unrequested names, duplicates, invalid arguments, and different child environments. They never copy the host's environment or inspect a real token. Synthetic sentinel values are checked against stdout and stderr to detect accidental disclosure. A passing test is evidence for this local command, not a live MCP client or production API.

References: Python's [`os.environ`](https://docs.python.org/3/library/os.html#os.environ) and [`subprocess` environment parameter](https://docs.python.org/3/library/subprocess.html#subprocess.Popen).
