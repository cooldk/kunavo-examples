# When should a gateway record a streamed reply?

A client can receive the full text before the upstream sends token counts. This small Go test explores how to deliver text immediately and make one accounting attempt when a stream ends. The same three frame orders appear in the [AIPlug client replay](../aiplug-stream/).

Run from this directory with Go 1.24 or later. The test uses only the standard library, an ephemeral loopback HTTP server and synthetic replies. It needs no API key, module download or model.

~~~sh
go test -v stream_test.go
go test -race -count=20 stream_test.go
~~~

The race detector is optional and requires a supported platform and C toolchain.

## What the test checks

1. The upstream sends `Hello` and flushes. It waits for the callback to observe that text before releasing the rest of the stream. This tests delivery order without a timing threshold.
2. The adapter tracks `finish_reason` separately from `usage`. Reporting 7 input and 3 output tokens before, with or after the last choice yields the same result. An explicit zero differs from an absent report.
3. Under this fixture's contract, a missing `[DONE]` means interruption. The result retains any usage already received. A cancelled context or simulated downstream write error releases a blocked upstream.
4. The caller makes one recording attempt using a short, independent deadline, including after cancellation. The model call always uses the original context. The recording function is a test double. A real store can fail and may require idempotent writes.

The adapter handles one JSON data line per event and at most one choice. It omits request construction beyond an empty POST, tool calls, real storage and pricing. A production gateway should choose its own timeout and EOF policy. An estimate for a partial response should be marked as such.

Maintained by Kunavo's operator. Prepared and tested with Codex.
