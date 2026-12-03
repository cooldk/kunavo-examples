"""Report the presence of explicitly named variables in this process only."""

import json
import os
import re
import sys


def main(arguments):
    if arguments in (["-h"], ["--help"]):
        print("Usage: python env_presence.py NAME [NAME ...]")
        print("Reports unset, empty, or present; never prints variable values.")
        return 0
    if not arguments or any(
        re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", name) is None
        for name in arguments
    ):
        print("Expected one or more environment-variable names, not values or assignments.", file=sys.stderr)
        return 2

    results = []
    for name in dict.fromkeys(arguments):
        value = os.environ.get(name)
        state = "unset" if value is None else "empty" if value == "" else "present"
        results.append({"name": name, "state": state})
    print(json.dumps({"scope": "current-process", "variables": results}, indent=2))
    return 0 if all(item["state"] == "present" for item in results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
