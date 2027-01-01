# First chat cost and setup

I operate Kunavo and built this tool with Codex. [DeepChat](https://cooldk.github.io/kunavo-examples/first-chat/?app=deepchat) and [cc-router](https://cooldk.github.io/kunavo-examples/first-chat/?app=cc-router) use different model paths. Pick the same Claude ID in both tabs to compare setup instructions without changing the assumed unit price. The list is a small sample of models, not a statement of account access.

## Example anyone can verify

Using the 1 January 2027 [public price snapshot](https://kunavo.com/pricing.json), Claude Haiku 4.5 costs $0.70 per million input and $3.50 per million output tokens in this example. Four independent requests of 1,000 input and 250 output tokens come to $0.0063. Resending the complete uncached transcript gives:

| Turn | New input | Old turns as input | Output | Estimated USD |
| --- | ---: | ---: | ---: | ---: |
| 1 | 1,000 | 0 | 250 | 0.001575 |
| 2 | 1,000 | 1,250 | 250 | 0.00245 |
| 3 | 1,000 | 2,500 | 250 | 0.003325 |
| 4 | 1,000 | 3,750 | 250 | 0.0042 |
| Total | 4,000 | 7,500 | 1,000 | 0.01155 |

For N turns with fixed input I and output O, total input is N × I + N × (N − 1) × (I + O) / 2. Turn off history for separate questions. Totals use integer tenths of a microdollar. The largest simulated turn including output is 120,000 tokens and within the selected examples' base rate ranges. Cache, hidden instructions, tool outputs, reasoning, compression, retries and automatic tasks can change the actual invoice. Verify current rates before using a real key.

## Before the first paid request

An estimate is a usage amount. It is separate from the [starting prepaid top-up](https://kunavo.com/docs/quickstart) of US$10. Signup and login each require an explicit click. These links cannot create a charge. New account links carry the selected model ID so the site can keep the example consistent. Existing users can log in without creating a second account.

Use a dedicated, limited API key and confirm the model before sending a short test. Check the billed model and usage before continuing. This example does not submit requests, receive keys or test account access. The model choices include Claude Sonnet 5.6 and Opus 5.6 plus GPT-6.3 Astra for DeepChat. Verify current support with your own client. The cc-router examples use the Claude Messages route.

## Client differences

- [DeepChat 1.2.1](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1) includes a disabled Kunavo preset. Its [model filter](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/providers/aiSdkProvider.ts#L732-L744) checks the chat marker. See [local troubleshooting](../../deepchat-routing/).
- [Sparrow Bakery](https://github.com/finch-xu/cc-router-community/blob/main/PLUGINS.en.md) distributes an independent, data-only provider for desktop cc-router. Select a Claude model manually. The [saved slot preview](../../cc-router-kunavo/tools/) is useful before running a connection test, which may cost money.
- This page has no credential or prompt fields. It contains no third-party scripts or client API calls. Links to the signup, login, first-call, API and billing pages carry campaign labels for the selected client and locale. If the browser provided the exact Tsukuttayo site origin, the label also identifies that site. No referrer URL or session identifier is written into these links. The tool does not store a visitor record or send analytics requests. Signup also receives the example model ID. Numeric estimates stay in the browser.

Run the deterministic tests with `node --test first-chat.test.mjs` from the repository root. To view locally, serve the docs directory on loopback with a static server that serves .mjs as JavaScript.
