# Gisto shows the provider but no model

We operate Kunavo and used AI to help test this integration. Changing providers in Gisto clears the model selection. If the provider is visible and the model field says **Select**, try choosing a model again before replacing your key.

## Check the interface without a key

In [Gisto](https://app.gisto.org/), open **Settings → AI Assistant → AI Provider**. The web app offers **Local → Continue** for a new session without a remote snippet account. If you have a working setup, note your current provider and model before changing them.

1. Select **Kunavo**. [Version 2.20.8](https://github.com/Gisto/Gisto/releases/tag/v2.20.8) includes the option. If it is missing, check your build.
2. Look beside **API Key**. The help link should point to `https://kunavo.com/app/keys`. You can inspect it with the keyboard before following it. You can stop here without entering a key.
3. If you decide to use the assistant, choose a chat model after changing providers. For example, **Claude Haiku 4.5** maps to `claude-haiku-4-5`. [Compare the exact request field](https://cooldk.github.io/kunavo-examples/routes/?client=gisto) with clients that use a prefix.

Local mode stores snippets in the browser. A remote assistant can still send content off the device and incur charges. Test with a disposable snippet and remove credentials and private code before making any live request.

## Why the lists differ

The [provider settings](https://github.com/Gisto/Gisto/blob/v2.20.8/src/constants/ai-providers.ts#L184-L197) include three model options. Live discovery calls `GET /v1/models` with a Kunavo key. Gisto's [filter](https://github.com/Gisto/Gisto/blob/v2.20.8/src/lib/api/models-api.ts#L279-L285) keeps only entries whose `kunavo.endpoint` equals `chat`. An image or video ID can be valid elsewhere in the catalog and still be absent here.

We replayed a local response from the model list handler against the v2.20.8 source with synthetic credentials. The client kept 23 of 47 entries and sent the bare ID to `POST /v1/chat/completions`. These counts describe the test fixture. Available models can change. The [chat request guide](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=gisto_2208&utm_content=chat_body) shows the payload format.

The web settings check used an empty Local session. The discovery and chat tests intercepted HTTP requests and simulated replies. Neither check tested live inference.
