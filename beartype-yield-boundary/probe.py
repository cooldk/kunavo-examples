"""Check synthetic stream values explicitly at the consumption boundary."""

import importlib.metadata
import json
from decimal import Decimal
from typing import Annotated, Generator

from beartype import beartype
from beartype.roar import BeartypeCallHintParamViolation
from beartype.vale import Is


Amount = Annotated[Decimal, Is[lambda value: value.is_finite() and value >= 0]]
checks = []


def check(label, condition):
    if not condition:
        raise AssertionError(label)
    checks.append(label)


@beartype
def accept_amount(value: Amount | None) -> Amount | None:
    """One scalar call per item, including explicit acceptance of unknown None."""
    return value


@beartype
def typed_stream(values: tuple, trace: dict) -> Generator[Amount | None, None, None]:
    """Deliberately yields unvalidated fixture values to measure the boundary."""
    try:
        for value in values:
            trace["yielded"] += 1
            yield value
    finally:
        trace["closed"] = True


def main():
    fixtures = [
        ("known_zero", Decimal("0"), True),
        ("known_positive", Decimal("2.5"), True),
        ("unknown", None, True),
        ("nan", Decimal("NaN"), False),
        ("infinite", Decimal("Infinity"), False),
        ("negative", Decimal("-1"), False),
        ("boolean", True, False),
        ("numeric_string", "2.5", False),
    ]
    trace = {"yielded": 0, "closed": False}
    stream = typed_stream(tuple(value for _, value, _ in fixtures), trace)
    check("factory call did not execute the generator body", trace["yielded"] == 0)
    raw = list(stream)
    check("return annotation alone allowed all fixture values through", len(raw) == 8)
    check("unvalidated stream contained a nonfinite Decimal", raw[3].is_nan())
    check("exhausted unvalidated generator closed", trace["closed"])

    rows = []
    known = []
    unknown = 0
    rejected = 0
    for name, value, expected in fixtures:
        error = None
        try:
            accepted = accept_amount(value)
            status = "unknown" if accepted is None else "known"
            if accepted is None:
                unknown += 1
            else:
                known.append(accepted)
        except BeartypeCallHintParamViolation as violation:
            status = "rejected"
            rejected += 1
            # Error text can contain input values, so only record its class.
            error = type(violation).__name__
        check(name + ": native scalar validation agrees with fixture contract", (error is None) == expected)
        rows.append({"case": name, "classification": status, "error_type": error})

    check("zero is a known amount", rows[0]["classification"] == "known" and known[0] == Decimal(0))
    check("None remains unknown rather than zero", rows[2]["classification"] == "unknown" and unknown == 1)
    check("all five malformed values rejected", rejected == 5)
    check("known subtotal only includes accepted amounts", sum(known) == Decimal("2.5"))

    fail_trace = {"yielded": 0, "closed": False}
    failed = False
    seen = []
    source = typed_stream((Decimal("0"), None, Decimal("NaN"), Decimal("9")), fail_trace)
    try:
        for value in source:
            try:
                seen.append(accept_amount(value))
            except BeartypeCallHintParamViolation:
                failed = True
                break
    finally:
        source.close()
    check("fail-fast consumer saw the two valid preceding values", seen == [Decimal("0"), None])
    check("first malformed item stopped consumption", failed and fail_trace["yielded"] == 3)
    check("consumer explicitly closed after validation failure", fail_trace["closed"])

    print(json.dumps({
        "beartype": importlib.metadata.version("beartype"),
        "scope": "Synthetic Decimal stream; no prices, API payloads, customer data or network.",
        "factory_only": {"values_yielded": trace["yielded"], "generator_closed": trace["closed"],
                         "yielded_value_validation_observed": False},
        "per_item": rows,
        "coverage": {"known_count": len(known), "unknown_count": unknown,
                     "rejected_count": rejected, "known_subtotal": str(sum(known)),
                     "complete_total": None},
        "fail_fast": {"yielded": fail_trace["yielded"], "closed": fail_trace["closed"],
                      "validation_failed": failed},
        "checks_passed": len(checks), "checks": checks,
    }, indent=2))


if __name__ == "__main__":
    main()
