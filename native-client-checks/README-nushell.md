# Exact totals from a daily CSV in Nushell

`usage_exact.nu` reads a two-column `date_utc,cost_usd` CSV with `from csv --no-infer`, converts accepted decimal strings into integer microdollars, and sums them without converting money to a binary float. Tested with Nushell **0.117.0** on macOS arm64.

This is an offline recipe, maintained by Kunavo's operator and prepared with AI assistance. It needs no account or API key and makes no API request. It is independent of the paid service.

From the repository root, reproduce the existing synthetic fixture:

```sh
python3 usage-daily/usage_daily.py usage-daily/usage-fixture.json > /tmp/usage-fixture.csv
nu --no-config-file native-client-checks/usage_exact.nu /tmp/usage-fixture.csv
```

The Python command is deliberately given a fixture filename; do not omit that argument. Its offline branch produces the CSV. The Nu command returns:

```json
{
  "scope": "input-rows-only",
  "row_count": 7,
  "zero_rows": 4,
  "total_microusd": 300001,
  "total_usd": "0.300001"
}
```

Those are synthetic amounts. The upstream Python export validates its declared daily reporting window and UTC buckets, then emits four zero rows. The Nu recipe only reads the resulting rows. It does not fetch usage, reconstruct UTC buckets, insert missing days, infer that missing means zero, or validate an invoice against a payment ledger.

Amounts must be unsigned ordinary decimal text: an integer or one to six digits after the decimal point, with no leading zero except `0`. Negative numbers, scientific notation, whitespace, empty values, and extra precision are rejected. This recipe deliberately cannot represent refunds or currencies requiring more than six decimal places. Single values and the total must fit signed 64-bit microdollars; range failures are rejected instead of silently rounded. It also rejects duplicate or invalid calendar dates and empty input.

The total stays an integer until formatting: integer division gives whole dollars, and the remainder is padded to six digits. No `into float` is used. The output reports only rows present in the input, so a two-day CSV with a gap stays two rows.

To run the 14 synthetic positive and rejection checks using a Nu binary you already trust:

```sh
python3 native-client-checks/test_usage_exact.py /absolute/path/to/nu
```

The checks launch the actual Nu script with a newly constructed environment and `--no-config-file`. They include the seven-day fixture, short decimals, an exact integer above `2^53`, the maximum supported total, malformed amounts, duplicate/invalid dates, and overflow. They do not copy host credentials or read a real bill. Clearing the environment is not an operating-system network sandbox; the reviewed scripts use only local fixture files and built-in commands.
