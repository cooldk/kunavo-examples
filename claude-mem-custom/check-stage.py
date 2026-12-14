"""Offline, read-only preflight for this one new-profile example on macOS/Linux.

Usage: python3 -I -S check-stage.py staged|ready /absolute/new/profile
Supply paths only. Do not pass a key on the command line.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys


# SHA-256 of the sorted, compact JSON sample, ignoring indentation and line breaks.
SAMPLE_DIGEST = "1e1d6b6be1db13dd5df8cb5553cad52f7406f0be7fbb641bebba6ad3a5084a40"
FALLBACK_CREDENTIALS = {
    "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"
}


def stop(reason):
    raise SystemExit("STOP — " + reason)


def unique_object(items):
    result = {}
    for key, value in items:
        if key in result:
            stop("Duplicate JSON setting.")
        result[key] = value
    return result


def parse(raw):
    return json.loads(raw, object_pairs_hook=unique_object)


def private_file(folder_fd, name):
    flags = os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW
    with os.fdopen(os.open(name, flags, dir_fd=folder_fd), "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            stop("Expected a regular private file without multiple hard links.")
        if info.st_uid != os.geteuid() or info.st_mode & 0o077:
            stop("The files must belong to you without group or public access.")
        if info.st_size > 65536:
            stop("Unexpected file size for a fresh profile.")
        return stream.read(65537).decode("utf-8")


def check(mode, path):
    if os.name != "posix" or not os.path.isabs(path):
        stop("Use an absolute directory path on macOS or Linux.")
    if any(name.startswith(("CLAUDE_MEM_", "OPENAI_COMPAT_")) or
           name in FALLBACK_CREDENTIALS for name in os.environ):
        stop("Resolve Claude-Mem or compatible overrides and Claude credentials in this shell.")
    sample = parse(Path(__file__).with_name("settings.stage.json").read_text("utf-8"))
    canonical = json.dumps(sample, sort_keys=True, separators=(",", ":")).encode()
    if hashlib.sha256(canonical).hexdigest() != SAMPLE_DIGEST:
        stop("Restore the unchanged settings.stage.json next to this script.")
    if mode == "ready":
        sample["CLAUDE_MEM_OBSERVER_ENABLED"] = "true"

    folder = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        info = os.fstat(folder)
        if info.st_uid != os.geteuid() or info.st_mode & 0o077:
            stop("Use a private directory owned by your account.")
        actual = parse(private_file(folder, "settings.json"))
        if not isinstance(actual, dict) or "env" in actual:
            stop("Expected a flat settings.json file.")
        if actual.get("CLAUDE_MEM_DATA_DIR", "") not in ("", path):
            stop("Another Claude-Mem data directory may be active.")
        for key, value in sample.items():
            if key not in actual or type(actual[key]) is not type(value) or actual[key] != value:
                stop("Unexpected value or type for " + key + ".")
        # The worker can seed many unrelated preferences. Only check additional
        # fields that may change the intended credential, route or privacy settings.
        for key, value in actual.items():
            if key in sample:
                continue
            if key.startswith("CLAUDE_MEM_OPENAI_COMPAT_"):
                expected = "1" if key.endswith("_OBSERVATION_BATCH_SIZE") else ""
                if value != expected:
                    stop("Unexpected OpenAI-compatible override or credential.")
            if key in ("CLAUDE_MEM_ENV_FILE", "CLAUDE_MEM_PRO_MEMORY_KEY",
                       "CLAUDE_MEM_PRO_MEMORY_BASE_URL", "CLAUDE_MEM_CLOUD_SYNC_TOKEN",
                       "CLAUDE_MEM_CLOUD_SYNC_HUB_URL", "CLAUDE_MEM_REDACT_DISABLED_BUILTINS",
                       "CLAUDE_MEM_WORK_VIEW_DECISIONS_PROVIDER", "CLAUDE_MEM_QUOTA_FALLBACK_MODEL",
                       "CLAUDE_MEM_CLAUDE_CONFIG_DIR", "CLAUDE_MEM_OBSERVER_CLAUDE_CONFIG_DIR") and value:
                stop("Resolve additional routing, credential or privacy settings.")
        contents = private_file(folder, ".env")
        if not re.fullmatch(r"OPENAI_COMPAT_API_KEY=sk-kn-(?!mgmt-)[A-Za-z0-9_-]{40}(?:\r?\n)?", contents):
            stop("Expected one plain OPENAI_COMPAT_API_KEY assignment with a standard Kunavo API key.")
    finally:
        os.close(folder)
    print("PASS — " + mode + " sample fields, key format and this shell only.")
    print("No network. Worker environment, account access, spend limits and live model availability remain unverified.")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("staged", "ready"):
        stop("Usage: python3 -I -S check-stage.py staged|ready /absolute/new/profile")
    try:
        check(sys.argv[1], sys.argv[2])
    except (OSError, ValueError, RecursionError, TypeError, OverflowError):
        stop("Unable to read the profile safely. Check JSON, file names and access permissions.")
