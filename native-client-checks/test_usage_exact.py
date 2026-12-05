"""Synthetic subprocess checks for usage_exact.nu; no host environment is copied."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile


HERE = Path(__file__).resolve().parent


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 test_usage_exact.py /absolute/path/to/nu')
    nu = Path(sys.argv[1]).resolve(strict=True)
    environment = {'PATH': '/usr/bin:/bin'}
    version = subprocess.run([str(nu), '--no-config-file', '--version'],
                             env=environment, capture_output=True, text=True, check=True).stdout.strip()
    scenarios = [
        ('decimal_fraction', [('2026-11-07', '0.100000'), ('2026-11-08', '0.200000'),
                              ('2026-11-09', '0'), ('2026-11-10', '0'), ('2026-11-11', '0'),
                              ('2026-11-12', '0'), ('2026-11-13', '0.000001')], 300001, '0.300001'),
        ('short_fraction_and_integer', [('2026-11-07', '1'), ('2026-11-09', '0.01')], 1010000, '1.010000'),
        ('above_binary_float_exact_integer', [('2026-11-07', '9007199254.740993')], 9007199254740993, '9007199254.740993'),
        ('largest_supported', [('2026-11-07', '9223372036854.775807')], 9223372036854775807, '9223372036854.775807'),
        ('negative', [('2026-11-07', '-0.1')], None, None),
        ('over_precision', [('2026-11-07', '0.0000001')], None, None),
        ('scientific_notation', [('2026-11-07', '1e-6')], None, None),
        ('nonfinite', [('2026-11-07', 'NaN')], None, None),
        ('empty_amount', [('2026-11-07', '')], None, None),
        ('duplicate_day', [('2026-11-07', '0.1'), ('2026-11-07', '0.2')], None, None),
        ('invalid_calendar_date', [('2026-02-30', '0.1')], None, None),
        ('single_value_overflow', [('2026-11-07', '9223372036854.775808')], None, None),
        ('total_overflow', [('2026-11-07', '9223372036854.775807'), ('2026-11-08', '0.000001')], None, None),
        ('empty_dataset', [], None, None),
    ]
    results = []
    with tempfile.TemporaryDirectory(prefix='nu-usage-synthetic-') as folder:
        for name, rows, amount, formatted in scenarios:
            path = Path(folder) / (name + '.csv')
            with path.open('w', newline='', encoding='utf-8') as handle:
                writer = csv.writer(handle)
                writer.writerow(['date_utc', 'cost_usd'])
                writer.writerows(rows)
            result = subprocess.run([str(nu), '--no-config-file', str(HERE / 'usage_exact.nu'), str(path)],
                                    env=environment, capture_output=True, text=True, check=False)
            record = {'case': name, 'exit_code': result.returncode}
            if amount is None:
                assert result.returncode != 0, (name, result.stdout)
                record['rejected'] = True
            else:
                assert result.returncode == 0, (name, result.stderr)
                output = json.loads(result.stdout)
                assert output['total_microusd'] == amount, (name, output)
                assert output['total_usd'] == formatted, (name, output)
                assert output['row_count'] == len(rows), (name, output)
                if name == 'decimal_fraction':
                    assert output['zero_rows'] == 4, output
                # The gap in this two-row input stays a gap: Nu does not invent a zero day.
                if name == 'short_fraction_and_integer':
                    assert output['zero_rows'] == 0, output
                record['output'] = output
            results.append(record)
    print(json.dumps({'nu_version': version, 'cases_passed': len(results),
                      'script_sha256': hashlib.sha256((HERE / 'usage_exact.nu').read_bytes()).hexdigest(),
                      'synthetic_only': True, 'host_environment_copied': False, 'results': results}, indent=2))


if __name__ == '__main__':
    main()
