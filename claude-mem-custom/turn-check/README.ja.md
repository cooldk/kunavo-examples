# Claude-Mem v17.9.0 で会話の保存と追加分析の設定を確認する

この検証は Kunavo の運営チームが OpenAI Codex を使って作成しました。Kunavo のアカウントは不要です。v17.7.0、v17.8.0、v17.9.0 で対象の 4 ファイルのハッシュが一致し、5 つの結果も同じでした。

追加分析だけをオフにしても、ユーザーとアシスタントの発言を端末に保存する設定はオンのままです。通常の観測を続けながら両方を止める例は、表の最終行です。

| 条件 | 通常の観測 | 発言の端末保存 | 会話の追加分析 |
| --- | --- | --- | --- |
| v17.9.0 の初期値 | 有効 | 有効 | 有効 |
| 通常の観測をオフ | 無効 | 無効 | 無効 |
| 追加分析だけをオフ | 有効 | 有効 | 無効 |
| 発言の保存だけをオフ | 有効 | 無効 | 無効 |
| 保存と追加分析を両方オフ | 有効 | 無効 | 無効 |

ここでの「有効」は処理を許可する設定です。実際の追加分析には[ユーザーとアシスタントの両方の発言があることなどの条件](https://github.com/thedotmack/claude-mem/blob/e742e7ea67f766ebf113d8417b385bb94ccaed90/src/services/worker/conversation-observation.ts#L107-L143)があります。この表からリクエスト数や料金はわかりません。

## 手元で再現する

対応環境は Node.js 24 と POSIX シェルです。macOS と Node.js 24.24.0 で動作を確認しました。API キーや npm パッケージは不要です。[check-turns.mjs](./check-turns.mjs) の内容を確認してから、ファイルのあるディレクトリで次のコマンドを実行してください。

### 1. 公式ソースを用意する

通信が必要なのはこの取得作業だけです。GitHub の [v17.9.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.9.0) に対応するコミットから 4 ファイルを新しい一時ディレクトリに取得します。同じコミットのソースをすでに持っている場合は、`root` にそのルートの絶対パスを指定して手順 2 に進めます。

```sh
root=$(mktemp -d "${TMPDIR:-/tmp}/claude-mem.XXXXXXXX") &&
(
  set -eu
  rev=e742e7ea67f766ebf113d8417b385bb94ccaed90
  for file in src/shared/SettingsDefaultsManager.ts src/shared/observer-capture.ts src/services/worker/transcript-capture.ts src/services/worker/conversation-observation.ts
  do
    mkdir -p "$root/$(dirname "$file")"
    curl -q -fsS --proto '=https' --max-time 30 \
      "https://raw.githubusercontent.com/thedotmack/claude-mem/$rev/$file" -o "$root/$file"
  done
)
```

### 2. オフラインで確認する

同じシェルを使います。ここから先はネットワークを切っても実行できます。`node_bin` がバージョン管理ツールのラッパーを指している場合は、Node.js 24 本体の絶対パスを指定してください。

```sh
(
  set -eu
  test -n "$root"
  node_bin=$(command -v node)
  env -i "$node_bin" --permission \
    --allow-fs-read="$root/src/shared/SettingsDefaultsManager.ts" \
    --allow-fs-read="$root/src/shared/observer-capture.ts" \
    --allow-fs-read="$root/src/services/worker/transcript-capture.ts" \
    --allow-fs-read="$root/src/services/worker/conversation-observation.ts" \
    check-turns.mjs "$root"
)
```

冒頭の表と同じ 5 行と `PASS` が出れば成功です。`STOP` の場合はソースの版、取得の成否、読み取り権限を確認してください。検証用のハッシュは変更しないでください。

## テストの範囲

スクリプトは改行を LF にそろえ、4 ファイルの SHA-256 がすべて一致した場合だけ、[初期値](https://github.com/thedotmack/claude-mem/blob/e742e7ea67f766ebf113d8417b385bb94ccaed90/src/shared/SettingsDefaultsManager.ts#L853-L854)と 3 つの判定関数を取り出します。関数にテスト用の設定値を渡し、結果を期待値と照合します。Claude-Mem 本体を起動せず、ユーザーの設定や履歴を読み書きしません。モデルへのリクエストも発生しません。

実行時は環境変数を引き継がず、追加のファイル読み取り権限を 4 ファイルに限定しています。[Node.js の権限設定](https://r2.nodejs.org/docs/latest-v24.x/api/permissions.html)や [node:vm](https://r2.nodejs.org/docs/latest-v24.x/api/vm.html) だけでは信頼できないコードを安全に実行できません。公式ソースと内容を確認したスクリプトだけを使ってください。

実際の設定では `CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED` と `CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED` をそれぞれ文字列 `"false"` にすると、通常の観測を有効にしたまま発言の保存と追加分析を止められます。[起動時の環境変数](https://github.com/thedotmack/claude-mem/blob/e742e7ea67f766ebf113d8417b385bb94ccaed90/src/shared/SettingsDefaultsManager.ts#L1087-L1098)で上書きされる場合があります。以前の記録は残ります。通常の観測や要約では、引き続き外部への送信や課金が発生することがあります。
