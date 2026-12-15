# Gortex preset test over local TLS

This test exercises the Kunavo preset on [Gortex main at 47c1ced](https://github.com/zzet/gortex/commit/47c1ced4ef373ac4c9d452f8b6e94e4bc5f965ff), which includes [#2439](https://github.com/zzet/gortex/pull/2439) via [#2448](https://github.com/zzet/gortex/pull/2448). It uses the real provider factory, HTTP client and agent loop with Gortex’s `MockBackend` and scripted replies from a local Go TLS server. It needs no API key and makes no inference calls.

## Run

Use Python 3, Go 1.27.3 or newer, a C compiler and a platform that supports Go’s race detector. From this directory, fetch the tested revision into a fresh folder and cache five Go modules. This setup step needs network access.

```sh
git init gortex-src
git -C gortex-src fetch --depth=1 https://github.com/zzet/gortex.git 47c1ced4ef373ac4c9d452f8b6e94e4bc5f965ff
git -C gortex-src checkout --detach FETCH_HEAD
(cd gortex-src && go mod download golang.org/x/sys github.com/pkoukk/tiktoken-go \
  github.com/pkoukk/tiktoken-go-loader github.com/dlclark/regexp2 github.com/google/uuid)
```

With the checkout and modules available, run offline.

```sh
python3 run.py ./gortex-src
```

The runner uses `go test -race -overlay` to expose the test inside Gortex’s `internal/llm/provider` package without editing the checkout. It disables Go module downloads and redirects the connection to the loopback listener. TLS verification uses the local test certificate. The request retains the preset’s host, path, model, dummy bearer and output budget.

## Tested revisions

The same overlay passed on the [original preset](https://github.com/zzet/gortex/commit/2506526560c037302c0463eabb86dfd2c89c7cf1) and on the staging snapshots [f99cc7e](https://github.com/zzet/gortex/commit/f99cc7e156e770b64dcc249668a7a847d220e7d6) and [b568b69](https://github.com/zzet/gortex/commit/b568b69e4c924d23123eed1fdb9b313ff08dab41). The fixture fails at the preset check on v0.64.14. No change to a user profile is required.

## Expected result

All five subtests pass. The agent calls `search_symbols`, passes the result to `get_callers` and returns a final answer. A separate tool with no declared parameters exercises the open `args` schema and a single retry after an empty HTTP 200. The other cases check that malformed text, an unknown tool and HTTP 401 stop without dispatching a tool.

The test checks request construction, tool handling and error paths. Live model quality, service availability and account access remain untested.
