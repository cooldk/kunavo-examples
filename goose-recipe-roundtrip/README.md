# Goose recipe inheritance: CLI → deeplink → ACP

A version-specific regression fixture for recipe authors sharing inherited templates. It runs the **official, unmodified Goose 1.61.1 macOS arm64 binary** through `recipe validate`, `run --render-recipe`, `recipe deeplink`, and the real stdio ACP decoder. Inputs are synthetic release-note templates; no recipe task or model session is requested.

This follows [the question in #13957](https://github.com/aaif-goose/goose/discussions/13957) and [Medamineelkhattabi's existing source/harness explanation](https://github.com/aaif-goose/goose/discussions/13957#discussioncomment-20058177). That answer already explains inherited variable collection and the second validation after deeplink decoding. Its author explicitly did not run the full CLI or deeplink command. This fixture contributes those release-binary checks and a runnable comparison, with credit to the earlier explanation.

## Observed matrix

`auditor=Ada` is synthetic. Text is abbreviated below; [example-output.json](example-output.json) retains exact strings and errors.

| Fixture | Validate | CLI render | Generated config | Actual ACP decode |
|---|---|---|---|---|
| Child overrides text and removes declaration | Missing definition | Same failure | Generation fails | Not requested |
| Child keeps parent's required declaration | Pass | Fixed archive text | Fixed text plus `auditor` declaration | Rejects unnecessary declaration |
| Child makes declaration optional, default empty | Pass | Fixed archive text, without input | Fixed text plus optional declaration | Rejects unnecessary declaration |
| Variable-free base → variable-free doc child | Pass | Fixed archive text | Fixed text, no parameters | Accepts |
| Variable-free base → parameterized sibling | Pass | `Send the draft to Ada.` | `Send the draft to .`; Ada is in URL query | Rejects unnecessary declaration |
| Parameterized template with no inheritance | Pass | `Send the draft to Ada.` | Keeps `{{ auditor }}`; Ada is in URL query | Accepts the template |

Two input controls also run: changing Ada to Bob leaves the overridden child's render unchanged, but changes the parameterized sibling's render. Two plain-template deeplinks have identical `config` values and different query values. Thus the fixture distinguishes rendering with inputs from packaging a template plus URL parameters.

For these fixtures, successful generation of a deeplink does not establish that the decoder accepts its config. The variable-free doc child passes both stages. The optional declaration works for local rendering while its generated config fails the second validation. These are observations about this pinned version, not a new defect report or a recommendation to remove declarations indiscriminately.

## Run

Tested with macOS arm64, Python 3.12.13 and PyYAML 6.0.3. The harness requires macOS `sandbox-exec` and the exact binary digest below. It deliberately has no unguarded fallback.

Obtain the official release archive separately, before the offline run:

- [Goose 1.61.1 macOS arm64 archive](https://github.com/aaif-goose/goose/releases/download/v1.61.1/goose-aarch64-apple-darwin.tar.bz2)
- Archive SHA-256: `1da551c55be746369e4af58bc6eb5e9dd67fb5ce682cb8683246e0c7dda1d0dc`
- Extracted `goose` SHA-256: `87dce2da28a0bfc5f3bba51c41469c57d2cecddc1f61da4b924ed7fceb281732`

From this directory:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py --goose /absolute/path/to/goose > actual-output.json
```

Setup downloads require network access. The actual probe performs no downloads. It checks the binary digest/version, sends the synthetic fixtures through the native commands, parses their actual outputs, and ends with 72 passed checks. Compare `actual-output.json` with the recorded example; `python_version` can differ if you choose another Python patch release.

## Boundaries

- Every Goose child runs with a newly constructed environment, temporary home/config paths, disabled keyring, and a macOS `deny network*` profile. A local TCP control must fail with a permission error before testing proceeds. This is not a general filesystem or process security audit.
- The ACP client sends only `initialize` and five `_goose/unstable/recipes/decode` requests. The method is explicitly **unstable** and version-specific. It receives the URL's `config` value, as required by this native decoder; the harness does not click or open a `goose://` link.
- There is **no Desktop UI/import/session test**, no model/provider request, no MCP server, and no Kunavo compatibility claim. Decoder acceptance does not establish that a later interactive session will run successfully.
- The full CLI and ACP server are real. The templates, user labels, and report text are synthetic. The Python process implements the ACP client and parses results; it does not replace Goose's template engine or decoder.
- v1.62.0 was the latest release observed on 2026-12-10 and was not tested. Neither current-version behavior nor maintainer intent is inferred from this v1.61.1 result.

Exact release/source hashes and upstream links are in [SOURCE_PROVENANCE.json](SOURCE_PROVENANCE.json). Goose is Apache-2.0 licensed; no upstream implementation or binary is vendored here. The fixture files and harness are MIT licensed. The expected diagnostic originates in native Goose output.

Disclosure: maintained by the Kunavo operator; code and documentation were AI-assisted. This is an offline developer example requiring no Kunavo account or key.
