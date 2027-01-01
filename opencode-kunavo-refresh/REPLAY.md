# Reproduce the comparison

The offline harness needs Linux arm64 inside Docker. It never submits prompts. It uses a fresh temporary home for each case, a placeholder key, local model data and loopback HTTP. In the manual case it checks each supplied configuration against an expected object before loading it.

## Collect the inputs

Use an empty temporary directory for the following steps. Copy `replay.mjs`, `v1.example.json` and `v2.example.json` into it from this directory. The download step requires internet access. The two CLI packages have different names. Check the package digests on npm and review the inputs before running them. The harness checks the binary SHA-256 values and will stop if they differ.

```sh
set -eu
npm pack --ignore-scripts opencode-linux-arm64@1.19.6
npm pack --ignore-scripts @opencode/cli-linux-arm64@2.7.0
tar -xOf opencode-linux-arm64-1.19.6.tgz package/bin/opencode > 1.19.6
tar -xOf opencode-cli-linux-arm64-2.7.0.tgz package/bin/opencode > 2.7.0
chmod 755 1.19.6 2.7.0
curl -fsS https://models.dev/api.json -o v1.json
curl -fsS https://models.dev/experimental/v2.0/providers/kunavo.json -o v2.json
docker pull node:24-bookworm-slim
```

## Run with external networking disabled

Only use the temporary directory containing these public inputs. Do not mount your home or any real project.

```sh
docker run --rm --network none --read-only --user node \
  --tmpfs /tmp:exec,mode=1777 --cap-drop ALL \
  --security-opt no-new-privileges --pids-limit 190 --cpus=2 \
  -v "$PWD:/lab:ro" -w /tmp node:24-bookworm-slim node /lab/replay.mjs
```

The ten JSON lines report the count under `kunavo/`, the exact target IDs seen there, and any manually named IDs under `kunavo-local/`. The file and HTTP fixtures contain only the selected provider, so they cannot validate other providers. A 200 response here is from the test catalog server. A 503 response is a synthetic catalog outage. The older CLI uses an explicit refresh against the local mirror. The 2.7.0 CLI uses its normal startup path with the mirror redirected to loopback. On a cold start the timing of that background fetch can affect what the first command prints.

[Observed output](observed.jsonl) records a point in time. The `source` field is the SHA-256 digest of the entire supplied catalog file, even for cases that leave it unused. The remote catalogs can change. A controlled run with no key and no manual entry listed zero Kunavo IDs in both versions. Repeating each HTTP case three times and listing again in the same temporary home produced the same counts in these tests. No desktop, terminal UI, account permissions, routing or live model execution was tested.
