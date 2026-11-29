# Look up a model price or test a chat node in Dify

In Dify Studio, choose **Import DSL file** and select one of the YAML files below.

| Workflow | How to use it |
| --- | --- |
| [Public catalog lookup](kunavo-catalog-lookup.yml) | Enter a model ID such as `claude-sonnet-5` or `seedance-2-mini`. The HTTP node reads Kunavo’s public USD catalog and returns the published rates. No API key or model call is needed. |
| [Bounded chat check](kunavo-chat-check.yml) | Install LangGenius’s OpenAI-API-compatible provider and configure the `claude-sonnet-5` model in your workspace. For a live Kunavo model, set its base URL to `https://api.kunavo.com/v1` and use your own key. The LLM node accepts a prompt and limits output to 32 tokens. Saving the provider configuration and running the chat can incur a charge. |

On November 29, 2026, Dify Community 1.20.0 read the live public catalog and returned both sample models. Plugin 0.0.87 also returned a streamed answer using a local server that supplied a fixed response and synthetic token counts. No funded Kunavo chat request or tool call was made in those runs. [See the six runs, outputs and error cases](dify-workflows-2026-11-29.json). [Official Dify provider](https://marketplace.dify.ai/plugin/langgenius/openai_api_compatible).
