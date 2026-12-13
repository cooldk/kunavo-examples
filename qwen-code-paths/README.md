# What path does Qwen Code send for a custom provider?

If a Sonnet call returns 404 in Qwen Code, start by checking how the CLI joins the base URL to the request path. Giving it a complete Chat Completions URL can append the same route twice.

We ran Qwen Code 0.29.10 against an isolated local HTTP server. The two small settings files use the same model and differ in the language of their description. The test replaces the host before starting the client. The mock streams a fixed answer for every path, including malformed ones, so we can record the first destination without guessing from an error message.

| Settings | Base path supplied | Request path recorded |
| --- | --- | --- |
| Korean and English | `/v1` | `/v1/chat/completions` |
| Korean | `/v1/` | `/v1/chat/completions` |
| English | `/team/demo/v1` | `/team/demo/v1/chat/completions` |
| English | `/v1/chat/completions` | `/v1/chat/completions/chat/completions` |
| Korean | `/` | `/chat/completions` |

## Reproduce all six cases

Use a POSIX shell, curl, OpenSSL and Docker. Read [run.sh](run.sh) and [verify.mjs](verify.mjs) before running.

```sh
cd qwen-code-paths
sh run.sh
```

The initial download needs internet access. The script checks the public npm package against its pinned SHA-512 digest and runs the CLI in a disposable container with external networking disabled. It mounts only the public test inputs, uses a new home for each case, and passes a synthetic key to the child process. No account, real model key or paid inference is needed.

Each output row reports the path, model, streaming mode, whether every request carried the synthetic value, and whether the client returned the test response. Requests per invocation may vary. The test checks every recorded path and deliberately does not assert a fixed request count. See [the captured output](observed.jsonl).

## Apply the result

Compare the recorded suffix with the path in your provider’s reference. For example, the [Kunavo Chat Completions reference](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=qwen_cli_path_dec14) uses `/v1/chat/completions`. For this client, the matching base URL ends in `/v1`. If the path is correct, check the selected model ID and endpoint. Do not include credentials or prompt contents in bug reports.

See the [Qwen Code release](https://github.com/QwenLM/qwen-code/releases/tag/v0.29.10) and [model provider configuration](https://qwenlm.github.io/qwen-code-docs/en/users/configuration/model-providers/). These observations cover the tested CLI version, the OpenAI-compatible provider and a mock response. They do not establish production compatibility, a particular HTTP status or support for tools.

Prepared by Kunavo’s operator with AI assistance. Tested offline after downloading the package on December 14, 2026.
