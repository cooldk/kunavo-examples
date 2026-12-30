# When a model arrives after session/new

I operate Kunavo and used Codex for this independent experiment. The fixture uses a fictitious gateway, a dummy key and an unmodified OpenCode 2.7.0 macOS arm64 executable. It sends no prompt. The delayed responses below all returned HTTP 200.

In one ACP session, compare the model options in the initial response against the later `session/update` events. Inspect the actual option values. The list can be nonempty while the particular model is still absent.

| Added delay on GET /v1/models | Probe ID present initially | Present by last observation | Time from first list to addition, when absent |
| --- | --- | --- | --- |
| 0 ms | 2/3 | 3/3 | 8 ms |
| 270 ms | 0/3 | 3/3 | 307, 307, 287 ms |
| 500 ms | 0/3 | 3/3 | 531, 541, 527 ms |
| 740 ms | 0/3 | 3/3 | 782, 779, 786 ms |

[Inspect the twelve traces](runs.jsonl) or [compare them in a browser](https://cooldk.github.io/kunavo-examples/opencode/acp/). Each row of the data file is a fresh process, temporary home, local server, and ACP session. All times in one row are milliseconds since sending `session/new`. The server records the start of the GET and the end of its write. The client records the size of the model selector and whether it offers `gatewaylab/probe-id`. In each delayed run the selector grew from 9 values to 10.

## Replay on macOS arm64

Use Python 3.11 or later, macOS sandbox-exec, and the actual executable extracted from the official `@opencode/cli-darwin-arm64` 2.7.0 package. The script checks its SHA-256 before launch. Review the [script](replay.py) before running it. No account or API key is needed.

```sh
python3 -I -B replay.py /path/to/2.7.0/bin/opencode
```

Append one or more integer delays from 0 to 1000 to run a subset. The script uses a 40-second startup limit, observes updates for 2.2 seconds after the first snapshot, permits only loopback networking and disables remote model metadata refresh. A timeout produces an error, never a blank list. The absolute startup times include local process startup and can vary widely. The delay is added only to the local model-list handler. A response write can precede a client update.

The [ACP catalog loader](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/cli/src/acp/catalog.ts#L139-L173) can read a usable default while another provider is still discovering models. A client can compare same-session updates and recheck a missing selection within a bounded time. Keep genuine deletions and authentication errors as separate test cases. The runs do not measure another client's behavior or the availability of a live model.
