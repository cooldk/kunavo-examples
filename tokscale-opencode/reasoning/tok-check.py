"""Compare the published 4.29.0 Apple silicon CLI with synthetic OpenCode records.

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

DIGEST = {"4.29.0":"606edaf8a158329ba3e362f0e330a5e9b5afd120655e05b2b35ff84c90af5815"}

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
        for i, (pin, pout, reasoning, read, write) in enumerate(rows):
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
                    "reasoning": reasoning,
                    "cache": {"read": read, "write": write},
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


def cache(card,full):
    out = {}
    for k, name in [('input', 'input_cost_per_token'),('output','output_cost_per_token'),('cache_read','cache_read_input_token_cost'),('cache_write','cache_creation_input_token_cost')]:
        out[name] = card[k]/1e6
        if full:
            out[name + '_above_272k_tokens'] = card['long_context'][k]/1e6
    return out

def main():
    import datetime as dt
    cli=prepare(sys.argv[1],'4.29.0')
    rates=json.load(open(sys.argv[2]))
    assert len(rates)==9
    cases={
        # fresh, visible output, reasoning, cache read, standard cache write
        'base-visible':[(172000,2000,0,100000,0)],
        'base-mixed':[(172000,1400,600,100000,0)],
        'base-hidden':[(172000,0,2000,100000,0)],
        'above-visible':[(172001,2000,0,100000,0)],
        'above-mixed':[(172001,1400,600,100000,0)],
        'above-hidden':[(172001,0,2000,100000,0)],
        'base-write':[(172000,1400,600,90000,10000)],
        'above-write':[(172001,1400,600,90000,10000)],
        'two-turns':[(86001,700,300,50000,0),(86000,700,300,50000,0)],
    }
    out=csv.writer(sys.stdout,lineterminator='\n')
    out.writerow(['model','scenario','full_tariff','steps','fresh','read','write','visible','reasoning','expected_usd','observed_usd','matches'])
    for model,price in sorted(rates.items()):
        limit=price['long_context']['above_input_tokens']
        assert limit==272000
        for spec,rows in cases.items():
            for full in (True,False):
                result=json.loads(run(cli,rows,cache(price,full),['models','--offline','--json','--no-spinner'],model))
                (item,)=result['entries']
                assert item['client']=='opencode'and item['provider']=='kunavo'and item['model']==model
                assert result['totalMessages']==item['messageCount']==len(rows)
                p,o,x,r,w=[sum(row[k]for row in rows)for k in range(5)]
                for name,v in [('input',p),('output',o),('cacheRead',r),('cacheWrite',w),('reasoning',x)]:
                    assert item[name]==result['total'+name[0].upper()+name[1:]]==v
                assert item['cost']==result['totalCost']
                actual=D(str(round(item['cost'],10)))
                expected=D(0)
                for i,j,k,l,m in rows:
                    card=price['long_context'] if (i+l+m)>limit else price
                    expected+=sum(D(str(card[a]))*b for a,b in [('input',i),('output',j+k),('cache_read',l),('cache_write',m)])/D(1000000)
                out.writerow([model,spec,int(full),len(rows),p,r,w,o,x,format(expected,'f'),format(actual,'f'),int(expected==actual)])
                sys.stdout.flush()
if __name__=='__main__':main()
