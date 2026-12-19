"""Calculate OpenCode v2.6.4's automatic compaction trigger for a known window."""
import argparse
from decimal import Decimal, ROUND_HALF_UP
import re


def effective_window(context, input_limit=None):
    if context <= 0 or (input_limit is not None and input_limit < 0):
        raise ValueError("Supply a positive context and a nonnegative input limit.")
    return min(context, input_limit) if input_limit else context


def ceiling(window, buffer=None):
    if window <= 0:
        raise ValueError("Unknown windows are outside this example.")
    if isinstance(buffer, str):
        if not re.fullmatch(r"[1-9][0-9]?(?:\.[0-9]+)?%", buffer):
            raise ValueError("Use a percent such as 75% or a nonnegative token count.")
        raw = Decimal(window) * Decimal(buffer[:-1]) / 100
        buffer = int(raw.to_integral_value(rounding=ROUND_HALF_UP))
    if buffer is not None:
        if type(buffer) is not int or buffer < 0:
            raise ValueError("The token buffer must be a nonnegative integer.")
        if buffer < window:
            return window - buffer
    # The default also applies when a token buffer would consume the whole window.
    return window - max(window * 15 // 100, 16_000 if window >= 32_000 else 0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--context", type=int, required=True)
    parser.add_argument("--input-limit", type=int)
    parser.add_argument("--buffer", help="Reserved tokens or a percentage, e.g. 75%%")
    args = parser.parse_args()
    value = args.buffer
    if value and value.isdecimal():
        value = int(value)
    try:
        window = effective_window(args.context, args.input_limit)
        print("Input window:", window)
        print("Automatic trigger (estimated tokens):", ceiling(window, value))
    except ValueError as exc:
        parser.error(str(exc))
