# How OpenCode routes a model request

[Open the comparison](https://cooldk.github.io/kunavo-examples/opencode/). Choose one of 23 model IDs and inspect the path, authentication header name and transmitted ID. A local alias selects Messages for an individual Claude model without changing the other models. Each tested version of OpenCode adds the final path to the versioned base URL.

Kunavo's operator prepared the comparison with Codex. It is independent of OpenCode. The page reads no credentials. Its Content Security Policy blocks network requests from the script.

## Evidence

We repeated all 36 checks on [v2.6.1](https://github.com/anomalyco/opencode/releases/tag/v2.6.1) on the same day. The selector, request path, authorization header type and upstream ID matched v2.6.0 in every case. The table lists each route once.

On December 17, 2026, we used the official OpenCode v2.6.0 macOS arm64 executable, isolated profiles, its bundled catalog and a placeholder credential. The server listened on loopback. We changed the base URL to that server, retaining the /v1 suffix. The 23 default selections all sent Chat Completions. In a second configuration we added 13 model aliases at once. All 13 used Messages with the original model ID. The replies were synthetic. The test does not establish live availability, pricing or model behavior.

[traces.mjs](traces.mjs) records only public model names and IDs, selectors, paths and authentication header names. Use the [standalone three-request check](../../opencode-protocols/) to repeat the protocol comparison for Sonnet 4.6 and GPT. That check uses the shorter local name sonnet-messages. The name is local and can differ from the model ID sent to the server.

## Using this page

To try one model, merge the corresponding JSON entry into a local OpenCode v2 configuration. Keep existing entries. A real request needs an eligible account and may incur charges. Check current terms, data handling and regional availability before connecting.

From the repository root, run `node --test opencode.test.mjs` to check all 36 records. A static HTTP server rooted at docs/ can serve the page locally.
