# Fractional prices on the Mastra provider page

Kunavo’s operator prepared this example with AI assistance. Follow the [upstream report](https://github.com/mastra-ai/mastra/issues/33184) for the current status.

On December 14, 2026, the OpenAI and Kunavo provider pages displayed some fractional rates as whole dollars. All prices below are in USD per million tokens. This compares the documentation with its data source. No billing system was tested.

| Model | Field | Model record | Published page |
| --- | --- | ---: | ---: |
| openai/gpt-5.2 | Input | $1.75 | $2 |
| openai/gpt-5.6-luna | Output | $1.20 | $1 |
| kunavo/claude-haiku-4-5 | Output | $3.50 | $4 |

## Check the discrepancy

1. Find the model IDs on Mastra’s [OpenAI](https://mastra.ai/models/providers/openai) and [Kunavo](https://mastra.ai/models/providers/kunavo) pages.
2. Compare their prices with the [GPT-5.2 input](https://github.com/mastra-ai/mastra/blob/c0d98c5d32c6ea982d8ff3b0c75b89012e283eee/docs/src/content/en/models/providers/openai.mdx?plain=1#L43-L52), [GPT-5.6 Luna output](https://github.com/mastra-ai/mastra/blob/c0d98c5d32c6ea982d8ff3b0c75b89012e283eee/docs/src/content/en/models/providers/openai.mdx?plain=1#L139-L148) and [Haiku output](https://github.com/mastra-ai/mastra/blob/c0d98c5d32c6ea982d8ff3b0c75b89012e283eee/docs/src/content/en/models/providers/kunavo.mdx?plain=1#L85-L94) fields in the generated model records.
3. Open `index.html` locally or run `node repro.js` from this directory. Each row reports the model, token direction, source price, observed price and local result. The local result reproduces the rounded page. To retain the precision of the model record, the display would need to show the source price instead.

The offline example isolates the [rounding step for prices of $1 or more](https://github.com/mastra-ai/mastra/blob/c0d98c5d32c6ea982d8ff3b0c75b89012e283eee/docs/src/components/ProviderModelsTable.tsx#L75-L79). It uses three observations from December 14, 2026. Future changes to the website will not change these fixtures. No installation, build, network connection, credentials or model calls are needed to run the example.

The command-line example was tested with Node.js 24.24.0 on macOS 26.3.1 (arm64). It uses no package manager.
