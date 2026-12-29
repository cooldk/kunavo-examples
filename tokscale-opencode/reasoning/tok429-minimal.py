"""Recalculate synthetic OpenCode steps with Python 3.11+. Optional macOS arm64 CLI replay."""
import argparse
import json
import runpy
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(name):
    return json.loads((HERE / name).read_text(encoding="utf8"))


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def estimate(rows, rate, full=True):
    amount = Decimal(0)
    for fresh, visible, reasoning, hit, write in rows:
        high = rate["long_context"]
        above = fresh + hit + write > high["above_input_tokens"]
        prices = high if full and above else rate
        quantities = {
            "input": fresh,
            "cache_read": hit,
            "cache_write": write,
            "output": visible + reasoning,
        }
        amount += sum(Decimal(str(prices[k])) * n for k, n in quantities.items())
    return amount / Decimal(1_000_000)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--cli", help="Path to Tokscale 4.29.0 from @tokscale/cli-darwin-arm64")
    opts = args.parse_args()
    step = read("tok429-minimal.json")
    require(step["providerID"] == "kunavo" and step["cost"] == 0, "Use the zero-cost fixture")
    model = step["modelID"]
    t = step["tokens"]
    rate = read("tok429-rates.json")[model]
    normal = (t["input"], t["output"], t["reasoning"], t["cache"]["read"], t["cache"]["write"])
    cases = [
        ("at", [(172000, 1400, 600, 100000, 0)], True, "0.1496"),
        ("above", [normal], True, "0.2952016"),
        ("visible", [(172001, 2000, 0, 100000, 0)], True, "0.2952016"),
        ("reasoning", [(172001, 0, 2000, 100000, 0)], True, "0.2952016"),
        ("split", [(86001, 700, 300, 50000, 0), (86000, 700, 300, 50000, 0)], True, "0.1496008"),
        ("no-tier", [normal], False, "0.1496008"),
    ]
    if opts.cli:
        runner = runpy.run_path(str(HERE / "tok-check.py"))
        cli = runner["prepare"](opts.cli, "4.29.0")
    print("case,fresh,read,totalOutput,totalReasoning,calculated_usd,cli_usd")
    for name, rows, full, expected in cases:
        calculated = estimate(rows, rate, full)
        require(calculated == Decimal(expected), "Unexpected fixture cost in " + name)
        reported = ""
        fresh, visible, reasoning, hit, write = (sum(column) for column in zip(*rows))
        if opts.cli:
            rates = runner["cache"](rate, full)
            argv = ["models", "--offline", "--json", "--no-spinner"]
            result = json.loads(runner["run"](cli, rows, rates, argv, model))
            (one,) = result["entries"]
            require((one["provider"], one["client"], one["model"]) == ("kunavo", "opencode", model), name)
            for field, count in [("totalMessages", len(rows)), ("totalInput", fresh), ("totalOutput", visible),
                                 ("totalReasoning", reasoning), ("totalCacheRead", hit), ("totalCacheWrite", write)]:
                require(result[field] == count, name + " " + field)
            reported = Decimal(str(round(result["totalCost"], 10)))
            require(reported == calculated, "Unexpected CLI estimate in " + name)
        print(name, fresh, hit, visible, reasoning, calculated, reported, sep=",")


if __name__ == "__main__":
    main()
