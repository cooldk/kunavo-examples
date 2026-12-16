# Why does DeepChat show /responses for a Chat Completions URL?

We operate Kunavo and used AI to build and test this example. In DeepChat’s custom provider form, **API Type** controls the suffix shown in the URL preview. For a Chat Completions endpoint, choose **OpenAI Completions**. Leave the base URL at the version prefix.

| API Type | Base URL | Preview in the form |
| --- | --- | --- |
| OpenAI | `https://api.kunavo.com/v1` | `https://api.kunavo.com/v1/responses` |
| OpenAI Completions | `https://api.kunavo.com/v1` | `https://api.kunavo.com/v1/chat/completions` |

The [form code](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.1.5/src/renderer/settings/components/AddProviderFlow.vue#L252-L266) removes trailing slashes before appending the preview suffix. The preview alone cannot verify credentials or model access.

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

## What we verified

We tested the form component from [v1.1.5](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.1.5), [v1.2.0-beta.8](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.0-beta.8) and the [v1.2.0 source tag](https://github.com/ThinkInAIXYZ/deepchat/tree/v1.2.0). All three showed the two paths above. The tests used stubbed controls and settings stores.

On macOS arm64 we ran all three source versions with locally built native hosts. In every version, the provider check and model discovery succeeded for both API types. With OpenAI selected, our fixture rejected the Responses request as designed. With OpenAI Completions, the synthetic reply appeared in the completed session history. The fixture’s rejection says nothing about a live service’s support for Responses.

In a separate 47-entry fixture, each custom provider returned all 47 IDs, including 24 outside the chat category. We tested the native request path with temporary profiles and stubbed settings. We reused cached JavaScript dependencies and did not test a signed desktop installer or a live inference service.

The [proposed built-in preset](https://github.com/ThinkInAIXYZ/deepchat/pull/2703) filters the mixed catalog for chat entries. The steps here work with the custom provider path and do not require the preset.
