# Java readers for synthetic streaming tool-call deltas

A small client-side fixture for reviewing incremental Chat Completions tool-call streams. It runs a JDK HTTP server on `127.0.0.1`, returns deterministic SSE, and reads that stream using three **separate classpaths**:

- OpenAI Java SDK `4.119.0`, using `ChatCompletionAccumulator`.
- Spring AI `2.1.0`, using `OpenAiChatModel.stream`. This version uses OpenAI Java underneath (its resolved core dependency is `4.101.0`); these are three front ends, not three independent wire-protocol implementations.
- LangChain4j `1.24.1`, using `OpenAiStreamingChatModel` and `StreamingChatResponseHandler`.

The cases keep tool IDs and function names on the opening delta only. Later deltas carry an index and argument fragments. The parallel case opens index 0, opens index 1, then interleaves their argument fragments. A `contiguous_parallel` control uses the identical two-tool deltas but finishes index 0 before starting index 1. The original single and interleaved sequences are unchanged. All finish with `finish_reason: "tool_calls"` and `[DONE]`.

Each case checks exactly one loopback POST, final tool count, exact IDs/names/argument strings, and the final tool-call finish reason. Each successful single case has 7 assertions; each successful parallel case has 10 (27 total if all three cases pass). A failed case is retained in the JSON report, the remaining cases still run, and the process exits nonzero. A nonzero exit is **not** rewritten as success.

## Scope

This is an injected SSE **consumer parsing** test. The requests do not register callable tools. There is no model invocation, tool execution, real API credential, usage billing, or Fornax server/engine/Reply integration. It does not test real provider behavior, cancellation, Unicode byte splits, malformed JSON, reconnect/retry behavior, or every valid tool-call event shape.

`observed_client_events` has a different unit in each front end: OpenAI chunks, Spring responses, or LangChain partial-tool callbacks. Those counts are diagnostic and must not be compared as equivalent throughput or callback-coverage metrics.

## Reproduce

Requires JDK 21+, Python 3, Maven 3.9.11, and macOS `sandbox-exec`. The Java sources are portable; this supplied runner deliberately requires the macOS network sandbox and refuses to silently run without it.

```sh
python3 run.py \
  --java-home /absolute/path/to/jdk-21 \
  --maven /absolute/path/to/apache-maven-3.9.11/bin/mvn \
  --work-dir /tmp/java-stream-tool-check
```

Maven first downloads the pinned open-source dependencies into the chosen work directory. It uses empty user/global settings and `MAVEN_SKIP_RC=true`. Compilation and JVM execution use separate class directories and resolved classpaths per client; no global Java installation or repository source is modified.

The runtime environment is built from an allowlist and contains no inherited credentials or proxy variables. `user.home` is isolated. The HTTP client URL and server bind address are `127.0.0.1`; the JVM runs with `java.net.preferIPv4Stack=true`. The runtime sandbox denies network access except localhost. `loopback-placeholder` is a synthetic authentication string sent only to that local server; it is not a usable credential. Header values are not logged.

Raw JSON reports default to the work directory, not this source tree. `--output PATH` chooses a different report location. The report retains compilation and runtime failures. `--skip-resolve` reuses already resolved classpaths; `--clients langchain` selects one module.

The sandbox policy can be checked independently after the runner creates `runtime.sb`:

```sh
/usr/bin/sandbox-exec -f /tmp/java-stream-tool-check/runtime.sb \
  /usr/bin/python3 sandbox_control.py
```

The control requires a successful loopback connection and an OS `PermissionError` for a non-loopback documentation address. A timeout or network-unreachable exception does not count as a successful denial check.

## Result interpretation

Recorded on 2026-12-06 with JDK 21.0.11; see [result-summary.json](result-summary.json).

| Front end | Single | Interleaved two tools | Contiguous two tools | Process exit |
| --- | --- | --- | --- | --- |
| OpenAI Java 4.119.0 | Pass | Pass | Pass | 0 |
| Spring AI 2.1.0 | Pass | Pass | Pass | 0 |
| LangChain4j 1.24.1 | Pass | Fail | Pass | 1 |

The combined run made 9 loopback requests: 8 cases passed, 1 case failed, and 71 assertions passed. The aggregate runner exits 1 because the compatibility failure remains. Spring's sync/async clients are created through its public `OpenAiSetup` factories, supplied to the model builder, and explicitly closed in `finally`; the runner does not force JVM success or suppress a lifecycle timeout. A local client pass only establishes that the pinned front end consumed these three synthetic event sequences. It is not evidence that a server emits those sequences, nor a guarantee about other versions or deployments.

The LangChain4j `1.24.1` run passed the single-call and contiguous two-tool cases but rejected the interleaved case with `IllegalArgumentException: name cannot be null or blank`. The original first-delta-only name/ID sequence is retained. In the tagged implementation, `ChatCompletionEventDispatcher` switches a single `ToolCallBuilder` on index changes; returning to a prior index after reset reaches a partial-call builder without its earlier name. This is a narrow observed compatibility boundary, not a claim about Fornax itself.

## Sources

- [Fornax4j issue 392](https://github.com/liberation-data/fornax4j/issues/392)
- [Fornax contribution guidelines](https://github.com/liberation-data/fornax4j/blob/main/CONTRIBUTING.md)
- [OpenAI Java SDK](https://github.com/openai/openai-java/tree/v4.119.0)
- [Spring AI OpenAI chat model reference](https://docs.spring.io/spring-ai/reference/api/chat/openai-chat.html)
- [LangChain4j streaming callbacks](https://docs.langchain4j.dev/tutorials/response-streaming/)
- [LangChain4j 1.24.1 event dispatcher](https://github.com/langchain4j/langchain4j/blob/1.24.1/langchain4j-open-ai/src/main/java/dev/langchain4j/model/openai/internal/ChatCompletionEventDispatcher.java)

Prepared with AI assistance by a Kunavo operator. The fixture uses synthetic data and makes no claim of official endorsement.
