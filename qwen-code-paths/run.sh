#!/bin/sh
# Fetch one checksum-pinned public package. Run it without an external network.
set -eu
dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$dir/verify.mjs" "$dir/en.json" "$dir/ko.json" "$tmp/"
curl --fail --location --silent --show-error --proto '=https' --max-time 120 \
  'https://registry.npmjs.org/@qwen-code/qwen-code/-/qwen-code-0.29.10.tgz' -o "$tmp/cli.tgz"
digest='b7/t4Sc4fyNnCcZLp1gxcSGD2RVpQa9u0uiuw2IVmFCX2uTPzNKccyZEgyZeBOwfKnsOPFjSyNEvZtt4mWhWFQ=='
actual=$(openssl dgst -sha512 -binary "$tmp/cli.tgz" | openssl base64 -A)
if [ "$actual" != "$digest" ]; then
  echo "Unexpected package checksum" >&2
  exit 1
fi
# The unprivileged container needs to read just these four public files.
chmod 755 "$tmp"
chmod 644 "$tmp"/*
docker run --rm --init --network=none --cap-drop ALL --security-opt no-new-privileges \
  --memory=2g --cpus=2 --pids-limit=150 --read-only --tmpfs /tmp:rw,exec,size=640m \
  --user 1000:1000 -v "$tmp:/fixture:ro" -e HOME=/tmp/home -e CI=true \
  node:24.23.0-alpine sh -ec 'cd /tmp
    mkdir -p home/.qwen
    tar xzf /fixture/cli.tgz
    test "$(node package/cli-entry.js --version)" = "0.29.10"
    exec node /fixture/verify.mjs'
