# Did OpenCode send the attachment?

[简体中文](attachments.zh-CN.md) · [Request paths](README.md)

We operate Kunavo and used Codex to run this test. A successful reply can hide an omitted file. In OpenCode 2.6.4 we saw a text warning take the place of the attachment in the **outgoing request**, while the mock still returned a normal text response.

## What changed

On 20 December 2026 we compared the catalog bundled in one CLI build with the [Kunavo provider record](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json) after [models.dev #17193](https://github.com/anomalyco/models.dev/pull/17193). The correction removed inaccurate image and PDF declarations on six existing GPT routes.

We sent the same short prompt with either a small PNG or a blank PDF to a server on this computer. Each cell counts requests in which we received the attachment bytes as a data URL.

| Route group | Bundled PNG | Updated PNG | Bundled PDF | Updated PDF |
| --- | ---: | ---: | ---: | ---: |
| Six corrected GPT IDs | 6/6 | 0/6 | 6/6 | 0/6 |
| Four other GPT IDs | 0/4 | 0/4 | 0/4 | 0/4 |
| Claude IDs | 13/13 | 13/13 | 13/13 | 13/13 |

The six IDs are `gpt-5-5`, `gpt-5-6-sol`, `gpt-5-6-terra`, `gpt-6-astra`, `gpt-6-luna` and `gpt-6-sol`. These findings apply to the Kunavo routes. A different provider can expose different capabilities for a model with a similar name.

## Check before retrying

1. Check the provider prefix and exact model ID. For example, the [GPT-6 Sol model page](https://kunavo.com/models/gpt-6-sol?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_files_1220) identifies the API name used in this test.
2. Look at the selected provider's supported input types. If it only accepts text, send a text excerpt you are allowed to share, or select a route that declares the file type. Retrying with the same settings can keep producing answers without the document.
3. If two machines differ, compare their catalog versions as well as the CLI versions. The test below explicitly selects the catalog for a temporary profile. It does not measure the time it takes for an ordinary client to refresh.

## Reproduce on macOS arm64

Use Python 3.11+, the verified `@opencode/cli-darwin-arm64@2.6.4` executable and the [loopback policy](loopback.sb) in this directory. The first command downloads only public metadata. The [script](attachments.py) then runs offline with disposable profiles and a placeholder credential. Never substitute a real document or key.

```sh
curl -fsSL https://models.opencode.ai/experimental/v2.0/providers/kunavo.json -o /tmp/kunavo-provider.json
python3 attachments.py /path/to/opencode /tmp/kunavo-provider.json
python3 attachments.py /path/to/opencode /tmp/kunavo-provider.json --all
```

The short test uses GPT-6 Sol and Claude Sonnet 4.6. The full test used 23 models, two catalogs and two file types for [92 requests](attachments.csv). Our provider file had SHA-256 `6dd082a84d34f152b5bd9792f1d4ad315a02d1f242e5c4f394813be5531c4bc4`. Later metadata may give different counts.

The PNG is Kunavo's public 32-pixel icon. The PDF is generated in memory. The receiver records flags and model IDs only. It checks client serialization, without testing provider file parsing, account access or real-world billing.
