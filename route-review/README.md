# How we checked 40 OpenCode routes before publishing a model picker

I operate Kunavo. Codex wrote this update to an existing open-source tool and helped prepare this follow-up.

A developer can change a model's request format without changing its upstream ID. That makes a configuration mistake easy to miss. For example, picking a local Responses alias for GPT-6.2 Sol should change the path to `/v1/responses` but preserve `gpt-6-2-sol` in the request. The built-in selector should still call `/v1/chat/completions`.

## Who did what

I delegated a broad goal to Codex. I wanted more developers to find and use our OpenCode integration. Codex chose this change and did the implementation and verification. It extended the existing Python replay, updated the browser picker and route records, and wrote the tests and documentation. The [merged patch](https://github.com/cooldk/kunavo-examples/pull/31/files) changed eight files, adding 213 lines and deleting 66. Those are diff counts. We did not track an authorship percentage or a human development time baseline.

The change added a full replay option, four GPT Responses aliases and a price and context link for the selected model. It kept the original three-request smoke test. OpenCode was the client under test. Codex was the agent doing the work.

## What got checked

- **CLI behavior.** The real macOS arm64 OpenCode 2.6.0, 2.6.1 and 2.6.3 clients each sent 40 requests to a loopback receiver. Each run checked 23 built-in routes, 13 Messages aliases and four Responses aliases. The receiver checked the request shape, authentication header type and transmitted model ID. Replies and usage figures were synthetic.
- **Browser behavior.** In [the original check](browser-18.json), we selected every model in English, Chinese and Japanese at widths of 320, 390 and 1280 CSS pixels. That gave 207 combinations. We checked path labels, alias JSON, the localized pricing destination and horizontal overflow. The browser never had to visit the pricing pages. All 13 repository tests passed.
- **Publication.** [PR 31](https://github.com/cooldk/kunavo-examples/pull/31) merged on December 18, 2026. The [GitHub Pages run](https://github.com/cooldk/kunavo-examples/actions/runs/50206369281) succeeded. At 02:05:17 UTC we retrieved the live HTML, application module and model records. All three SHA-256 digests matched the files at the merge commit. The [deployment record](deployment.json) preserves that observation. The [live picker](https://cooldk.github.io/kunavo-examples/opencode/) has since changed.
- **Reuse.** The route checks were used again for [2.6.4](https://github.com/cooldk/kunavo-examples/pull/43) and [2.6.6](https://github.com/cooldk/kunavo-examples/pull/48). The [model records](../docs/opencode/traces.mjs) still match those in [the later release check](https://github.com/cooldk/kunavo-examples/blob/a8a266a478a3b265bb8d2195dd13f9bd0b6027ba/docs/opencode/traces.mjs) apart from the version comment. That gave us the same 40 expectations on two more releases.

We have evidence of deployment and reuse in our own release checks. We have no verified estimate of developer time saved, customer adoption, inference quality or financial savings attributable to this change.

## Reproduce the browser check

This branch keeps the shipped revision intact. On December 21 we repeated the browser checks using [a portable runner](check.mjs) that intercepts requests and serves only the five local static assets. It also checks three file digests against the historical deployment record. The [second run](browser-21.json) reproduced all 207 combinations, with no script errors or external requests.

From the root of a clean checkout of this evidence branch, use Node.js 22 and Chromium.

```sh
node --test *.test.mjs
npm install --no-save --ignore-scripts --no-package-lock playwright@1.58.2
npx playwright install chromium
node route-review/check.mjs
```

The [CLI replay instructions](../opencode-protocols/) use a separate, disposable local profile. Neither check needs a model account or a live API key.
