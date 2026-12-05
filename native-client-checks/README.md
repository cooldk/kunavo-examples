# Three small client-boundary checks

These exercises use actual client tools with synthetic inputs. They need no real
model key or paid API call. Maintained by Kunavo's operator; code and writing were
prepared with AI assistance.

| Exercise | What runs | What it establishes |
|---|---|---|
| [LLM log states](README-llm.md) | LLM 0.38 CLI handlers and a loopback HTTP fixture | Known, zero and missing usage stay distinct; one synthetic HTTP 400 does not create a successful response row |
| [FastMCP environment boundary](README-fastmcp.md) | Four FastMCP 4.2.7 STDIO client/server sessions | Explicit child environment settings differ from a non-allowlisted setting in the launching process |
| [Exact Nushell CSV totals](README-nushell.md) | Nushell 0.117.0 on the existing synthetic daily CSV | Strict decimal text can be converted to bounded integer microdollars without floating-point addition |

Each guide contains its own setup, checks, versions and limits. Dependencies are
installed separately; the LLM and FastMCP experiments should run with the clean
environment commands shown in their guides. No exercise validates a live provider,
production billing, a GUI client or a deployed integration. Do not turn missing
usage into zero or treat these synthetic amounts as a price quote.
