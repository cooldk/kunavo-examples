#!/bin/bash
# Run after downloading the modules listed by GoModel v0.2.14. See README.md.
set -euo pipefail
umask 077
if [[ $# != 1 || $(uname -s) != Darwin || $(uname -m) != arm64 ]]; then
    echo "Usage on Apple silicon macOS: bash build-gomodel.sh /path/to/GoModel" >&2
    exit 1
fi
if [[ -e ./gomodel-loopback || -L ./gomodel-loopback ]]; then
    echo "Use a directory without an existing gomodel-loopback" >&2
    exit 1
fi
commit=875099315df9c587d23a5f4b56df99b926af688d
work=$(mktemp -d "${TMPDIR:-/tmp}/gomodel-replay.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
work=$(cd "$work" && pwd -P)
export GIT_NO_LAZY_FETCH=1 GOWORK=off GOTOOLCHAIN=local GOENV=off GOPROXY=off GOSUMDB=sum.golang.org
export GOFLAGS="" CGO_ENABLED=0 GOARM64=v8.0 GOARCH=arm64 GOOS=darwin
if [[ $(go env GOVERSION) != go1.27.5 ]]; then
    echo "Use Go 1.27.5 on PATH to reproduce this binary" >&2
    exit 1
fi
mkdir "$work/src"
git -C "$1" archive "$commit" | tar -xf - -C "$work/src"
(
    cd "$work/src"
    go mod verify
    mkdir -p internal/admin/dashboard/static/dist
    cp -R tools/fixtures/dashboard-stub/. internal/admin/dashboard/static/dist/
    # The stock CLI listens on all interfaces. Change only this temporary copy.
    sed -i '' 's/listenOn(":" + appCfg.Server.Port)/listenOn("127.0.0.1:" + appCfg.Server.Port)/' run/run.go
    grep -Fq 'listenOn("127.0.0.1:" + appCfg.Server.Port)' run/run.go
    v=github.com/enterpilot/gomodel/internal/version
    go build -buildvcs=false -trimpath -tags=grpcnotrace -mod=readonly \
        -ldflags="-s -w -X $v.Version=v0.2.14-loopback -X $v.Commit=8750993" \
        -o "$work/gomodel" ./cmd/gomodel
    cd "$work"
    echo '15fe047d1b264f2b8ccbc2277f82cdb25936c29752f861b33e68899d671a485d  gomodel' | shasum -a 256 -c -
)
set -C
cat "$work/gomodel" > ./gomodel-loopback
chmod 700 ./gomodel-loopback
