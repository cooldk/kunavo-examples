# Why did the Harness9 SDK pick Haiku when I set Sonnet?

We operate Kunavo and used AI to prepare and test this example. It runs the public Go SDK against an in-memory HTTP transport. All credentials, messages and responses are synthetic.

In [Harness9 v2.1.1](https://github.com/ZhangShenao/harness9/releases/tag/v2.1.1), [the server](https://github.com/ZhangShenao/harness9/blob/v2.1.1/cmd/harness9-server/main.go#L79-L85) reads `LLM_MODEL` when no model flag is supplied. [The Go constructor](https://github.com/ZhangShenao/harness9/blob/v2.1.1/harness.go#L193-L200) chooses a provider default when given an empty string. This can silently change the requested model when moving server configuration into a Go program.

Set `LLM_PROVIDER=kunavo` explicitly when several credentials are present. With `LLM_MODEL=claude-sonnet-4-6`, we observed the following body fields for `POST /v1/chat/completions`.

| Argument to `harness9.NewProviderFromEnv` | Request model |
| --- | --- |
| `""` | `claude-haiku-4-5` |
| `os.Getenv("LLM_MODEL")` | `claude-sonnet-4-6` |
| `"claude-haiku-4-5"` | `claude-haiku-4-5` |
| `"gpt-5-5"` | `gpt-5-5` |

To honor the environment, read the value in the calling code. If an empty setting is an error for your application, validate it before calling the constructor.

```go
p, err := harness9.NewProviderFromEnv(os.Getenv("LLM_MODEL"))
```

[Compare the model ID across clients](https://cooldk.github.io/kunavo-examples/routes/?client=harness9) using the same Haiku example.

## Run the check

Use Go 1.25.3 or later. From this directory, download the pinned modules once, then run the test with module downloads disabled.

```sh
go mod download
GOPROXY=off go test -mod=readonly -count=1 -v .
```

[The test](model_test.go) checks the model ID, selected key, endpoint and reply. It swaps the default HTTP transport during each serial case and restores it afterwards. It exercises request construction only. No API account or paid call is needed.

For live setup, see [Harness9's Kunavo guide](https://zhangshenao.github.io/harness9/docs/quick-start#using-kunavo). The [Chat Completions guide](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=harness9_model_1217&utm_content=constructor) describes model IDs and request fields.
