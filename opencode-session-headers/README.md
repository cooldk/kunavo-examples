# Which OpenCode session sent this request?

A gateway that groups work by `x-session-id` can count a child as another turn of its parent. This example captures one real OpenCode delegation against a synthetic Chat Completions server.

## Observed explore requests

A is the parent. B is the child. A dash means the header was absent. IDs are replaced in memory before printing.

| OpenCode | Config | x-session-id | x-parent-session-id | x-opencode-session-id | x-opencode-parent-session-id |
| --- | --- | --- | --- | --- | --- |
| 1.18.10 | v1 | B | A | – | – |
| 1.19.6 | v1 | B | A | B | A |
| 2.6.3 | v1 | A | A | B | A |
| 2.6.3 | v2 | A | A | B | A |

For this client, the OpenCode-specific pair identifies the child and its parent when present. The older pair works on 1.18.10. A test that checks only for the presence of the newer headers misses the difference between 1.19.6 and 2.6.3. Keep routing affinity separate from session identity. These are client-supplied labels and do not authenticate the sender.

## Reproduce

Use Python 3.11+ on macOS arm64 with `sandbox-exec`. From a checkout, run these commands in this directory. Pass the extracted `package/bin/opencode` executable from the matching npm release. [capture.py](capture.py) checks the executable's SHA-256 against the three tested hashes.

```sh
python3 -I capture.py /path/to/1.18.10/opencode
python3 -I capture.py /path/to/1.19.6/opencode
python3 -I capture.py /path/to/2.6.3/opencode
python3 -I capture.py /path/to/2.6.3/opencode --native-v2
```

The first two builds come from [opencode-darwin-arm64](https://www.npmjs.com/package/opencode-darwin-arm64). The last comes from [@opencode/cli-darwin-arm64](https://www.npmjs.com/package/@opencode/cli-darwin-arm64). Compare the output with [observed.jsonl](observed.jsonl). To check the saved cases on another platform, run `python3 -B -m unittest -v` from this directory. That check does not launch a client.

The script sets a temporary home and a placeholder key, loads the [loopback policy](../opencode-protocols/loopback.sb) and runs `opencode run --model vllm-sr/auto "Output OK"`. It delegates once through `task` in 1.x or `subagent` in 2.x. The mock identifies the explore request by its nonempty tool list without delegation tools, independently of the headers under test. It ignores title calls and parent continuations. Different tools or agents may require different classification.

This records OpenCode's outbound request only. There is no live provider, router, billing, or Replay check. See the [gateway guide](https://github.com/vllm-project/semantic-router/blob/ebd9cbe781477d3c9b1e52095e1b320791037f6f/website/docs/installation/agent-harness.md#opencode) for the original provider configuration.
