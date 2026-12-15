# Keep the provider when selecting a model in rust-genai

`all_model_names` returns bare IDs. If you pass `claude-haiku-4-5` straight to `exec_chat`, the default resolver picks Anthropic. With `gpt-6-sol` it picks OpenAI Responses. A picker that stores the adapter alongside each ID can route both through the intended gateway.

This example sends real HTTP requests to a server on `127.0.0.1`. It uses a placeholder token and synthetic responses. It needs no account or API key.

[Compare the client input and request body in your browser](https://cooldk.github.io/kunavo-examples/routes/?client=rust).

## Run both versions

Use a current stable Rust toolchain. Tested with Rust 1.97.0. From this directory, fetch the locked dependencies from crates.io and GitHub once. Both runs then work offline with loopback networking enabled.

```sh
cargo fetch --locked
cargo run --offline --locked
cargo run --offline --locked --features native
```

| Run | Client | Catalog IDs returned | Example value passed to `exec_chat` |
| --- | --- | --- | --- |
| Default | [genai 0.7.7](https://docs.rs/genai/0.7.7/genai/adapter/enum.AdapterKind.html) with `Custom(1)` | All four, including an image and an unclassified ID | `genai_1::claude-haiku-4-5` |
| `--features native` | [Merged adapter at 5e50070](https://github.com/jeremychone/rust-genai/commit/5e50070dbee606b7ffdf490a749060813893b2b5) | The two entries marked `kunavo.endpoint = "chat"` | `kunavo::claude-haiku-4-5` |

The native build uses the Git revision that merged [PR #442](https://github.com/jeremychone/rust-genai/pull/442). Its manifest says `0.8.0-alpha.3`. The `native` feature belongs to this example.

Both runs should end with this line.

```text
PASS  1 GET /v1/models and 2 POST /v1/chat/completions on loopback
```

[The client](src/main.rs) checks how each bare ID resolves without sending it to the default provider. It adds the namespace before calling `exec_chat`. [The local server](src/fixture.rs) checks the path, Bearer header, user message, stream flag and model ID. In both runs, the Claude request must carry `"model": "claude-haiku-4-5"` on the wire. The namespace stays in the Rust client.

## Applying this in your own app

- With 0.7.7, use `GENAI_1_ENDPOINT=https://api.kunavo.com/v1/` and provide `GENAI_1_API_KEY` through your secret store. Keep the trailing slash. For a dynamic chat picker, read `data[].kunavo.endpoint` from the raw model catalog and keep only `chat` rows. The generic adapter returns names without the routing metadata, so this small fixture uses two known chat IDs.
- With the pinned native adapter, use `KUNAVO_API_KEY` and the `kunavo::` prefix. The adapter already has the endpoint and filters the catalog for chat.
- In a separate application, enable TLS through the SDK’s default features and use its default client configuration. This example disables TLS, proxies and redirects, and overrides the endpoint and authentication in code. Setting environment variables alone leaves the example on loopback.

Check the [Kunavo chat guide](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=rust_genai_1216&utm_content=rust_genai_routing) and confirm the exact model ID in your account before making a live request. Live inference can incur charges. This check covers local routing and serialization. It cannot establish account access, current model availability or billing.

Maintained by Kunavo’s operator with AI assistance.
