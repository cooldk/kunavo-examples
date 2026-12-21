"""Read three saved public JSON responses offline. Check the exact 272k intersection."""

import hashlib
import json
import sys
from pathlib import Path

KEYS = ("input", "output", "cache_read", "cache_write")


def rates(row):
    return {k: row[k] for k in KEYS}


def check(test):
    if not test:
        raise ValueError("Price catalog mismatch. Inspect the source data before comparing.")


def verify(feed, models, record):
    check(feed["currency"] == "USD" and record["id"] == "kunavo")
    base = {}
    for row in feed["models"]:
        item = row["pricing"]
        long = item.get("long_context") or {}
        if long.get("above_input_tokens") != 272000:
            continue
        model = row["id"]
        check(model not in base and item["unit"] == "per_1m_tokens")
        base[model] = {"base": rates(item), "long": rates(long), "above": 272000}
    v1 = {}
    for model, row in models["kunavo"]["models"].items():
        c = row["cost"]
        for override in c.get("tiers", []):
            if override["tier"] == {"type": "context", "size": 272000}:
                check(model not in v1)
                v1[model] = {"base": rates(c), "long": rates(override), "above": 272000}
    v2 = {}

    def cost(i, o):
        return dict(
            input=i["price"],
            output=o["price"],
            cache_read=i["cache"]["read"],
            cache_write=i["cache"]["write"],
        )

    def tiers(prices):
        return [
            t for t in prices.get("overrides", []) if t.get("when") == {"context": {"gt": 272000}}
        ]

    for model, row in record["models"].items():
        text = row["cost"]["text"]
        i, o = text["input"], text["output"]
        hi, ho = tiers(i), tiers(o)
        if hi or ho:
            check(len(hi) == len(ho) == 1)
            v2[model] = {"base": cost(i, o), "long": cost(hi[0], ho[0]), "above": 272000}
    check(base == v1 == v2)
    return base


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(
            "Pass pricing.json, models.dev/api.json and the v2 Kunavo provider record."
        )
    contents = [Path(k).read_bytes() for k in sys.argv[1:]]
    for raw in contents:
        print(hashlib.sha256(raw).hexdigest(), file=sys.stderr)
    data = verify(*(json.loads(x) for x in contents))
    check(data == json.loads(Path(__file__).with_name("rates.json").read_text()))
    print("All public sources match the saved base and long rates for", len(data), "models.")
