# Does my code search client include the Kunavo preset?

If a client rejects a provider name before sending a request, rotating keys won't fix it. First check what the installed build recognizes. In Gortex a user-defined entry can also override a built-in one, even when both have the same name.

Maintained by Kunavo's operator. These AI-assisted checks use local files or a pipe. They need no key or account. They do not test network access, billing or the quality of the model.

Compare your result with the interactive guide for [ChunkHound](https://cooldk.github.io/kunavo-examples/connect/#chunkhound) or [Gortex](https://cooldk.github.io/kunavo-examples/connect/#gortex). Choose a build and a model ID. The guide never reads your configuration.

## ChunkHound

From this directory, run the Python interpreter **in the environment containing ChunkHound**. Version 3.14 is recommended for reading current ChunkHound source. The script uses only the standard library.

```sh
python3 -I check.py chunkhound
```

If the client is installed separately (for example, with a tool manager), the default interpreter may not see it. To inspect a particular checkout or a site-packages directory, pass the parent of the `chunkhound/` package.

```sh
python3 -I check.py chunkhound --root /path/to/checkout
```

The script parses the provider type, the CLI choices and the registry without importing ChunkHound. A model ID needs to be specified separately. These are the results on the **tested artifacts**.

| Artifact | Bundled `kunavo` entry |
| --- | --- |
| [6.2.0 source distribution](https://pypi.org/project/chunkhound/6.2.0/) | missing |
| [6.3.0a37 source distribution](https://pypi.org/project/chunkhound/6.3.0a37/) | missing |
| [6.3.0a38](https://pypi.org/project/chunkhound/6.3.0a38/) through [6.3.0a42](https://pypi.org/project/chunkhound/6.3.0a42/) pre-releases | present in both wheels and the source distribution of each version |
| [109b8da, the merge of #658](https://github.com/chunkhound/chunkhound/commit/109b8dab04fa6dc651640dbea88e63819b9c757b) | present |

To try the preset with Python 3.14, [install the matching pre-release packages](chunkhound-preset.md#try-the-a42-pre-release). Keep an existing stable environment separate.

A provider can be present even when scanning files fails. If you built from source, [check the Python and native scanner together](chunkhound-preset.md#test-the-scanner-separately) before indexing.

Using 6.2.0? [Compare structured request formats on a local HTTP server](chunkhound-620.md) and check what the existing custom endpoint option can do.

[Compare the preset across two LLM roles](chunkhound-preset.md) with Python 3.14. Check schema handling, shared defaults and base URL overrides without sending your code to a model.

On a build with the entry, the provider is `kunavo` and an example chat model is `claude-haiku-4-5`. The corresponding environment variables are `CHUNKHOUND_LLM_PROVIDER`, `CHUNKHOUND_LLM_MODEL` and `CHUNKHOUND_LLM_API_KEY`. Check existing base URL and role-specific overrides first. This configures the LLM only. Research has [additional embedding and reranking requirements](https://github.com/chunkhound/chunkhound/blob/109b8dab04fa6dc651640dbea88e63819b9c757b/chunkhound/api/cli/parsers/research_parser.py).

## Gortex

The [tested main commit](https://github.com/zzet/gortex/commit/47c1ced4ef373ac4c9d452f8b6e94e4bc5f965ff) includes the preset documented in the [Gortex LLM guide](https://github.com/zzet/gortex/blob/47c1ced4ef373ac4c9d452f8b6e94e4bc5f965ff/docs/llm.md). [v0.64.14](https://github.com/zzet/gortex/releases/tag/v0.64.14) does not. Check your own binary from a trusted working directory.

```sh
gortex provider show kunavo | python3 -I check.py gortex
```

Keep this pipe local. A custom provider can include private headers. Do not paste the raw report into a support ticket. The script prints only a status message. To try a public sample before touching your configuration, run `python3 -I check.py gortex < gortex-example.txt`.

- **present (0)** means the inspected entry matches the expected preset. Gortex defaults to `claude-haiku-4-5`, uses `KUNAVO_API_KEY` and sends the schema in the prompt. Verify environment and project overrides separately.
- **custom (1)** means Gortex selected a custom provider. Check its destination and key variable before making a request. No files need to be deleted.
- **missing (1)** means the inspected ChunkHound source does not list this provider.
- **unknown (2)** covers missing files, empty input or unexpected layouts. If Gortex itself reported an unknown provider, the pipe received no usable report. Check that client's version and its own diagnostic.

For a deeper check, [replay three turns through the Gortex agent loop on a local TLS server](gortex-tls/). It covers tool results, a retry and rejection paths. To run the nine local checker tests, use `python3 -B -m unittest -v`.

### Using v0.64.14 without a built-in preset

A build of main at `47c1ced` and a build of the release tag both printed `v0.64.14` locally. Check the actual provider as shown above. For these two revisions, use the project's source build instructions if you build from source. The module's replace directives prevented installing the CLI with a versioned `go install` in the test environment.

If you have the older binary and need a local entry, choose an unused name such as `kunavo-manual`. The following command writes a custom provider. It stores the name of the environment variable and leaves the name `kunavo` available for the built-in preset after an upgrade.

```sh
gortex provider add kunavo-manual \
  --base-url https://api.kunavo.com/v1 \
  --model claude-haiku-4-5 \
  --api-key-env KUNAVO_API_KEY \
  --schema-mode prompt --prompt-profile frontier
gortex provider show kunavo-manual
```

Check the displayed fields locally. Select the custom entry with `GORTEX_LLM_PROVIDER=kunavo-manual` only for the process where you want to use it. Supply the key separately. The five configuration fields matched the merged preset on a fresh test profile. This manual entry will still have a custom source.

## Before real use

A remote LLM can receive source excerpts and search results. Use only repositories you are allowed to send to an external service. Review [data handling](https://kunavo.com/legal/privacy), [key management](https://kunavo.com/docs/authentication?utm_source=github.com&utm_medium=referral&utm_campaign=code_search_1216&utm_content=keys) and [usage prices](https://kunavo.com/pricing) first. Live requests can incur charges. A successful local check does not confirm the effective routing of a live request.
