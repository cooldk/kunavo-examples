# Why OpenCode can show a model after a 404

I operate Kunavo and used Codex to test these cases with isolated macOS arm64 profiles on December 27, 2026. The [interactive examples](https://cooldk.github.io/kunavo-examples/opencode/discovery/) replay recorded values locally. There is no input field for real API keys, URLs or conversations.

## Start with the installed version

Run `opencode --version` and `opencode models --help`. Our clean profiles had a dummy provider credential, with catalog downloads disabled. The counts below are for IDs with the `kunavo/` prefix.

| Version | Check | Bundled IDs | gpt-6-2-sol |
| --- | --- | ---: | --- |
| 1.19.6 | `opencode models kunavo` | 16 | Absent |
| 2.6.7 | `opencode models --standalone` | 23 | Present |

The 1.19.6 help lists `--refresh`. The 2.6.7 CLI rejected that flag and a positional provider name. The v2 command starts a private server. It does not force every provider to reload its catalog. Search the resulting output for the exact provider prefix. In the two profiles with no credential, neither full list contained a Kunavo entry.

The [OpenCode provider record](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json) and [models.dev](https://models.dev/api.json) each listed 23 IDs for this provider. The [public price feed](https://kunavo.com/pricing.json) listed 22 chat IDs. The difference at the time of testing was `gpt-6-luna`. We did not check any real account. The list alone cannot tell you whether a particular key can make a successful request.

## Check a custom gateway

[Provider discovery in OpenCode 2.6.7](https://github.com/anomalyco/opencode/blob/v2.6.7/services/site/src/docs/content/providers.mdx#L959-L1005) reads a custom gateway's inventory. Here is the starting configuration for a local, unauthenticated test endpoint. The example port is illustrative. Only use a host you control.

~~~json
{
  "providers": {
    "gatewaylab": {
      "name": "Gateway Lab",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": { "baseURL": "http://127.0.0.1:8080/openai/v1" },
      "discovery": { "format": "openai" }
    }
  }
}
~~~

A successful fixture returns `{"object":"list","data":[{"object":"model","id":"lab-model","owned_by":"fictional-lab"},{"object":"model","id":"lab-extra","owned_by":"fictional-lab"}]}`. We used a fresh profile and one server bound to a temporary loopback port for each run. The fixture accepted GET requests only.

| Config | GET path | HTTP | Visible gatewaylab/ IDs |
| --- | --- | --- | --- |
| Default | /openai/v1/models | 200 | lab-extra, lab-model |
| Override discovery.path with /models | /models | 200 | lab-extra, lab-model |
| Default with failed fixture | /openai/v1/models | 404 | None |
| Default plus a manual alias | /openai/v1/models | 200 | custom, lab-extra, lab-model |
| Manual alias plus failed fixture | /openai/v1/models | 404 | custom |
| Manual alias without discovery | None | None | custom |

All six commands returned exit code 0. Even the fourth and fifth cases can look alike if you only check that a list exists. Verify that a specific dynamically supplied ID is present, then compare the actual GET path with the gateway's API documentation. The `custom` alias is configured locally using `"models": {"custom": {"modelID":"custom-name"}}`.

The path is absolute on the same host when supplied. Both the configured and discovered IDs can appear together. These observations do not establish chat support, pricing or the behavior of other providers or releases. The test made no chat calls.

Run `node --test discovery.test.mjs` at the repository root to check each example against [the observations](samples.json), including the negative controls. [Source of the upstream issue](https://github.com/anomalyco/opencode/issues/53682#issuecomment-7888323107).
