# How OpenCode routes a model request

[Open the comparison](https://cooldk.github.io/kunavo-examples/opencode/). Choose one of 23 model IDs and inspect the path, authentication header name and transmitted ID. A local alias selects Messages for one Claude model or Responses for one GPT model. The other selectors stay available. Each tested version of OpenCode adds the final path to the versioned base URL.

Kunavo's operator prepared the comparison with Codex. It is independent of OpenCode. The page reads no credentials. Its Content Security Policy blocks network requests from the script.

## Continuing a conversation

[Estimate the cost of carrying chat history](https://cooldk.github.io/kunavo-examples/opencode/session/) with the selected model. The companion page uses a frozen price sheet and your own token assumptions. It never reads your actual conversation. See the [four-turn replay](../../opencode-session/) and its assumptions.

## Evidence

On December 18, 2026, we tested the official macOS arm64 executables for OpenCode [v2.6.0](https://github.com/anomalyco/opencode/releases/tag/v2.6.0), [v2.6.1](https://github.com/anomalyco/opencode/releases/tag/v2.6.1) and [v2.6.3](https://github.com/anomalyco/opencode/releases/tag/v2.6.3). On December 19 we repeated all 40 checks with `@opencode/cli-darwin-arm64@2.6.4`. On December 21 all 40 checks also passed for `@opencode/cli-darwin-arm64@2.6.6`. On December 22 all 40 passed on 2.6.7. See the [additional title request test](../../opencode-protocols/titles.md) for failed runs. [Abrir a comparação em português](https://cooldk.github.io/kunavo-examples/opencode/?lang=pt-BR). We used a fresh profile, the bundled catalog and a placeholder credential for each run. The only host was a loopback server with a base URL ending in `/v1`.

Each version sent Chat Completions for all 23 built-in selectors. We then added 17 aliases together. The 13 Claude aliases used Messages and the four GPT aliases used Responses. Every request kept the original model ID. Selectors, paths and credential header types matched across all three versions, so the table lists each route once.

[The table](traces.mjs) records public model names and IDs, selectors, paths and credential header names. To check every record, run the [macOS replay](../../opencode-protocols/) with `--all`. Its default three-request check uses the shorter name `sonnet-messages` for the same upstream Sonnet 4.6 ID. Synthetic replies let us check streaming and usage parsing. Live model access, pricing and behavior are outside the test.

## Check a missing file

[Compare an attachment on GPT-6 Sol](https://cooldk.github.io/kunavo-examples/opencode/?model=gpt-6-sol&lang=en#files). Switch models to see how two CLI builds handled a PNG and a PDF with their bundled catalogs and with the same public catalog. The [184 local requests](../../opencode-protocols/attachments.md) measured the built-in selectors only. These findings do not establish server support for a file format.

## Check a missing model

Select a model and expand **Missing a model? Check your version first**. The panel checks the built-in `kunavo/<id>` selector. The alias examples above use the v2 configuration format.

We compared the bundled catalogs separately on December 18, 2026, on macOS arm64 only. A local listing does not establish live account access. Cached catalogs, updates and plugins can change the list on another installation.

1. Use a separate empty profile and cache for each package. Block non-loopback traffic, disable automatic updates, remote catalog refresh and default plugins, and use a placeholder credential. Run `opencode --version` to identify the executable.
2. Run the matching command and count lines starting with `kunavo/`. The v1 executable exited with code 1 when given `--standalone`.
3. In separate minimal configurations, register a custom gateway named `lab` with one static model, `demo-chat`. Try the singular `provider` entry and the plural `providers` entry separately. Repeat the matching list command and look for `lab/demo-chat`.

| npm package | List command | Bundled Kunavo IDs | Minimal configuration that listed the test model |
| --- | --- | ---: | --- |
| `opencode-ai` v1.19.6 | `opencode models` | 16 | `provider` only. It ignored the tested `providers` entry. |
| `@opencode/cli` v2.6.3 | `opencode models --standalone` | 23 | Both `provider` and `providers`, tested separately. |

All 16 IDs were in both lists. Only the v2.6.3 snapshot listed `claude-fable-5-2`, `claude-haiku-5-5`, `claude-sonnet-5-5`, `gpt-6-1-sol`, `gpt-6-1-terra`, `gpt-6-2-astra` and `gpt-6-2-sol`.

### Check a mixed catalog on v2.6.3

Point a new custom gateway at a loopback server whose `/v1/models` returns `demo-chat` and `demo-painter`. Rerun the list command after each change and compare the `lab/` entries with the server log.

- With discovery enabled, both IDs appeared even after adding an explicit entry for `demo-chat`.
- Marking `demo-painter` as `image` or disabling it left only `lab/demo-chat`. Each run still requested the catalog.
- Removing discovery and listing only `demo-chat` left one entry with no catalog request.

These checks did not run inference. The route replay above covers v2 only.

## Using this page

To try one model, merge the corresponding JSON entry into a local OpenCode v2 configuration. Keep existing entries. A real request needs an eligible account and may incur charges. Check current terms, data handling and regional availability before connecting.

From the repository root, run `node --test opencode.test.mjs` to check all 40 records and the version panel for all 23 selectors in English, Chinese and Japanese. A static HTTP server rooted at docs/ can serve the page locally.
