# Does my build of aimux include Kunavo?

[简体中文](README.zh-CN.md)

I operate Kunavo. We found two revisions labeled 0.8.1 with different provider lists. Before changing your API key, ask the registry in the Rust application you actually run.

| Source checked on 19 December 2026 | Named Kunavo preset |
| --- | --- |
| [Published aimux-providers 0.8.1](https://crates.io/crates/aimux-providers/0.8.1) and [v0.8.1 tag](https://github.com/arcships/aimux/releases/tag/v0.8.1) | Absent |
| [Commit 3ac3d3a after PR #577](https://github.com/arcships/aimux/pull/577) | Present |

## Check your own project

If your current package already depends on `aimux-providers`, copy [check_aimux.rs](check_aimux.rs) into that package's `examples/` directory, keeping the filename. Run this from the package directory on macOS or Linux.

```sh
scratch=$(mktemp -d)
cargo run --locked --example check_aimux --target-dir "$scratch"
```

Cargo may need to download dependencies. You can add `--offline` with a populated local cache. The example itself makes no API requests and requires no key. It reads the **name** of the environment variable from the registry.

- `kunavo: absent` means this build lacks the named preset. Keep any working custom configuration. Changing credentials cannot add an entry to the local registry.
- `kunavo: present (https://api.kunavo.com/v1, KUNAVO_API_KEY)` means the name, base URL and environment variable match the merged Chat Completions preset. This does not check your balance, model access or the server. For an actual API request, see the [Kunavo quickstart](https://kunavo.com/docs/quickstart?utm_source=github.com&utm_medium=referral&utm_campaign=aimux_preset_1219).
- A different metadata combination exits with status 1. Check your installed provider list before assuming the configuration still matches.

## Compare two upstream checkouts

In each checkout put the file in `aimux-providers/examples/`. From each workspace root run the command below with a **fresh** target directory. Use an isolated checkout for this test so you don't change your production dependencies.

```sh
cargo run -p aimux-providers --example check_aimux --target-dir "$(mktemp -d)"
```

We saw a false positive while sharing a build directory between two checkouts. With [separate build directories](https://doc.rust-lang.org/cargo/reference/build-cache.html), the probe agreed with the registry in each source tree. We also compared the published crate's registry, by-name lookup and library entry point with the tag. All three matched byte for byte. The result applies to the two revisions above.

Prepared with Codex. The probe only inspects local provider metadata.
