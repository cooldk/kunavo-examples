# Observe the body before accepting a JSON response

A small Undici example separates four facts: response headers arrived, the transport body finished, the completed body parsed as JSON, and the HTTP status plus fixture shape were acceptable.

I operate Kunavo and prepared this example with AI assistance for asynchronous API client work. It only runs synthetic HTTP/1.1 fixtures on `127.0.0.1`; no credentials, external API, generation task, customer data or billing call is used.

## Reproduce

The recorded run used Node.js 26.3.0 and the npm Undici package 8.14.1. It does not use the version embedded in Node's global `fetch`.

```sh
npm ci --ignore-scripts
npm test
```

Five GET requests, one per scenario, go to a fresh loopback server. One deliberately advertises more bytes than it sends; one sends headers then stalls. All client bodies are consumed or destroyed and the dispatcher, sockets, fixture timers and server are closed afterward.

## Observed evidence

| Synthetic response | Status visible | Body complete | JSON parseable from received bytes | Accepted by example |
| --- | --- | --- | --- | --- |
| Complete JSON | 200 | Yes | Yes | Yes |
| Valid JSON prefix, overstated length, socket closed | 200 | No | Yes | No |
| Complete but malformed JSON | 200 | Yes | No | No |
| Complete JSON error response | 503 | Yes | Yes | No |
| Headers followed by a body stall | 200 | No | No bytes | No |

The [recorded output](example-output.json) has **18 checks**. The truncation produced `UND_ERR_SOCKET`; the stall produced `UND_ERR_BODY_TIMEOUT`. The exact truncation error class is recorded, not treated as a portable guarantee for every server or Node version. The success condition requires full body completion before parsing is accepted, then a 2xx status and the expected synthetic task fields.

The surprising fixture is the truncated response: all 46 received bytes form valid JSON, but HTTP promised 16 more bytes. Parsing that prefix in an error handler and recording success would discard the transport failure. Conversely, a complete body does not imply valid JSON or a successful status.

These are documented transport/body boundaries made observable, not an Undici defect or a generic response validator. The shape check is deliberately specific to one synthetic fixture. The program does **not** decide whether replay is safe, resubmit a POST, implement streaming-event completeness, or claim production/model compatibility. It does not test TLS, HTTP/2, compression or an external proxy.

## References

- [Undici Dispatcher request and response body](https://github.com/nodejs/undici/blob/main/docs/docs/api/Dispatcher.md#dispatcherrequestoptions-callback).
- [Undici errors](https://github.com/nodejs/undici/blob/main/docs/docs/api/Errors.md).
- [Source provenance](SOURCE_PROVENANCE.json) records the installed npm artifact and selected source hashes.
