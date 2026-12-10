# Cron candidates: display labels, datetime keys and UTC instants

A small offline regression fixture for code that previews scheduled exports or records their intended fire times. It compares five ways to identify the **same native `CronTrigger` candidates**, before and after an application-side JSON roundtrip.

The Lord Howe duplicate-instant behavior is already fully reproduced in [APScheduler #1200](https://github.com/agronholm/apscheduler/issues/1200); [#1199](https://github.com/agronholm/apscheduler/issues/1199) discusses related gap/fold behavior. This example adds key-selection and serialization controls. It does not claim a new trigger bug or offer a scheduler fix.

## Run

Tested with Python 3.12.13 on macOS arm64, APScheduler **3.11.3** and tzdata **2026.6**. All three installed dependencies are pinned.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -I probe.py
```

The recorded run passed **32 checks**, with empty stderr and no audited network operations. `example-output.json` contains every candidate, its offset and `fold`, its normalized UTC value, and the pair controls. Fixed expected strings and key counts are specified separately from the native calculation.

The probe loads the exact TZif resources from the pinned `tzdata` wheel using `ZoneInfo.from_file`; these three schedules do not depend on the operating system's timezone database. `SOURCE_PROVENANCE.json` records the official wheel hashes, installed-source comparisons and TZif hashes. Installing dependencies requires network access; running the probe requires no account, service, key, model call or wall-clock waiting.

## Recorded observations

Each row starts from a fixed timestamp and chains exactly four calls to native `CronTrigger.get_next_fire_time(previous, now)`.

| Four candidates in each row | Wall-time label keys | Native datetime keys | ISO strings with offsets | Datetime keys parsed from those ISO strings | Normalized UTC keys |
| --- | ---: | ---: | ---: | ---: | ---: |
| UTC baseline | 4 | 4 | 4 | 4 | 4 |
| New York fall-back, 2026-11-01 | 2 | 2 | 4 | 4 | 4 |
| Lord Howe forward gap, 2021-10-03 | 4 | 4 | 4 | 3 | 3 |

These counts are cardinalities of local Python sets, not job-run or customer counts.

- **Fold control:** New York `01:00-04:00` and `01:00-05:00` are different UTC instants. Native candidates share the same `ZoneInfo` object; comparing those local datetimes treats them as equal. Their ISO strings keep the offsets, and parsing those strings produces fixed-offset datetimes that compare unequal. This follows Python's documented datetime comparison behavior, not an APScheduler storage defect.
- **Gap control:** The known Lord Howe case emits `02:00+10:30` and `02:30+11:00`, both `15:30Z`. Local labels, ISO strings and the native local datetime objects are distinct, while the UTC keys and the parsed fixed-offset datetime keys coincide.
- **Serialization control:** The JSON roundtrip preserves the UTC instant of every individual candidate, and the normalized UTC key set remains stable. It does **not** preserve the rule-bearing `ZoneInfo` object. The zone name is retained separately in the synthetic JSON, but the probe does not reconstruct a schedule from it.

The same normalized UTC representation therefore provides a useful instant-identity control for these fixtures. That does not decide an application's reporting-day or billing-window policy: local dates and their timezone rules can still be meaningful data.

## Boundaries

This executes native **trigger calculations only**. It starts no scheduler, executes no job, uses no job store and observes no task delivery. The JSON and sets are application-side controls, not APScheduler's serializer or a production deduplication implementation. A duplicate candidate instant is not evidence that a real job executed twice.

The fixture does not repair the trigger, establish exactly-once behavior, cover every timezone or test APScheduler 4. It makes no claims about crash durability, concurrent exporters, real usage, billing or Kunavo compatibility. For real multi-schedule data, a timestamp alone is also not a complete task identity.

References: [Python datetime comparison rules](https://docs.python.org/3.12/library/datetime.html#datetime.datetime.fold), [APScheduler's DST guidance](https://apscheduler.readthedocs.io/en/3.x/modules/triggers/cron.html#daylight-saving-time-behavior). APScheduler is MIT-licensed; this fixture is independently authored.

A Python audit hook installed before importing APScheduler rejects audited `socket.connect`, `socket.getaddrinfo` and `socket.bind` operations; none occurred. This is not an OS network sandbox or a comprehensive security boundary.

Disclosure: maintained by a Kunavo operator and developed with AI assistance. Schedules and application-side records are synthetic, and all execution is local.
