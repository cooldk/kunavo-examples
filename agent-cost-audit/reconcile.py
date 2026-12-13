"""Reconcile three descriptions of one synthetic request. No network access."""
import argparse
import json
from pathlib import Path

VIEWS = ("messages", "kunavo_chat", "kunavo_bucket")


def count(obj, key):
    """Unknown counters are never silently converted to zero."""
    if not isinstance(obj, dict) or type(obj.get(key)) is not int or obj[key] < 0:
        raise ValueError(f"Missing or invalid counter: {key}")
    return obj[key]


def writes(usage):
    """A TTL split describes the same writes as the flat field."""
    if "cache_creation" not in usage:
        return count(usage, "cache_creation_input_tokens")
    split = usage["cache_creation"]
    total = count(split, "ephemeral_5m_input_tokens") + count(split, "ephemeral_1h_input_tokens")
    if "cache_creation_input_tokens" in usage and total != count(usage, "cache_creation_input_tokens"):
        raise ValueError("TTL components disagree with cache_creation_input_tokens")
    return total


def normalize(view, usage):
    """Return a single attempt with disjoint counters for audit.py."""
    if not isinstance(usage, dict):
        raise ValueError("Expected a usage object")
    if view == "messages":
        fresh = count(usage, "input_tokens")
        read = count(usage, "cache_read_input_tokens")
        write = writes(usage)
        output = count(usage, "output_tokens")
    elif view == "kunavo_chat":
        total = count(usage, "prompt_tokens")
        read = count(usage.get("prompt_tokens_details"), "cached_tokens")
        write = writes(usage)
        fresh = total - read - write
        output = count(usage, "completion_tokens")
        if "total_tokens" in usage and count(usage, "total_tokens") != total + output:
            raise ValueError("Chat total disagrees with prompt plus completion")
    elif view == "kunavo_bucket":
        if count(usage, "requests") != 1 or count(usage, "errors") != 0:
            raise ValueError("Choose a bucket with one success and no errors")
        read = count(usage, "cached_input_tokens")
        write = count(usage, "cache_write_tokens")
        fresh = count(usage, "input_tokens") - read - write
        output = count(usage, "output_tokens")
    else:
        raise ValueError("Unknown usage format")
    if fresh < 0:
        raise ValueError("Cache reads and writes exceed total input")
    return dict(uncached_input=fresh, cache_write=write, cache_read=read, output=output)


def reconcile(views):
    if not isinstance(views, dict) or set(views) != set(VIEWS):
        raise ValueError("Supply exactly messages, kunavo_chat and kunavo_bucket")
    attempt = normalize("messages", views["messages"])
    for view in VIEWS[1:]:
        other = normalize(view, views[view])
        differences = [key for key in attempt if other[key] != attempt[key]]
        if differences:
            raise ValueError(f"{view} differs from messages in " + ", ".join(differences))
    return attempt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", nargs="?", type=Path, default=Path(__file__).with_name("usage_views.json"))
    args = parser.parse_args()
    try:
        attempt = reconcile(json.loads(args.fixture.read_text(encoding="utf-8")))
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    print(json.dumps(attempt, sort_keys=True))


if __name__ == "__main__":
    main()
