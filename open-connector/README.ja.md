# OpenConnector 1.12.0 で Kunavo のチャットモデルを探す

Kunavo の運営チームが OpenAI Codex を使って作成、検証しました。[English](README.md) · [中文](README.zh.md)

[OpenConnector 1.12.0](https://github.com/oomol-lab/open-connector/releases/tag/v1.12.0) には [Kunavo プロバイダー](https://github.com/oomol-lab/open-connector/tree/v1.12.0/src/providers/kunavo) が含まれます。`sonnet` のような略称を直接送ると 404 になることがあります。まず `kunavo.list_chat_models` を実行し、一覧から正確な ID を選んでください。

| 環境 | 一覧取得 | チャット |
| --- | --- | --- |
| Kunavo を含むセルフホスト版 1.12.0 | `kunavo.list_chat_models` | `kunavo.create_chat_completion` |
| [1.11.0 と従来の Node ホスト拡張](HOST-1.11.md) | `kunavo_local.list_chat_models` | `kunavo_local.ask` |

更新時は `kunavo` 用の接続を新規作成し、権限と応答形式を確認してください。従来の拡張は `ids` を返し、入力は `secretPrompt` です。内蔵版はモデルの情報を返し、チャットには `messages` 配列を使います。クライアント SDK だけを更新してもサーバー側の機能は変わりません。

## アカウント不要のオフラインテスト

Node 24.24.0 と npm を使い、このリポジトリのルートから実行します。

```sh
cd open-connector/native
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

パッケージの取得には通信が必要です。テストでは架空の認証情報を使い、外部通信をローカルで置き換えます。[SDK テスト](native/check.mjs)は接続名、応答の形式、ID の有無を確認します。[ランタイムテスト](native/runtime-check.mjs)は一時的な SQLite 環境を二つ作り、一覧取得だけを許可した際の拒否、模擬応答やエラーを検証します。成功すると PASS が 8 行表示されます。DNS と Fetch を置き換えるため、上記のとおり別プロセスで実行してください。

## 自分のゲートウェイでモデルを調べる

1. Web Console で Kunavo を開き、[利用上限を設定した専用キー](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=oc_native_1215&utm_content=setup_ja#api-keys) を `Bearer` なしで入力します。検証には `GET /v1/balance` が使われ、キーはサーバーに保存されます。接続名を控えてください。
2. Access で、その接続の `kunavo.list_chat_models` だけを許可したランタイムトークンを発行します。**どちらのアクションも `read` に分類されますが、チャットは有料です。** アクション名を明示して権限を絞ります。
3. 環境変数に `OO_CONNECTOR_URL`（末尾に `/v1` を付けない自前の HTTPS ゲートウェイ URL）、`OO_CONNECTOR_TOKEN`（ランタイムトークン）、`KUNAVO_CONNECTION`（接続名）を設定します。管理トークンと Kunavo のキーはサーバー側に保管してください。

`open-connector/native` で `node list.mjs` を実行します。[このスクリプト](native/list.mjs)は [JavaScript SDK](https://github.com/oomol-lab/connector-sdk#self-hosted-runtime) でモデル ID とトークン上限を取得します。SDK の配列は `result.data` にあります。HTTP ではランタイムの Bearer トークンと `x-oo-connector-alias` を付け、`/v1/actions/kunavo.list_chat_models` に `{"input":{}}` を POST します。応答 JSON の配列は `response.data.data` にあります。

別途 [oo CLI](https://github.com/oomol-lab/oo-cli/blob/main/docs/self-hosted-connector.md) を導入済みなら、上の三つの変数をエクスポートしたシェルで次のコマンドを実行できます。設定が欠けている場合はホスト型サービスへの切り替えを避けるため、実行を中止します。

```sh
(
  set -eu
  : "${OO_CONNECTOR_URL:?}" "${OO_CONNECTOR_TOKEN:?}" "${KUNAVO_CONNECTION:?}"
  oo connector schema kunavo.list_chat_models
  oo connector run kunavo --action list_chat_models --connection-name "$KUNAVO_CONNECTION" --data '{}'
)
```

## チャットの入力をローカルで作成する

`discoveryClient(options)()` で得た一覧、正確な ID、空でないメッセージを [prepareChat](native/discovery.mjs) に渡します。生成したリクエストは送信されません。出力上限は 32 とモデルの上限の小さい方です。一覧にない ID は拒否します。内蔵のチャットアクションを直接呼ぶ場合、この事前確認はありません。

実際の非ストリーミングチャットを許可する前に[料金](https://kunavo.com/pricing)と[データ保持方針](https://kunavo.com/legal/privacy)を確認してください。タイムアウトしても料金が発生する場合があります。SDK では `maxRetries` を `0` に設定し、再送前に利用量を確認します。認証情報を暗号化しても SQLite の実行履歴にはテストの短い入力と応答が残りました。データディレクトリを保護し、機密情報を送らないでください。実際の推論は未検証です。
