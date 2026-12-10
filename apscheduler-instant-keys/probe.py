"""Compare identities of native CronTrigger candidates, not executed jobs."""

from datetime import datetime, timezone
from importlib.metadata import version
from importlib.resources import files
import json
import sys
from zoneinfo import ZoneInfo


NETWORK_EVENTS = []


def reject_network(event, args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.bind"}:
        NETWORK_EVENTS.append(event)
        raise RuntimeError("No audited network operations are permitted in this fixture")


sys.addaudithook(reject_network)

from apscheduler.triggers.cron import CronTrigger  # noqa: E402


CHECKS = []


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    CHECKS.append(label)


def pinned_zone(name):
    # Read the pinned wheel's TZif file, not the OS zone database or TZPATH.
    with files("tzdata.zoneinfo").joinpath(name).open("rb") as source:
        return ZoneInfo.from_file(source, key=name)


def utc_key(value):
    return value.astimezone(timezone.utc).isoformat()


CASES = [
    {
        "name": "utc_baseline", "zone": "UTC", "cron": "*/30 * * * *",
        "start": "2026-12-11T00:00:00+00:00",
        "local": ["2026-12-11T00:00:00+00:00", "2026-12-11T00:30:00+00:00",
                  "2026-12-11T01:00:00+00:00", "2026-12-11T01:30:00+00:00"],
        "utc": ["2026-12-11T00:00:00+00:00", "2026-12-11T00:30:00+00:00",
                "2026-12-11T01:00:00+00:00", "2026-12-11T01:30:00+00:00"],
        "folds": [0, 0, 0, 0],
        "unique": {"wall_label": 4, "native_datetime": 4, "offset_iso": 4,
                   "parsed_offset_datetime": 4, "utc": 4},
    },
    {
        "name": "new_york_fold", "zone": "America/New_York", "cron": "*/30 1 * * *",
        "start": "2026-11-01T04:59:00+00:00",
        "local": ["2026-11-01T01:00:00-04:00", "2026-11-01T01:30:00-04:00",
                  "2026-11-01T01:00:00-05:00", "2026-11-01T01:30:00-05:00"],
        "utc": ["2026-11-01T05:00:00+00:00", "2026-11-01T05:30:00+00:00",
                "2026-11-01T06:00:00+00:00", "2026-11-01T06:30:00+00:00"],
        "folds": [0, 0, 1, 1],
        "unique": {"wall_label": 2, "native_datetime": 2, "offset_iso": 4,
                   "parsed_offset_datetime": 4, "utc": 4},
    },
    {
        "name": "lord_howe_gap", "zone": "Australia/Lord_Howe", "cron": "*/5 2 * * *",
        "start": "2021-10-02T15:20:00+00:00",
        "local": ["2021-10-03T02:00:00+10:30", "2021-10-03T02:30:00+11:00",
                  "2021-10-03T02:35:00+11:00", "2021-10-03T02:40:00+11:00"],
        "utc": ["2021-10-02T15:30:00+00:00", "2021-10-02T15:30:00+00:00",
                "2021-10-02T15:35:00+00:00", "2021-10-02T15:40:00+00:00"],
        "folds": [0, 0, 0, 0],
        "unique": {"wall_label": 4, "native_datetime": 4, "offset_iso": 4,
                   "parsed_offset_datetime": 3, "utc": 3},
    },
]


def run_case(case):
    zone = pinned_zone(case["zone"])
    trigger = CronTrigger.from_crontab(case["cron"], timezone=zone)
    previous = None
    now = datetime.fromisoformat(case["start"])
    candidates = []
    for _ in range(4):
        candidate = trigger.get_next_fire_time(previous, now)
        if candidate is None:
            raise AssertionError("fixture expects four finite fire-time candidates")
        candidates.append(candidate)
        previous = now = candidate

    check(all(x.tzinfo is zone for x in candidates), case["name"] + ": same explicitly loaded zone object")
    local = [x.isoformat() for x in candidates]
    utc = [utc_key(x) for x in candidates]
    folds = [x.fold for x in candidates]
    check(local == case["local"], case["name"] + ": exact native local candidates")
    check(utc == case["utc"], case["name"] + ": independently specified UTC instant oracle")
    check(folds == case["folds"], case["name"] + ": exact native fold markers")

    # An application-side JSON roundtrip, not APScheduler's job-store serializer.
    transport = json.loads(json.dumps({"zone": case["zone"], "candidates": local}))
    parsed = [datetime.fromisoformat(x) for x in transport["candidates"]]
    check(transport["zone"] == case["zone"], case["name"] + ": zone identifier retained separately")
    check(all(not isinstance(x.tzinfo, ZoneInfo) for x in parsed),
          case["name"] + ": ISO parser returns fixed offsets, not a rule-bearing ZoneInfo")
    check([utc_key(x) for x in parsed] == case["utc"],
          case["name"] + ": offset-preserving JSON roundtrip retains each instant")

    counts = {
        "wall_label": len({x.strftime("%Y-%m-%dT%H:%M:%S") for x in candidates}),
        "native_datetime": len(set(candidates)),
        "offset_iso": len(set(local)),
        "parsed_offset_datetime": len(set(parsed)),
        "utc": len(set(utc)),
    }
    check(counts == case["unique"], case["name"] + ": independent cardinality oracle across five key choices")
    check(set(utc) == {utc_key(x) for x in parsed},
          case["name"] + ": normalized UTC key set stable before and after serialization")

    pair = None
    if case["name"] == "new_york_fold":
        a, b = candidates[0], candidates[2]
        pair = {"indices": [0, 2], "native_datetime_equal": a == b,
                "utc_instant_equal": utc_key(a) == utc_key(b),
                "parsed_offset_datetime_equal": parsed[0] == parsed[2]}
        check(pair == {"indices": [0, 2], "native_datetime_equal": True,
                       "utc_instant_equal": False, "parsed_offset_datetime_equal": False},
              "fold pair: local datetime equality hides distinct instants")
    elif case["name"] == "lord_howe_gap":
        a, b = candidates[0], candidates[1]
        pair = {"indices": [0, 1], "native_datetime_equal": a == b,
                "utc_instant_equal": utc_key(a) == utc_key(b),
                "parsed_offset_datetime_equal": parsed[0] == parsed[1]}
        check(pair == {"indices": [0, 1], "native_datetime_equal": False,
                       "utc_instant_equal": True, "parsed_offset_datetime_equal": True},
              "gap pair: two local candidates normalize to the already reported same instant")

    return {"name": case["name"], "zone": case["zone"], "cron": case["cron"],
            "first_now": case["start"], "candidate_count": len(candidates),
            "candidates": [{"local": x, "fold": f, "utc": u} for x, f, u in zip(local, folds, utc)],
            "unique_key_counts": counts, "pair_control": pair}


def main():
    check(version("APScheduler") == "3.11.3", "pinned APScheduler version")
    check(version("tzdata") == "2026.6", "pinned explicit timezone data")
    cases = [run_case(case) for case in CASES]
    check(NETWORK_EVENTS == [], "no audited network operation attempted")
    print(json.dumps({"apscheduler_version": "3.11.3", "tzdata_version": "2026.6",
                      "timezone_source": "explicit tzdata wheel TZif files via ZoneInfo.from_file; no OS database",
                      "native_scope": "CronTrigger.get_next_fire_time candidates only; no jobs executed",
                      "application_control": "synthetic key sets and JSON ISO roundtrip, not a job-store serializer",
                      "network_boundary": "Python audit hook rejects connect/getaddrinfo/bind; not an OS sandbox",
                      "network_events": NETWORK_EVENTS, "cases": cases,
                      "checks_passed": len(CHECKS)}, indent=2))


if __name__ == "__main__":
    main()
