# Kunavo Examples

Runnable examples for [Kunavo](https://kunavo.com) — an independent, OpenAI-compatible AI API gateway: one API key and one pay-as-you-go balance reach Claude, GPT and image, video and audio models, with no per-provider account required.

Maintained by Kunavo's operator. Code and documentation are prepared with AI assistance. The offline examples below document their validation and limitations.

- **How much does a four-turn chat cost?** [Choose DeepChat](https://cooldk.github.io/kunavo-examples/first-chat/?app=deepchat) or [cc-router](https://cooldk.github.io/kunavo-examples/first-chat/?app=cc-router) to compare repeated history and independent requests, then check the setup steps. No API key required.
- **The catalog refreshed, but a model is still missing?** [Compare the bundled list, public data and manual entries](opencode-kunavo-refresh/) on OpenCode 1.19.6 and 2.7.0. [简体中文](opencode-kunavo-refresh/README.zh-CN.md)
- **A model is missing from the first ACP list?** [Replay the arrival of a tenth model](https://cooldk.github.io/kunavo-examples/opencode/acp/) across 12 OpenCode 2.7.0 sessions with a [local fixture](opencode-acp/).
- [Kunavo Messages for cc-router](cc-router-kunavo/) adds a data-only provider with a manual Claude model selection and an available wallet balance. An optional [provider-specific pricing table](cc-router-rates/) estimates 14 fixed-rate models.
- **OpenCode 2.7.0 reports no active plugins?** [Compare a slow startup with a gateway 404](https://cooldk.github.io/kunavo-examples/opencode/startup/) using 24 local runs and a [replay script](opencode-startup/replay.py).
- **Where did the reasoning tokens go?** [Move the split between visible and reasoning output](https://cooldk.github.io/kunavo-examples/opencode/reasoning/) and [verify six examples with Tokscale 4.29.0](tokscale-opencode/reasoning/).
- **OpenCode exits with code 0 but a model is missing?** [Replay six gateway responses](https://cooldk.github.io/kunavo-examples/opencode/discovery/). Compare the actual prefix in the output with a manually configured alias and check which CLI flags your version accepts.
- **Do cache hits count toward context tiers?** [Compare a cache read with a replacement](https://cooldk.github.io/kunavo-examples/opencode/cache/) or [run the same three samples offline](docs/opencode/cache/).
- **Continuing an OpenCode session?** [Compare six turns with fresh requests](https://cooldk.github.io/kunavo-examples/opencode/session/) or [replay the history check locally](opencode-session/).
- **Estimating long prompts?** [Move one token across two requests](https://cooldk.github.io/kunavo-examples/tiers/) and [replay the exact math with SQLite](tier-audit/).
- **Checking a 404?** [Compare six SDK requests in your browser](https://cooldk.github.io/kunavo-examples/) or [reproduce them in Python](sonnet-404/). The examples show which client adds `/v1` and how to spot a model mismatch. No account or API key is needed.
- [Why can a $5 job fail with $14 left?](https://cooldk.github.io/kunavo-examples/balance/) Compare holds, key budgets and shared limits in five local examples. [Read the $0 key limit in ClaudeBar](https://cooldk.github.io/kunavo-examples/balance/?example=paused#claudebar). [Read the Tidemark balance card](https://cooldk.github.io/kunavo-examples/balance/?example=group#tidemark). [中文](https://cooldk.github.io/kunavo-examples/balance/?lang=zh) · [Bahasa Indonesia](https://cooldk.github.io/kunavo-examples/balance/?lang=id)
- **Planning a live call?** [Read the API quickstart](https://kunavo.com/docs/quickstart?utm_source=github.com&utm_medium=referral&utm_campaign=kunavo_examples&utm_content=readme_intro) before signing up. Step 4 shows the request. Running it uses a Kunavo key and prepaid credit.

For supported Chat Completions requests, configure the OpenAI SDK with your Kunavo key and base URL:

```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["KUNAVO_API_KEY"],          # sk-kn-...
    base_url="https://api.kunavo.com/v1",          # Kunavo Chat Completions endpoint
)
resp = client.chat.completions.create(
    model="claude-sonnet-5",                    # verify availability in /v1/models
    messages=[{"role": "user", "content": "Hello"}],
)
```

Kunavo is an independent gateway that resells access to these models. Kunavo is not Anthropic, Google or OpenAI, and Kunavo does not train or host the models it serves.

## Setup

1. Create a key at [kunavo.com/app/keys](https://kunavo.com/app/keys) — it is shown once. Pay-as-you-go from a $10 top-up; the balance never expires and there is no monthly fee.
2. `export KUNAVO_API_KEY=sk-kn-...`
3. Run any example below.

## Discover models and current prices

[Browse the free pricing feed](https://cooldk.github.io/kunavo-examples/pricing-feed/) and [import its OpenAPI definition](docs/pricing-feed/openapi.json). The feed covers tokens, images, calls and seconds.

[Run two read-only checks in Postman or Newman](postman/) to list chat IDs, compare pricing units and check the documented API contract. No key is needed.

[Watch the 31-second video price tutorial](video-price-walkthrough/). It shows how to query a specific resolution tier and estimate a five-second clip before submitting a job. The MP4, English subtitles and exact command are included.

Examples show specific model IDs to make requests concrete. Before using them, check the [live model catalog](https://api.kunavo.com/v1/models) for availability, endpoint, capabilities and limits. Model IDs are exact strings; a sample or an archived study is not a promise that a model is currently available.

Use [live pricing](https://kunavo.com/pricing) or the [machine-readable price catalog](https://kunavo.com/pricing.json) for current rates and billing units. This README does not maintain a separate price table. Media pricing can depend on duration or tier; token pricing can distinguish ordinary input, cache writes, cache reads and output. See [billing](https://kunavo.com/docs/billing) and [prompt caching](https://kunavo.com/docs/caching).

## Start without making a live API call

- [Fabric 1.4.620 model discovery](fabric-discovery/) ([简体中文](fabric-discovery/README.zh-CN.md)) checks why only two of six sample models appear, then captures a separate chat request on loopback.

These examples can be inspected and tested with synthetic data, without an account or API key:

- [Django transaction callbacks](django-on-commit/) follows a single callback through a test helper and a real commit. See two HTTP attempts with retries disabled, then run the one-request control.
- [Who adds /v1?](https://cooldk.github.io/kunavo-examples/endpoints/) compares six request paths in DeepChat, AIPlug and [llama.vscode v0.0.83](https://cooldk.github.io/kunavo-examples/endpoints/?client=llama&mode=1). No API key required.
- [GoModel setup guide](https://cooldk.github.io/kunavo-examples/gomodel/) builds an allowlist from 22 chat models and shows which model IDs the client should see. No credentials are needed to build the YAML.
- [OpenCode session headers](opencode-session-headers/) captures parent and child IDs on 1.18.10, 1.19.6 and 2.6.3 with one synthetic delegation.
- [Tokscale 4.27.0 with OpenCode records](tokscale-opencode/) ([简体中文](tokscale-opencode/README.zh-CN.md)). Compare 80 offline cases across two releases to see why a 300,000-token request can cost more than two smaller requests.
- [OpenCode compaction after a model switch](opencode-compaction/) ([简体中文](opencode-compaction/README.zh-CN.md)) replays two turns locally. Check where a fixed reserve crosses a long-input price tier.
- [OpenCode cache settings](opencode-cache-scope/) shows where to place explicit Claude cache markers when a custom provider also serves GPT.
- [Move a custom provider between OpenCode and Oh My Pi](client-variables/) ([简体中文](client-variables/README.zh-CN.md)). Check variable syntax, the /v1 path and a mixed model list with two released clients and a local receiver.
- [OpenCode model filters](opencode-model-filters/) compares two CLI versions across eight isolated profiles. See which settings also hide a second provider.
- [OpenCode v2.6.0, v2.6.1, v2.6.3, v2.6.4, v2.6.6 and v2.6.7](https://cooldk.github.io/kunavo-examples/opencode/) compares 40 requests for 23 models across Chat Completions, Messages and Responses. Copy a per-model alias or [replay three or all 40 requests](opencode-protocols/) on loopback.
- [DeepChat v1.2.1 and v1.2.0](deepchat-routing/) ([简体中文](deepchat-routing/README.zh-CN.md)) replays a conversation on loopback. Check the difference between a custom entry and the built-in preset after an upgrade.
- [AIPlug 0.2.5 and 0.3.2](aiplug-stream/) replay the same three stream positions. Version 0.3.2 recovers both missing usage events. [Check whether the client received a count](aiplug-stream/#missing-or-zero) or [read the example in Portuguese](aiplug-stream/pt-BR.md).
- [Go streaming and accounting](stream-accounting/) uses a loopback server to check delayed usage, early disconnects and how often the caller records an outcome.
- [Harness9 v2.1.1](harness9-model/) compares an empty SDK argument, an environment setting and an explicit model ID with four offline Go tests.
- [Gisto v2.20.8](gisto/) shows where to find the Kunavo key link, how to restore a cleared model selection and why a model can be missing from the chat list.
- [Model ID comparison](https://cooldk.github.io/kunavo-examples/routes/) shows which part of a model name belongs to the client and which part reaches the gateway. Compare rust-genai, AIPlug, Gortex, ChunkHound, Harness9, Gisto and DeepChat.
- [Does aimux include the Kunavo preset?](aimux-provider-check/) checks the local Rust registry when two revisions share a version number. [简体中文](aimux-provider-check/README.zh-CN.md)
- [Rust model routing](rust-genai-routing/) compares the genai 0.7.7 custom adapter with the merged Kunavo adapter. Inspect discovery and two chat requests on loopback.
- [Sonnet 404 replay](sonnet-404/) captures the paths sent by the Anthropic and OpenAI Python SDKs. Compare a duplicate or missing `/v1`, an unlisted alias and a model on the wrong endpoint with two working controls.
- [Qwen Code URL checks](qwen-code-paths/) run the 0.29.10 CLI against a local streaming server. Compare six cases, including a gateway prefix, a trailing slash and a duplicated route.
- [Provider price precision](mastra-provider-price-precision/) shows how whole-dollar rounding changes three input and output rates in provider tables.
- [`goose-recipe-roundtrip/`](goose-recipe-roundtrip/) checks inherited recipes through the official Goose 1.61.1 CLI, deeplink generation and stdio ACP decoding; six synthetic scenarios, no Desktop or model session.
- [`haystack-snapshot-effects/`](haystack-snapshot-effects/) checks native snapshot resume against synthetic before-write and lost-acknowledgement failures; three scenarios, no model API calls or external writes.
- [`smolagents-result-acceptance/`](smolagents-result-acceptance/) runs the real ToolCallingAgent with scripted answers to test completion state and content correctness independently; four cases, 14 assertions, no model API calls.
- [`adk-usage-evidence/`](adk-usage-evidence/) runs the real ADK Runner with scripted model responses to preserve missing versus zero usage and distinguish partial, completed, and interrupted attempts; six scenarios, 15 assertions, no model API calls.
- [`billing-attribution/`](billing-attribution/) reproduces a historical-cost attribution bug when keys move between clients, with a SQLite model and six offline tests.
- [`usage-daily/`](usage-daily/) converts a single key's usage snapshot to daily CSV, preserving decimal costs and UTC boundaries.
- [`agent-cost-audit/`](agent-cost-audit/) compares task costs while separating retries, rejected work and health checks. [Reconcile three usage formats](agent-cost-audit/RECONCILE.md) to avoid counting cached input twice.
- [`music-job-recovery/`](music-job-recovery/) plans recovery after an uncertain submission, with bounded polling and explicit resubmission decisions.
- [`mcp-env-presence/`](mcp-env-presence/) distinguishes unset, empty, and nonempty variables in the current process without printing their values; tests use synthetic child environments.
- [`native-client-checks/`](native-client-checks/) exercises LLM usage logs, FastMCP STDIO environment boundaries, and exact Nushell CSV totals with synthetic inputs and pinned client versions.

- [`java-streaming-tool-calls/`](java-streaming-tool-calls/) checks three pinned Java front ends against synthetic single and two-tool SSE streams, including a reproduced interleaving failure.

Their offline tests validate local behavior, not live model compatibility, billing correctness or production reliability. Follow each directory's README for commands and limits.

## Examples

| File | What it shows |
|---|---|
| [`python/chat.py`](python/chat.py) | Claude via the OpenAI SDK — the two-line switch |
| [`python/multi_model.py`](python/multi_model.py) | Same code, two providers (Claude, GPT) — model string as config |
| [`python/image.py`](python/image.py) | Text-to-image with Nano Banana (`/v1/images/generations`) |
| [`python/image_edit.py`](python/image_edit.py) | Image-to-image editing (`/v1/images/edits`) |
| [`python/video.py`](python/video.py) | Veo 3 text-to-video with the async task lifecycle (`/v1/videos`) |
| [`python/music.py`](python/music.py) | Suno V5 song generation with job polling (`/v1/audio/music/jobs`) |
| [`music-job-recovery/`](music-job-recovery/) | Offline recovery decisions: lost submit response, known task ID, bounded polling and archive fallback; synthetic scenarios and tests |
| [`node/chat.mjs`](node/chat.mjs) | Node.js — OpenAI SDK against Claude |
| [`node/image.mjs`](node/image.mjs) | Node.js — Nano Banana image generation |
| [`shell/curl.sh`](shell/curl.sh) | Raw curl for every endpoint |
| [`migrate-from-openrouter/`](migrate-from-openrouter/) | Python and Node scripts that map model ids against the live catalog and flag provider-specific request fields |
| [`compat-test/`](compat-test/) | Eight protocol checks for an OpenAI-compatible endpoint; one Node file, no dependencies |
| [`agent-cost-audit/`](agent-cost-audit/) | Offline task-cost calculator: cache writes/reads, retries, rejected work and separate health checks; synthetic fixture and tests |
| [`usage-daily/`](usage-daily/) | Daily per-key usage CSV with UTC date boundaries, decimal costs, missing-day handling and offline tests |
| [n8n workflows](n8n-templates/) | Extract form data, draft FAQ replies and RSS posts, or [import the product-video workflow](n8n-templates/04-generate-a-product-video.json) to submit one clip and follow its job ID. A live video submission can incur a charge. |
| [Dify workflows](dify-workflows/) | [Look up a public model price](dify-workflows/kunavo-catalog-lookup.yml) without a key, or [import a bounded chat check](dify-workflows/kunavo-chat-check.yml) for your configured provider. |
| [`langflow-model-discovery/`](langflow-model-discovery/) | Released Langflow provider discovery against a local synthetic endpoint; 10 cases and 12 tests, no real key or inference |
| [LiteLLM with Redis](litellm-redis/) | [Run the Python cache check](litellm-redis/verify-litellm-redis.py) to see which requests reach a local counting server. |
| [`research/task-costs-2026-10/`](research/task-costs-2026-10/) | All 270 task runs, per-request billing and the harness behind a small first-party cost study |
| [`mlflow-prompt-alias-cache/`](mlflow-prompt-alias-cache/) | Native prompt alias reads across three local processes: cache bypass versus refresh; SQLite and synthetic templates, no model calls. |
| [`bentoml-stream-framing/`](bentoml-stream-framing/) | Native BentoML responses and real SSE-client framing checks; synthetic text, no model or API key. |
| [`streaming-tool-calls/`](streaming-tool-calls/) | Offline SSE fixtures and diagnostics for streamed function calls; no API key or network |

Verify the four downloads and their two example results with the [workflow checksums](workflow-checksums.sha256). From the repository root, run `shasum -a 256 -c workflow-checksums.sha256`.

## Two wire formats, one key

`/v1/chat/completions` and `/v1/responses` expose their respective OpenAI-compatible request formats. `/v1/messages` exposes the Anthropic Messages format. Media endpoints have their own request and asynchronous-task contracts; consult the endpoint documentation instead of assuming every SDK method is supported.

Choose the base URL by client. Each SDK appends its own path.

| Client | Base URL | Client adds |
| --- | --- | --- |
| OpenAI Python SDK, Chat Completions | `https://api.kunavo.com/v1` | `/chat/completions` |
| Anthropic Python SDK or `@anthropic-ai/sdk`, Messages | `https://api.kunavo.com` | `/v1/messages` |
| Vercel AI SDK, `@ai-sdk/anthropic` | `https://api.kunavo.com/v1` | `/messages` |

[Compare two JavaScript Messages clients](messages-paths/) or [replay both Python SDKs](sonnet-404/) without a live key. When reading a catalog, use the base URL with the adapter it names.

## Using it from a tool instead of from code

[Compare native GoModel v0.2.16 and the compatible v0.2.15 setup](gomodel/) with two allowed model IDs. Keep the upstream key on the gateway and check the names visible to the client.

[Check the installed ChunkHound or Gortex preset](code-search/) before adding a key. Compare published packages with source builds, detect a custom Gortex override and replay a three-turn agent search over local TLS.

[Compare connection settings and 404 checks](https://cooldk.github.io/kunavo-examples/connect/) for five clients. Choose a client to see how to configure it, which calls can cost money and what to check before retrying.

[Check which MoneyPrinterTurbo settings to use](moneyprinterturbo/) for the built-in Kunavo option or older releases with a separate profile for scripts and search terms. Reproduce how a successful connection test can leave the previous provider active.

[List chat models with OpenConnector 1.12.0](open-connector/) using the built-in Kunavo provider. Test the SDK and a temporary runtime offline, then grant discovery alone. The [1.11.0 host extension](open-connector/HOST-1.11.md) uses separate actions.

[Check Claude-Mem’s custom endpoint](claude-mem-custom/) in an isolated test profile. The example starts with capture off. Read the data retention, extra request and routing warnings before enabling anything.

See the [integration guides](https://kunavo.com/docs/integrations) for client-specific configuration. A custom base URL alone does not establish compatibility: check the client version, endpoint, model ID and required features. The examples here are not a certification of every client listed in those guides.

## For AI agents

- [`kunavo.com/openapi.json`](https://kunavo.com/openapi.json) — machine-readable OpenAPI 3.1 description of every endpoint.
- [`kunavo.com/llms.txt`](https://kunavo.com/llms.txt) — a self-contained plain-text reference: model discovery, billing units and endpoint shapes, written so an agent can integrate without reading documentation pages.

## Why a gateway?

A gateway can consolidate billing, route requests across providers, and enforce per-key spend caps and IP allowlists. See [What is an AI gateway?](https://kunavo.com/guides/llm-gateway) for when a direct connection makes sense and [OpenRouter alternatives](https://kunavo.com/guides/openrouter-alternatives) for a comparison.

## Referral program

If you share Kunavo examples with another developer, you can get your own referral link from the [official referral program](https://kunavo.com/referrals?utm_source=github&utm_medium=referral&utm_campaign=developer_examples_20261130). The page gives the qualifying first top-up, reward period and settlement terms. Rewards are Kunavo wallet credit. This repository link does not assign anyone a personal referral code.

- [`fsspec-jsonl-transactions/`](fsspec-jsonl-transactions/) compares real local append and full-snapshot transaction visibility, aborts and later writes using six synthetic JSONL cases and 44 checks; no service or credentials.

- [Taskiq result waiters](taskiq-result-waiters/): four native in-memory controls distinguishing waiter failures from task outcomes; 37 offline checks.

- [APScheduler candidate keys](apscheduler-instant-keys/): native CronTrigger candidates across daylight-saving transitions, with JSON roundtrip controls and 32 offline checks.

## License

The code and documentation in this repository are MIT-licensed. This does not make the hosted Kunavo service or model weights open source.

- [LanceDB Embedded filter candidate-budget regression](./lancedb-filter-budget/): real SDK, synthetic exact vectors and 38 checks showing how unrelated inserts can exhaust a postfilter budget; no models or keys.

- [Dagster dynamic-output empty versus skipped collector](./dagster-dynamic-empty/): four real in-process jobs, native event/output traces and 42 checks; synthetic unitless inputs, no service or keys.

- [marimo grouped versus split-cell overrides](./marimo-cell-overrides/): real App.run notebooks, executed-cell traces and 48 checks for a three-value parameter sweep; no model, key or editor assumptions.

- [`qdrant-local-ownership/`](qdrant-local-ownership/) checks native Qdrant local-path ownership, explicit close/reopen and separate memory clients with synthetic vectors; no server or model calls.

- [`hamilton-quality-gates/`](hamilton-quality-gates/) checks native Hamilton warning/failure validation and selected-subgraph execution using synthetic values, without model or service calls.
