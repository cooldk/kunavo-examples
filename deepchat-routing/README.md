# Which Kunavo connection should I use in DeepChat?

[简体中文](README.zh-CN.md)

We operate Kunavo and tested these configurations with AI assistance.

| Your installation | What to do |
| --- | --- |
| [v1.2.1 stable](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1) | **Browse all providers → Kunavo**. The new preset is off and has no key. Keep a working custom connection. Only set up the preset if you need it. |
| [v1.2.0](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.0) | Choose **Add Custom Provider** and **OpenAI Completions** for a Chat Completions endpoint. The preset is absent in this release. |
| [v1.2.1-beta.1](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.1), [v1.2.1-beta.2](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.2) and [v1.2.1-beta.3](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.3) · prerelease | Open **Browse all providers** and search for **Kunavo**. The built-in entry starts disabled with no key. Configure it only if you want a new connection. |
| Two entries after an upgrade | Keep the working one marked **Configured**. [Check how the two entries differ](#which-kunavo-entry-should-i-use) before changing anything. |

## How to check the v1.2.1 preset

Connecting through GoModel 0.2.16? Use a separate OpenAI Completions entry and a GoModel client key. [See why a two-ID list can look empty in the preset](../gomodel/native/).

[Estimate a first conversation](https://cooldk.github.io/kunavo-examples/first-chat/?app=deepchat) before entering a key. Toggle history to see what gets billed again.

The [default connection](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/defaults.ts#L971-L981) already includes `https://api.kunavo.com/v1`. For a new connection, enter a separate limited key in the app and check that the provider is enabled. Choose a chat model before changing your default. Never copy a key into a report.

A proxy can return HTTP 200 and still produce an empty list. Check the [provider filter](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/providers/aiSdkProvider.ts#L732-L744) and the JSON in a saved list locally. In a 30 December 2026 fixture derived from 44 public pricing rows, the stable provider showed 22 chat IDs. It showed two when only two marked chat IDs were returned, and zero when all `kunavo.endpoint` fields were removed. The older beta sample below used a different catalog.

Use the API root expected by your proxy. In the same test, a root ending in `/prefix/v1/` produced `/prefix/v1/models`, and `/prefix/` produced `/prefix/models`. The test used tagged source and simulated HTTP. We checked the arm64 Mac release archive without installing it. Review [the chat request format](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_121_0030&utm_content=en) before making a paid request.

### Earlier beta tests

The [built-in filter](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/main/provider/providers/aiSdkProvider.ts#L420-L431) lists only models marked as chat. If you use GoModel to restrict a client to two specific models, keep that allowlist. The preset filters by capability and cannot enforce a per-client policy. See the [request format and streaming example](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_beta_1416&utm_content=en) before sending live traffic. Requests can incur charges.

## Does beta.3 add /v1 for me?

**Keep `/v1` in a custom Kunavo base URL.** The [beta.3 path fix](https://github.com/ThinkInAIXYZ/deepchat/blob/7cbaeea8402a1bdc641574bb8f7a34469e6ca1c0/src/main/agent/dim/modelCatalog.ts#L533-L553) applies to the **New API** type. We gave the Kunavo preset and a manual **OpenAI Completions** provider a simulated proxy ending in `/prefix/`. Both requested `/prefix/models`. With `/prefix/v1/` both requested `/prefix/v1/models`. The default Kunavo preset already includes the version.

The bundled model database and a proxy's model list are separate. In an offline upgrade with an older cache missing a model, beta.3 chose the newer bundled database. The manual connection retained its selected model. A proxy still needs to pass the chat marker described below.

## Why can a proxy return models but the preset lists none?

The [beta.2 filter](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.2/src/main/provider/providers/aiSdkProvider.ts#L420-L431) looks for `kunavo.endpoint` equal to `chat`. A proxy that returns IDs alone can strip this field. Before changing your key, inspect a saved response body from `GET /v1/models` locally. This command only prints counts.

```sh
jq -e '
  .data | if type == "array" then
    {rows: length, marked_chat: ([.[] | select(.kunavo.endpoint? == "chat")] | length)}
  else error("Expected a model list in .data") end
' models.json
```

In a local replay of 47 entries, the built-in provider listed 23 chat models in both betas. Removing the endpoint hints left zero. A custom provider with its own ID showed all 47 in both cases. The count above checks one filter. It cannot confirm model access.

We replayed an upgrade from v1.2.0 directly to beta.2 and another through beta.1 with synthetic settings. Both kept the existing custom provider, its enabled state, placeholder key and selected model. A second launch added no duplicates. We also verified the Kunavo preset in the Linux arm64 beta.2 package without starting the application.

## Why does the preview show /responses?

In DeepChat’s custom provider form, **API Type** controls the suffix shown in the URL preview. For a Chat Completions endpoint, choose **OpenAI Completions**. Leave the base URL at the version prefix.

| API Type | Base URL | Preview in the form |
| --- | --- | --- |
| OpenAI | `https://api.kunavo.com/v1` | `https://api.kunavo.com/v1/responses` |
| OpenAI Completions | `https://api.kunavo.com/v1` | `https://api.kunavo.com/v1/chat/completions` |

The [form code](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.0/src/renderer/settings/components/AddProviderFlow.vue#L252-L266) removes trailing slashes before appending the preview suffix. The preview alone cannot verify credentials or model access.

[Try both settings in the interactive comparison](https://cooldk.github.io/kunavo-examples/endpoints/?client=deepchat). It displays recorded requests without connecting to a gateway.

## Try a local conversation

Use Node.js 24 and a disposable DeepChat profile. The [fixture](loopback.mjs) listens on a random IPv4 loopback port. It returns a fixed reply and prints only recognized routes. No gateway account is needed. Use synthetic input and keep tools, attachments and integrations off. Other DeepChat features may have their own network activity.

From this directory, run the tests and start the local server.

```sh
node --test loopback.test.mjs
node loopback.mjs
```

1. Open **Provider Center → Add Custom Provider**. Name it `Local route check`.
2. Select **OpenAI Completions**. Paste the **API Base URL** printed by the script, including `/v1`. Set **API Key** to `local-test-only`. Never use a real key with this example.
3. Choose **Connect and load models**, then **View models**. Enable `claude-haiku-4-5` and leave `fixture-image` disabled. Both IDs are part of a synthetic catalog.
4. Select the local provider and the Haiku model in a new chat. Send `hello`. Expect `Local chat route confirmed.` and a terminal entry for `POST /v1/chat/completions`. A separate title request can produce another POST.
5. Remove the test provider and press Ctrl+C in the terminal.

A successful `GET /v1/models` only checks discovery. The fixture deliberately rejects `POST /v1/responses` and the non-chat model so you can distinguish a route mismatch from a model mismatch.

## Using a real gateway

Create a separate custom provider with the base URL from the table, your own key and a chat model available to your account. A custom name such as “Kunavo” still gets a [generated provider ID](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.1.5/src/renderer/settings/components/AddProviderFlow.vue#L225). Review the model list before enabling entries. A gateway can also return image, video or music models. See the [Chat Completions guide](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_routes_1217&utm_content=custom) for the live request format. Live requests can send data off your machine and incur charges.

### Keep media IDs out of DeepChat with GoModel

1. On the gateway, follow the [two-model GoModel example](../gomodel/README.md#configure-the-gateway). Keep `models_mode: allowlist` and list bare chat IDs under `models`. Restart GoModel. Keep the Kunavo key on the server.
2. In DeepChat, leave your working provider in place. Add a custom provider named `GoModel (chat)`. Choose **OpenAI Completions**, set **API Base URL** to `http://127.0.0.1:8080/v1` for a local default gateway (HTTPS for a remote one), and enter a **GoModel client key**. We use manual setup because confirming an empty-key import can trigger model discovery before you enter a key.
3. Choose **Connect and load models** → **View models**. Enable `kunavo/claude-haiku-4-5` and check it in a new chat before switching defaults. GoModel forwards `claude-haiku-4-5`. The client key needs access to `GET /v1/models` and `POST /v1/chat/completions`. Choosing **OpenAI** sends `POST /v1/responses` instead.

If other clients need the full catalog, leave the gateway unfiltered and [restrict just the DeepChat key](https://github.com/ENTERPILOT/GoModel/blob/v0.2.14/docs/advanced/admin-endpoints.mdx#L81-L86). Use qualified IDs in `allowed_models`, such as `kunavo/claude-haiku-4-5` and `kunavo/claude-sonnet-4-6`.

With DeepChat v1.1.5 and GoModel v0.2.14, either two-model setup returned 2 IDs. Allowlisting every chat ID returned 23. Without either filter, DeepChat saw all 47, including 24 non-chat IDs. These counts describe a loopback fixture with synthetic keys and streamed replies. Title generation produced a separate request.

### Preview the model list for one key

Run these commands from this directory with Node 22 or 24. The first command reads a public price export. The [preview script](chat-list.mjs) reads JSON on stdin and only prints model IDs. It does not call an admin API, write a key or change permissions.

```sh
curl -fsSL https://kunavo.com/pricing.json |
  node chat-list.mjs kunavo claude-haiku-4-5 claude-sonnet-4-6
```

```json
{
  "allowed_models": [
    "kunavo/claude-haiku-4-5",
    "kunavo/claude-sonnet-4-6"
  ]
}
```

The first argument is the GoModel instance name. Replace it if you used a different name. To try the filter offline, pipe this small fixture to the same script.

```sh
printf '%s' '{"data":[{"id":"small","kunavo":{"endpoint":"chat"}},{"id":"video","kunavo":{"endpoint":"video"}}]}' |
  node chat-list.mjs demo --all-chat
```

This prints only `demo/small`. The script accepts simple, unqualified IDs from a Kunavo price export or model list. It rejects wildcards, unknown selections and duplicate IDs. A public catalog cannot tell you which models your account can call.

**Check the output before using it.** GoModel v0.2.14 treats `allowed_models: []` as lifting the model restriction on that key. If no chat ID matches, the script exits with an error and prints no JSON. Use a dedicated non-admin client key. Recheck `GET /v1/models` with that key before enabling a model in DeepChat. Other gateway policies still apply.

## What we verified

We tested the form component from [v1.1.5](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.1.5), [v1.2.0-beta.8](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.0-beta.8) and the [v1.2.0 source tag](https://github.com/ThinkInAIXYZ/deepchat/tree/v1.2.0). All three showed the two paths above. The tests used stubbed controls and settings stores.

On macOS arm64 we ran all three source versions with locally built native hosts. In every version, the provider check and model discovery succeeded for both API types. With OpenAI selected, our fixture rejected the Responses request as designed. With OpenAI Completions, the synthetic reply appeared in the completed session history. The fixture’s rejection says nothing about a live service’s support for Responses.

In a separate 47-entry fixture, each custom provider returned all 47 IDs, including 24 outside the chat category. We tested the native request path with temporary profiles and stubbed settings. We reused cached JavaScript dependencies and did not test a signed desktop installer or a live inference service.

## What changed in v1.2.1-beta.1?

The [Kunavo preset](https://github.com/ThinkInAIXYZ/deepchat/pull/2703) merged into `dev` on 17 December 2026. The v1.1.5, v1.2.0-beta.8 and v1.2.0 tags all point to earlier commits. Check your installed build before looking for the preset. The custom setup above still works independently.

### Which Kunavo entry should I use?

The [custom form](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.0/src/renderer/settings/components/AddProviderFlow.vue#L223) generates a new ID. DeepChat [matches IDs at startup](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/main/provider/settings.ts#L438-L446). In an offline upgrade test from v1.2.0 to the v1.2.1-beta.1 source tag, **Browse all providers** showed two entries named Kunavo. The custom entry kept its test key, models and on/off state. The new preset started disabled with an empty key. Restarting did not add another entry.

Keep the working entry marked **Configured**. Give it a distinct name with [**… → Rename**](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/renderer/settings/components/ModelProviderSettings.vue#L133-L148). If you picked **Save without testing**, it may still say **Off**. Choose **… → Enable** when ready. The test used a temporary SQLite database and mocked services. We checked both Linux arm64 packages without installing them. The beta contains the preset and the model filter. The v1.2.0 package mentions Kunavo in its model database only. The upgrade tests ran against the tagged source, with no live account or OS key store.

In a separate simulation we gave both connections the same three synthetic models.

| Entry with the same displayed name | Returned IDs |
| --- | --- |
| Custom ID from the form | Chat, image and unclassified |
| Built-in ID `kunavo` | Chat only |

The [catalog filter](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/main/provider/providers/aiSdkProvider.ts#L421-L432) checks the provider ID. A hand-edited entry already using the internal ID is a different case. Our simulation preserved it as one entry.

If you switch, configure its credentials separately and verify the selected model before changing the default. The simulation used mocked storage and a synthetic catalog. It did not migrate a real profile.
