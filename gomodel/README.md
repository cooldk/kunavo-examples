# Route Kunavo chat models through GoModel

We operate Kunavo. We used Codex to prepare this guide and test the gateway against a local fixture.

[GoModel v0.2.16](https://github.com/ENTERPILOT/GoModel/releases/tag/v0.2.16) ships the native Kunavo adapter. With DeepChat 1.2.1, use a separate OpenAI Completions entry for GoModel. [See why the gateway can list two IDs while a preset shows zero](native/).

[GoModel v0.2.15](https://github.com/ENTERPILOT/GoModel/releases/tag/v0.2.15) can route Kunavo requests using its [custom OpenAI provider](https://github.com/ENTERPILOT/GoModel/blob/v0.2.15/config/config.example.yaml#L938-L942). Give the provider a local name, `kunavo`, and select the model IDs you want to expose. An unfiltered list can include image, video and music IDs.

[Open the interactive configuration guide](https://cooldk.github.io/kunavo-examples/gomodel/) to select chat IDs, copy the YAML and preview the client names. The page never asks for either key.

For a local experiment, see [OpenCode model aliases](loopback/README.md) and [two 404s from Codex CLI](loopback/responses.md). Both exercises use actual clients, a loopback-only gateway build and a synthetic upstream. Neither needs an account or live key.

The picker uses a dated allowlist. On December 31, 2026 the [public feed](https://kunavo.com/pricing.json) showed 22 chat models and 22 media models. One ID in the earlier snapshot, `gpt-6-luna`, still appeared in a third-party catalog but was absent from that feed. We removed it from the picker. This observation does not establish why the catalogs differ. Check availability for your key before copying a configuration.

## Choose your build

| GoModel build | Adapter | Model discovery |
| --- | --- | --- |
| v0.2.14 or v0.2.15 | `type: openai` | Use an explicit chat allowlist to exclude media IDs. |
| [v0.2.16](https://github.com/ENTERPILOT/GoModel/releases/tag/v0.2.16) | `type: kunavo` | Skips media entries in the mixed catalog. You can still restrict the visible IDs with the same allowlist. |

Version 0.2.15 predates [the adapter merge](https://github.com/ENTERPILOT/GoModel/pull/1779) by one commit. Check [your build](https://github.com/ENTERPILOT/GoModel/releases) before using the native type. For v0.2.15 use `type: openai` in the YAML below. Both examples use a server-side `KUNAVO_TOKEN` reference and the same two model IDs. The client key is issued by GoModel.

## Configure the gateway on v0.2.16

Set `KUNAVO_TOKEN` to your Kunavo API key in the **GoModel server** environment. Merge this into your active [GoModel configuration](https://gomodel.enterpilot.io/docs/advanced/configuration) and restart the gateway. Keep the server key out of the client and source control. Requests to a live upstream can incur charges.

```yaml
providers:
  kunavo:
    type: kunavo
    base_url: "https://api.kunavo.com/v1"
    api_key: "${env:KUNAVO_TOKEN}"
    models_mode: allowlist
    models:
      - claude-haiku-4-5
      - claude-sonnet-4-6
```

To review other chat IDs, generate candidate YAML entries from the public catalog. This command needs `jq` and uses no key.

```sh
curl -fsS https://kunavo.com/pricing.json |
  jq -r '.models[] | select(.endpoint == "chat") | "      - " + (.id | @json)'
```

For the nested field in an authenticated Kunavo `/v1/models` response, use `.data[] | select(.kunavo.endpoint == "chat") | .id`.

## Check the client route

Set `GOMODEL_KEY` to a **GoModel-issued client key** with access to these models. The following check assumes a local gateway listening on its default port. Use HTTPS for any remote connection.

```sh
printf 'Authorization: Bearer %s\n' "${GOMODEL_KEY:?Set your GoModel client key}" |
  curl --disable -fsS --noproxy 127.0.0.1 -H @- http://127.0.0.1:8080/v1/models |
  jq -r '.data[].id | select(startswith("kunavo/"))'
```

With GoModel's default qualified model IDs, the two results should be `kunavo/claude-haiku-4-5` and `kunavo/claude-sonnet-4-6`. Set your OpenAI-compatible client's base URL to `http://127.0.0.1:8080/v1` and use the listed ID. GoModel strips the local prefix before forwarding the request. If a model is missing, check the [allowlist mode](https://github.com/ENTERPILOT/GoModel/blob/v0.2.14/.env.template#L406-L418) and the client's model permissions.

### Diagnose an unexpected 404

If an image ID is absent from the two-model list, a local `model_not_found` is expected. If an **allowed** ID is absent, compare the gateway inventory with the list your client key can access. When the ID is present but the request fails, check the received path and upstream model ID separately. For the first entry the upstream should receive `POST /v1/chat/completions` and `"model": "claude-haiku-4-5"` for a chat completion. Avoid logging headers or message contents.

## What we tested

See the [six v0.2.16 release tests](native/) with the 44-row fixture and the additional DeepChat checks. For v0.2.15, change the example type to `openai`.

On December 24, 2026 (Beijing time), we compared two local builds from `6441ef5` (v0.2.15, compatible) and `76fa784` (native). Both used the project's dashboard stub, a loopback-only listener and a mock upstream URL. OpenCode 2.6.7 sent the two expected streaming requests in each run. A missing local selector, an unknown model ID, an excluded media ID and a wrong gateway key sent zero requests to the mock. These tests did not contact a real inference service.

We built the gateway from v0.2.14 and [main at 19e6863](https://github.com/ENTERPILOT/GoModel/commit/19e68632dc2854360fa383f49b4288433f2aeeaf) and used a loopback upstream with synthetic keys. Ordinary and streaming [Chat Completions and Responses](https://gomodel.enterpilot.io/docs/advanced/api-endpoints) reached the matching paths with `claude-haiku-4-5`. The chat stream preserved the usage frame before `[DONE]`.

Our December 17, 2026 fixture used 47 public catalog entries. Generic discovery listed all 47. An allowlist generated from the chat filter listed 23 and rejected an image ID locally with `404 model_not_found`. The [native adapter in PR #1779](https://github.com/ENTERPILOT/GoModel/pull/1779) also selected 23 automatically in a separate test. The adapter is now on main. The configuration above works independently of it. We did not run live inference.
