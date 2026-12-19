# Does OpenCode compact before a long-input price change?

[简体中文](README.zh-CN.md)

We operate Kunavo. We used Codex to test two-turn conversations with OpenCode 2.6.4 and a local Chat Completions server. **The answer depends on the next model’s input window.** A buffer specifies how much space to reserve. It cannot guarantee the price of a request.

## One conversation, two directions

In both runs the first reply reported 244,000 prompt tokens, including 243,997 cache reads, plus three output tokens. We disabled background summaries and switched the model before the second turn.

| First input window | Next input window | Buffer | Next trigger | Summary requests before continuing |
| ---: | ---: | ---: | ---: | ---: |
| 922,000 | 1,000,000 | 75% | 250,000 | 0 |
| 1,000,000 | 922,000 | 75% | 230,500 | 1 |

The switched-to model received the summary request in the second run. Both runs completed. These windows are fixture settings. No provider credentials or real conversations were used.

## Pick a reserve for a known window

In [the v2.6.4 implementation](https://github.com/anomalyco/opencode/blob/v2.6.4/packages/core/src/session/compaction.ts#L1353-L1378), the smaller positive limit wins when both context and input limits are set. A valid percentage reserves that fraction of the window. A fixed reserve as large as the window falls back to the default.

| Input window | Default trigger | With `"75%"` | With `650000` |
| ---: | ---: | ---: | ---: |
| 922,000 | 783,700 | 230,500 | 272,000 |
| 1,000,000 | 850,000 | 250,000 | 350,000 |
| 200,000 | 170,000 | 50,000 | 170,000 |

As a concrete pricing example, the [Kunavo GPT-6.2 Sol rate card](https://kunavo.com/models/gpt-6-2-sol?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_compaction_1220&utm_content=en) changed rates **above 272,000 input tokens** when checked on 2026-12-20. A 650,000-token reserve hits that boundary in the first row and overshoots it by 78,000 in the second. Check the provider's current rule before choosing a reserve.

The client [estimates](https://github.com/anomalyco/opencode/blob/v2.6.4/packages/core/src/session/compaction.ts#L1318-L1352) the next prompt using counts that include prior cache reads and writes, output, reasoning and new messages. Billing uses the provider's counters for each call. A single large turn can still cross a tier, and generating the summary can itself cost money.

## Check locally

These two calculations only need Python 3.11+.

```sh
python3 ceiling.py --context 1050000 --input-limit 922000 --buffer '75%'
python3 ceiling.py --context 1000000 --buffer 650000
python3 -m unittest -q
```

To reproduce the CLI calls, use a Mac with Apple silicon and `/usr/bin/sandbox-exec`. Keep this repository's directory structure. Extract `package/bin/opencode` from the official npm tarball `@opencode/cli-darwin-arm64@2.6.4`. The [replay](replay.py) checks the binary digest before launch. It uses disposable profiles, a placeholder key, loopback and a pinned title. Run from this directory.

```sh
python3 replay.py /path/to/opencode
python3 replay.py /path/to/opencode --all
```

The first three cases use 500,003 prompt tokens, 500,000 of them cache reads. With the default settings there was no summary request. With a 75% buffer we saw one. With automatic compaction off we saw none. The full [case list](cases.json) records buffer, prompt tokens, automatic setting, first input limit, optional second limit and expected summary count. The trigger column in [the results](observed.txt) is calculated from the source formula. The final column counts HTTP requests observed by the local receiver.

The fixture sets `compaction.background` to `false` to isolate the foreground trigger. It does not model background precomputation, server-side compaction, ACP transport or a real invoice.
