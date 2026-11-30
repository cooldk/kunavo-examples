# API キーの移管後も、顧客別の利用額を正しく集計する

顧客 A の仕事で 3 ドルを使った API キーを顧客 B に移し、続けて 2 ドル使います。月末の合計は 5 ドルです。この合計だけを確認すると、B に 5 ドルすべてを割り当てた誤りを見落とします。

この例では SQLite のインメモリ DB と Python の標準ライブラリを使います。サンプルのキー、顧客、料金は架空です。製品アカウントや API 呼び出しは不要です。

## 手元で再現する

このディレクトリで実行します。

```sh
python3 demo.py
python3 -m unittest -v
```

| 集計の基準 | 顧客 A | 顧客 B | 合計 |
| --- | ---: | ---: | ---: |
| 集計時点のキーの所属 | $0 | $5 | $5 |
| 費用を記帳した時点の所属 | $3 | $2 | $5 |

間違いが生じるのは、過去の利用額を現在の `api_keys.group_id` に JOIN する時です。キーを移すと、過去分の集計先まで変わります。デモの `book()` は費用の行を追加する時に、その時点のグループ ID を一緒に記録します。その後の顧客別集計は `booked_costs.group_id` を使います。

## 総額が一致する誤りを、顧客ごとの差で検出する

次はデモを変更せずに動かせる照合です。記帳時の所属に正の金額、現在の所属に負の金額を計上して、同じグループで打ち消します。どのキーも移管されていなければ結果は空です。

```python
from demo import dollars, scenario

sql = """
WITH amounts AS (
    SELECT group_id, cost_units AS delta FROM booked_costs
    UNION ALL
    SELECT k.group_id, -c.cost_units AS delta
    FROM booked_costs AS c
    JOIN api_keys AS k ON k.id = c.key_id
)
SELECT group_id, SUM(delta) AS difference
FROM amounts
GROUP BY group_id
HAVING SUM(delta) <> 0
ORDER BY group_id
"""
with scenario() as db:
    for group_id, difference in db.execute(sql):
        print(group_id, dollars(difference))
```

```text
client-a 3.00000000
client-b -3.00000000
```

正の差は現在の所属で集計すると少なく見える額、負の差は多く見える額です。差の総和はゼロでも、どの顧客の帳簿を確認すべきかは分かります。例では 1 ドルを 1 億単位の整数で保持し、表示時にだけ小数に変換しています。

## このテストで確認できる範囲

同梱の 6 テストでは、キーの移管・失効・所属の解除、同名グループの再作成、イベント ID の二重記帳、1 セント未満の金額を確認します。非同期ジョブでは、受付と精算の間にキーを移せる場合があります。この例が所属を保存するのは `book()` 呼び出し時です。実装に組み込む前に、どの時点の顧客に請求するかを決めてください。

コードとテストは [demo.py](demo.py) と [test_demo.py](test_demo.py) にあります。Kunavo のサンプルをもとに AI の支援で作成し、掲載した出力をローカルで再現しました。
