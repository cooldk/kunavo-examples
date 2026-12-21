"""Verify the frozen comparison with Python 3.11+. No CLI or network needed."""
from __future__ import annotations

import csv
import hashlib
import json
from decimal import Decimal
from itertools import product
from pathlib import Path

D = Path(__file__).resolve().parent
VERSIONS = ("v4261_usd", "v4270_usd")
WORKLOADS = {
    "at": [(272000, 1000)],
    "above": [(272001, 1000)],
    "one": [(300000, 1000)],
    "split": [(150000, 500), (150000, 500)],
}


def price(requests, card):
    total = Decimal(0)
    for inputs, outputs in requests:
        rate = card["long" if inputs > card["above"] else "base"]
        total += (rate["input"] * inputs + rate["output"] * outputs) / 1_000_000
    return total


def main():
    meta = json.loads((D / "sources.json").read_text())
    for name, field in (("rates.json", "rate_fixture_sha256"), ("observed.csv", "result_sha256")):
        if hashlib.sha256((D / name).read_bytes()).hexdigest() != meta[field]:
            raise ValueError("The stored " + name + " digest changed")
    cards = json.loads((D / "rates.json").read_text(), parse_float=Decimal, parse_int=Decimal)
    with (D / "observed.csv").open(encoding="utf-8", newline="") as f:
        records = list(csv.DictReader(f))
    expected = set(product(cards, WORKLOADS, ("full", "base-only")))
    hits = {(k, v): 0 for k, v in product(("full", "base-only"), VERSIONS)}
    for rec in records:
        code = (rec["id"], rec["case"], rec["cache"])
        if code not in expected:
            raise ValueError(f"Unknown or repeated row {code}")
        expected.remove(code)
        requests = WORKLOADS[rec["case"]]
        if len(requests) != int(rec["requests"]) or any(
            sum(t[i] for t in requests) != int(rec[field])
            for i, field in enumerate(("input", "output"))
        ):
            raise ValueError(f"Bad request split {code}")
        total = price(requests, cards[rec["id"]])
        if total != Decimal(rec["expected_usd"]):
            raise ValueError(f"Reference mismatch for {code}")
        for version in VERSIONS:
            hits[(rec["cache"], version)] += total == Decimal(rec[version])
    if expected:
        raise ValueError(f"Missing {len(expected)} cases")
    for name, version in hits:
        print(name, version, hits[name, version], "of", len(cards) * len(WORKLOADS))


if __name__ == "__main__":
    main()
