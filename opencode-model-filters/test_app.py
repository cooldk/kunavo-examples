"""Exercise each interactive state and compare it with the captured CLI output."""
from collections import Counter
from pathlib import Path
import json
import sys

from streamlit.testing.v1 import AppTest

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root))
from app import CASES, DATA, NAMES

raw = [json.loads(s) for s in (root / 'observed.jsonl').read_text().splitlines()]
assert len(raw) == 8
at = AppTest.from_file(str(root / 'app.py')).run(timeout=25)
for label, key in CASES.items():
    at.selectbox[0].select(label).run(timeout=20)
    assert not at.exception
    body = next(m.value for m in at.markdown if 'aria-hidden' in m.value)
    assert body.count('height:24px') == 52
    assert at.code[0].value and json.loads(at.code[0].value)
    for idx, expected in enumerate(DATA[key]):
        record, = [r for r in raw if r['v'] == idx + 1 and r['case'] == key]
        names = Counter(x.split('/')[0] for x in record['visible'])
        assert expected == tuple(names[n] for n in NAMES)
        assert f"{sum(expected)} entries" in body
    print(key, 'OK', DATA[key])
