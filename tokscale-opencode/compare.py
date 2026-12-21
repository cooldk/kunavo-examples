"""Compare two published Apple silicon CLIs with synthetic OpenCode records.

The cache entries are prepared by this script. This covers offline pricing
behavior, not feed downloads, online refresh, or billing.
"""

import csv
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
from decimal import Decimal as D
from pathlib import Path

DIGEST = {
    "4.26.1": "138428182f7b8dbf1783a882b70f7d9b04834389c9a970d61813f17a01c4cba6",
    "4.27.0": "f02d8e6a52b29e8823554cc0ef87c9342c1684fcbb1a453f050be48886cb0b2e",
}

policy = """(version 1)
(allow default)
(deny network*)
(deny file-read* file-write*)
(allow file-read* (literal "/") (subpath "/System/Library") (subpath "/usr/lib") (subpath "/usr/share")
  (subpath "/private/var/db/timezone") (literal "/private/etc/localtime")
  (literal "/dev/random") (literal "/dev/urandom") (literal (param "CLI")))
(allow file-read* file-write* (subpath (param "PROFILE")) (literal "/dev/null"))
(allow file-read-metadata (literal "/dev") (literal "/tmp") (literal "/private")
  (literal "/private/tmp") (literal "/var"))
(deny process-exec)
(allow process-exec (literal (param "CLI")))
(deny signal)
(allow signal (target same-sandbox))
"""


def run(cli, rows, card, command, model="gpt-6-2-sol"):
    with tempfile.TemporaryDirectory(dir=Path.cwd()) as scratch:
        root = Path(scratch)
        home = root / "home"
        tmp = root / "tmp"
        config = root / "etc"
        xdg = home / ".local/share"
        sessions = xdg / "opencode/storage/message/ses_456"
        for f in (tmp, home, sessions, config / "cache"):
            f.mkdir(parents=True, exist_ok=True)
        marker = int(time.time())
        cache = {"timestamp": marker, "parser_version": 1, "data": {"kunavo/" + model: card}}
        (config / "cache/pricing-models-dev.json").write_text(json.dumps(cache))
        for i, (pin, pout) in enumerate(rows):
            msg = {
                "id": f"msg_test_{i}",
                "sessionID": "ses_456",
                "role": "assistant",
                "modelID": model,
                "providerID": "kunavo",
                "cost": 0,
                "tokens": {
                    "input": pin,
                    "output": pout,
                    "reasoning": 0,
                    "cache": {"read": 0, "write": 0},
                },
                "time": {"created": (marker - 20 + i) * 1000},
            }
            (sessions / f"msg_{i}.json").write_text(json.dumps(msg))
        env = dict(
            HOME=str(home),
            CFFIXED_USER_HOME=str(home),
            TMPDIR=str(tmp),
            XDG_DATA_HOME=str(xdg),
            TOKSCALE_CONFIG_DIR=str(config),
            XDG_CACHE_HOME=str(home / ".cache"),
            XDG_CONFIG_HOME=str(home / ".config"),
            PATH="/bin:/usr/bin",
            TERM="dumb",
            RAYON_NUM_THREADS="1",
            LANG="en_US.UTF-8",
            NO_COLOR="1",
        )
        proc = subprocess.run(
            [
                "/usr/bin/sandbox-exec",
                "-D",
                "PROFILE=" + str(root),
                "-D",
                "CLI=" + str(cli),
                "-p",
                policy,
                cli,
                *command,
            ],
            check=False,
            env=env,
            cwd=root,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=36,
            text=True,
        )
        if proc.returncode:
            raise RuntimeError([proc.returncode, proc.stderr[:132]])
        return proc.stdout.replace(str(root), "<temporary>")


def check(cond, msg):
    if not cond:
        raise RuntimeError(msg)


def prepare(path, version):
    binary = Path(path).resolve(strict=True)
    with binary.open("rb") as src:
        check(
            hashlib.file_digest(src, "sha256").hexdigest() == DIGEST[version],
            "Unexpected npm binary for " + version,
        )
    check(
        run(binary, [], {}, ["--version"]).strip() == "tokscale " + version,
        "Unexpected version banner",
    )
    return binary


def main():
    if (
        sys.platform != "darwin"
        or os.uname().machine != "arm64"
        or sys.version_info < (3, 11)
        or len(sys.argv) != 4
    ):
        raise SystemExit("Use Python 3.11+ on macOS arm64 with two binary paths and rates.json.")
    versions = {v: prepare(path, v) for v, path in zip(DIGEST, sys.argv[1:3])}
    cards = json.loads(Path(sys.argv[3]).read_text())
    out = csv.writer(sys.stdout, lineterminator="\n")
    out.writerow(
        [
            "id",
            "case",
            "cache",
            "requests",
            "input",
            "output",
            "expected_usd",
            "v4261_usd",
            "v4270_usd",
        ]
    )
    opts = ["models", "--offline", "--json", "--no-spinner"]
    for name, cost in sorted(cards.items()):
        base = cost["base"]
        tier = cost["long"]
        check(cost["above"] == 272000, "Incorrect threshold")
        for fixture in ("base-only", "full"):
            cache = {"cache_creation_input_token_cost": base["cache_write"] / 1e6}
            for side, field in [
                ("input", "input_cost_per_token"),
                ("output", "output_cost_per_token"),
                ("cache_read", "cache_read_input_token_cost"),
            ]:
                cache[field] = base[side] / 1e6
                if fixture == "full":
                    cache[field + "_above_272k_tokens"] = tier[side] / 1e6
            for case, request in [
                ("at", [(272000, 1000)]),
                ("above", [(272001, 1000)]),
                ("one", [(300000, 1000)]),
                ("split", [(150000, 500), (150000, 500)]),
            ]:
                total_i = sum(i for i, _ in request)
                total_o = sum(o for _, o in request)
                fees = []
                for version, cli in versions.items():
                    result = json.loads(run(cli, request, cache, opts, name))
                    (item,) = result["entries"]
                    check(
                        item["provider"] == "kunavo"
                        and item["model"] == name
                        and item["client"] == "opencode",
                        "Unexpected input source",
                    )
                    check(
                        (item["input"], item["output"], item["messageCount"])
                        == (total_i, total_o, len(request)),
                        "Unexpected tokens or messages",
                    )
                    check(item["cost"] == result["totalCost"], "Unexpected overall cost")
                    fees.append(round(item["cost"], 10))
                expected = D(0)
                for i, o in request:
                    r = tier if i > 272000 else base
                    expected += (D(str(r["input"])) * i + D(str(r["output"])) * o) / D(1000000)
                if fixture == "full":
                    check(D(str(fees[1])) == expected, "New version mismatch for " + name)
                out.writerow(
                    [
                        name,
                        case,
                        fixture,
                        len(request),
                        total_i,
                        total_o,
                        format(expected, "f"),
                        *fees,
                    ]
                )


if __name__ == "__main__":
    main()
