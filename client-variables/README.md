# Moving a custom provider between OpenCode and Oh My Pi

[简体中文](README.zh-CN.md)

I operate Kunavo. Codex ran both released clients against a local receiver with synthetic settings. A successful reply was easy to get even when the header contained the **name** of the variable. Our receiver deliberately accepted every test value so we could see what the client actually sent.

If a working provider stops authenticating after a move, keep the key in the environment and check how the new client refers to it. For this comparison both clients used a custom provider named `desk` and a fixed model ID, `claude-sonnet-4-6`.

| Client | Field in the custom provider | Form that read our test value |
| --- | --- | --- |
| OpenCode 2.6.6 | `provider.desk.options.apiKey` | `"{env:KUNAVO_API_KEY}"` |
| OpenCode 2.6.6 | `providers.desk.settings.apiKey` | `"{env:KUNAVO_API_KEY}"` |
| Oh My Pi 19.8.6 | `providers.desk.apiKey` in models.yml | `KUNAVO_API_KEY` |

These are field values for the custom OpenAI-compatible configurations we tested. The built-in OpenCode provider has its own setup. For complete YAML and the model list option, see the [Oh My Pi setup guide](https://kunavo.com/docs/integrations/oh-my-pi?utm_source=github.com&utm_medium=referral&utm_campaign=client_env_2310&utm_content=en).

## Check the value without printing it

In the shell that launches the client, run this before starting it.

```sh
if [ -n "${KUNAVO_API_KEY:-}" ]; then
  printf '%s\n' 'Variable set in this shell'
else
  printf '%s\n' 'Missing or empty'
fi
```

A shell variable also needs to be exported for a child process. An app started from the desktop can inherit a different environment. Avoid pasting a live key or an Authorization header into bug reports.

| What we put in the field | Environment | OpenCode sent | Oh My Pi sent |
| --- | --- | --- | --- |
| `KUNAVO_API_KEY` | Set | Variable name | Test value |
| `KUNAVO_API_KEY` | Empty or missing | Variable name | Variable name |
| `{env:KUNAVO_API_KEY}` | Set | Test value | Literal expression |
| `{env:KUNAVO_API_KEY}` | Empty or missing | No Authorization header | Literal expression |

We tested empty and missing separately. Both OpenCode configuration styles gave the same results. These are client-side observations for these versions. A server may reject a missing or invalid credential.

## If the route returns 404

Both clients appended `/chat/completions` to the supplied base path. With `/v1` in the base we received `/v1/chat/completions`. Without it we received `/chat/completions`. The provider prefix stayed on the client. A selection of `desk/claude-sonnet-4-6` sent the bare ID `claude-sonnet-4-6`. Check which path your server actually exposes.

## When image and video entries appear in a chat picker

For a separate Oh My Pi check, the local discovery endpoint returned one chat model and two synthetic media IDs. Each row had a provider-specific endpoint hint and no generic output modality. Discovery listed all three. Selecting either media ID still sent the marked prompt to Chat Completions. A fixed list containing only the chat model avoided both media entries. A listing alone cannot establish which endpoints support a model.

## Reproduce on macOS arm64

Use Python 3.11+, `/usr/bin/sandbox-exec`, the executable in `@opencode/cli-darwin-arm64@2.6.6` and the [omp-darwin-arm64 19.8.6 release](https://github.com/can1357/oh-my-pi/releases/tag/v19.8.6). Keep the sibling `opencode-protocols` directory for the [pinned OpenCode binaries and reply fixture](../opencode-protocols/replay.py) and the [loopback policy](../opencode-protocols/loopback.sb). The scripts verify binary hashes, create disposable profiles and supply only dummy values.

```sh
python3 -IB test_records.py
python3 -IB opencode_probe.py /path/to/opencode
python3 -IB replay_omp.py /path/to/omp-darwin-arm64
```

The first command checks the saved records without installing either client. Compare the [14 OpenCode cases](opencode.jsonl) with [11 Oh My Pi cases](omp.json). A case can involve several requests. We distinguish the marked user prompt from additional client probes. No live inference, account access or billing was tested.
