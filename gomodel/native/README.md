# Two IDs at the gateway, zero in the picker

I operate Kunavo. Codex assisted with these local tests of the [GoModel 0.2.16 release](https://github.com/ENTERPILOT/GoModel/releases/tag/v0.2.16) and [DeepChat 1.2.1](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1).

## Choose the right client entry

- **Connecting directly to Kunavo.** Keep the built-in Kunavo preset on its default upstream. It expects the chat marker in the original model list.
- **Connecting through GoModel.** Create a separate **OpenAI Completions** entry in DeepChat. On the same machine, point it to the local GoModel endpoint, normally `http://127.0.0.1:8080/v1`. Use HTTPS for remote gateways. Use a GoModel client key, not the Kunavo server key or an admin key. Copy the exact ID from the gateway catalog, for example `kunavo/claude-haiku-4-5`. Keep working entries in place.
- **If the list is empty.** First inspect `GET /v1/models` at the gateway with your client key. If the two IDs are present but you used the built-in Kunavo preset, switch to the separate custom entry. The preset [checks kunavo.endpoint](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/providers/aiSdkProvider.ts#L732-L744). The gateway did not include that extension in its model list during these tests.

[Make a two-model server configuration](https://cooldk.github.io/kunavo-examples/gomodel/) · [Estimate the first chat](https://cooldk.github.io/kunavo-examples/first-chat/?app=deepchat)

## What we observed

Each row starts a new isolated gateway process. The upstream is an HTTP fixture. The 44 example IDs and endpoint labels were mapped from the [public pricing feed](https://kunavo.com/pricing.json) on 31 December 2026. No private catalog was used.

| Adapter | Input to GoModel | GoModel list | DeepChat custom | DeepChat preset pointed at gateway |
| --- | --- | ---: | ---: | ---: |
| kunavo | Two allowed IDs | 2 | 2 | 0 |
| kunavo | Mixed list with endpoint markers | 22 | 22 | 0 |
| kunavo | Same list without markers | 44 | 44 | 0 |
| openai | Two allowed IDs | 2 | 2 | 0 |
| openai | Mixed list with endpoint markers | 44 | 44 | 0 |
| openai | Same list without markers | 44 | 44 | 0 |

The native adapter can [filter marked media IDs](https://github.com/ENTERPILOT/GoModel/blob/v0.2.16/internal/providers/kunavo/models.go#L41-L68). It also accepts plain records without that metadata. Keep an explicit allowlist where a client must see only chat IDs. The isolated fixture uses a fresh random gateway master credential and a separate synthetic upstream credential. It does not test real client-key provisioning or per-key policy. Use a limited gateway client key for a real installation. Each allowlist admitted one normal response and one stream. An image and an unknown model both failed locally without an upstream POST. A wrong gateway key received 401 in all six runs.

## Reproduce the gateway side

Use Node 24 on Linux arm64 in a disposable, network-disabled environment with loopback. Put the official release executable alongside [fixture.mjs](fixture.mjs) and [catalog.json](catalog.json). The archive SHA-256 is `91a50d4cc8248c205d4fb134c6c5a3cd69a5be01187dd3d5f71cf0e3962e4090`. Compare the published digest before extracting. The script also checks the executable digest. Do not use a machine running an existing service on port 18630.

With Docker on an arm64 host and the Node image already present, from this directory run:

```sh
docker run --rm --network none --read-only --user node --cap-drop ALL \
  --security-opt no-new-privileges --tmpfs /tmp:exec,mode=1777 \
  -v "$PWD:/example:ro" -w /example node:24-bookworm-slim node fixture.mjs
```

The standalone script checks the gateway, so clientIds is null there. For the [additional observations](observations.json) we ran the tagged DeepChat provider code inside Vitest with the project's settings and storage mocks. We called fetchModels for each connection against the real local gateway, using the same displayed name and different internal IDs. This exercise does not install the desktop app, access a real account or test paid inference. It makes no claim about other releases.
