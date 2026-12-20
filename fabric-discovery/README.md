# Why does Fabric show only two of my six model IDs?

[简体中文](README.zh-CN.md)

We operate Kunavo. We used Codex to check the published **Fabric v1.4.620** command line on macOS arm64. This example uses six invented model IDs. No gateway account is required.

Fabric's [Kunavo adapter](https://github.com/danielmiessler/Fabric/blob/v1.4.620/internal/plugins/ai/openai_compatible/providers_config.go#L113-L131) reads `kunavo.endpoint` on each item returned by `GET /v1/models`. It keeps only `chat`. That means a reachable catalog can contain more entries than the CLI lists.

| In the local catalog | Endpoint | Appears in Fabric |
| --- | --- | --- |
| `fixture-alpha`, `fixture-zulu` | chat | Yes |
| `fixture-paint`, `fixture-movie`, `fixture-sound` | image, video, music | No |
| `fixture-unknown` | no route metadata | No |

## Reproduce this with the released binary

Download `fabric_Darwin_arm64.tar.gz` and the checksum list from the [official release](https://github.com/danielmiessler/Fabric/releases/tag/v1.4.620). Verify the archive and extract the executable. Use Python 3.11+ on Apple silicon with `/usr/bin/sandbox-exec`. Run these commands in the directory containing this README.

```sh
python3 -m unittest -q
python3 check.py /path/to/extracted/fabric
```

The script checks the executable digest before launch. It starts a temporary receiver, gives the CLI an empty profile and placeholder key, and restricts the process to loopback. It does not inherit your shell's provider credentials. It prints the results of a list check followed by a separate prompt.

```text
6 rows -> fixture-alpha, fixture-zulu
GET /v1/models
POST /v1/chat/completions model=fixture-alpha
SYNTHETIC_OK
```

The second invocation lists models first. A vendor selection is separate from the model name. The request contains `fixture-alpha`, without a vendor prefix. For another check on December 20, 2026, we shaped the 47 IDs and endpoint types from the [public price feed](https://kunavo.com/pricing.json) into a local list. The CLI returned the exact 23 chat IDs.

## Troubleshooting a real configuration

- If the vendor is missing, check `fabric --version` and the installed build before changing credentials.
- If a model is missing, check the route metadata. A proxy that strips it can hide a chat model from this adapter.
- If discovery works and the prompt fails, compare the two paths above. For a real call, use `--vendor Kunavo` and pass a bare model ID with `--model`. See the [live configuration guide](https://kunavo.com/docs/quickstart?utm_source=github.com&utm_medium=referral&utm_campaign=fabric_release_2310&utm_content=en). Real prompts may incur charges.

This test covers the published macOS arm64 build and synthetic responses. It does not measure provider uptime, credential validity or model quality.
