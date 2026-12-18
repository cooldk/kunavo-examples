# How OpenCode routes a model request

[Open the comparison](https://cooldk.github.io/kunavo-examples/opencode/). Choose one of 23 model IDs and inspect the path, authentication header name and transmitted ID. A local alias selects Messages for one Claude model or Responses for one GPT model. The other selectors stay available. Each tested version of OpenCode adds the final path to the versioned base URL.

Kunavo's operator prepared the comparison with Codex. It is independent of OpenCode. The page reads no credentials. Its Content Security Policy blocks network requests from the script.

## Evidence

On December 18, 2026, we tested the official macOS arm64 executables for OpenCode [v2.6.0](https://github.com/anomalyco/opencode/releases/tag/v2.6.0), [v2.6.1](https://github.com/anomalyco/opencode/releases/tag/v2.6.1) and [v2.6.3](https://github.com/anomalyco/opencode/releases/tag/v2.6.3). We used a fresh profile, the bundled catalog and a placeholder credential for each run. The only host was a loopback server with a base URL ending in `/v1`.

Each version sent Chat Completions for all 23 built-in selectors. We then added 17 aliases together. The 13 Claude aliases used Messages and the four GPT aliases used Responses. Every request kept the original model ID. Selectors, paths and credential header types matched across all three versions, so the table lists each route once.

[The table](traces.mjs) records public model names and IDs, selectors, paths and credential header names. To check every record, run the [macOS replay](../../opencode-protocols/) with `--all`. Its default three-request check uses the shorter name `sonnet-messages` for the same upstream Sonnet 4.6 ID. Synthetic replies let us check streaming and usage parsing. Live model access, pricing and behavior are outside the test.

## Using this page

To try one model, merge the corresponding JSON entry into a local OpenCode v2 configuration. Keep existing entries. A real request needs an eligible account and may incur charges. Check current terms, data handling and regional availability before connecting.

From the repository root, run `node --test opencode.test.mjs` to check all 40 records. A static HTTP server rooted at docs/ can serve the page locally.
