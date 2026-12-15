# 在 OpenConnector 1.12.0 中查找 Kunavo 聊天模型

本指南由 Kunavo 运营团队借助 OpenAI Codex 编写和验证。[English](README.md) · [日本語](README.ja.md)

[OpenConnector 1.12.0](https://github.com/oomol-lab/open-connector/releases/tag/v1.12.0) 已内置 [Kunavo 连接器](https://github.com/oomol-lab/open-connector/tree/v1.12.0/src/providers/kunavo)。直接填写 `sonnet` 仍可能遇到 404。先调用 `kunavo.list_chat_models`，再从结果里选择完整 ID。

| 运行环境 | 查询模型 | 发起聊天 |
| --- | --- | --- |
| 包含 Kunavo 的自托管 1.12.0 | `kunavo.list_chat_models` | `kunavo.create_chat_completion` |
| [1.11.0 加载旧版 Node 宿主扩展](HOST-1.11.zh.md) | `kunavo_local.list_chat_models` | `kunavo_local.ask` |

升级时请为 `kunavo` 新建连接、调整授权并检查返回结构。旧版扩展返回 `ids`，用 `secretPrompt` 传入文案。内置版本返回模型记录，聊天时接收 `messages` 数组。只升级客户端 SDK 无法更新服务端。

## 无需账户的离线测试

使用 Node 24.24.0 和 npm，在本仓库根目录运行以下命令。

```sh
cd open-connector/native
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

安装依赖需要联网。测试使用虚构凭据并在本地拦截上游请求。[SDK 测试](native/check.mjs)检查连接名、异常返回和模型缺失。[运行时测试](native/runtime-check.mjs)启动两个临时 SQLite 实例，验证只允许查询时聊天会被拦截，再模拟回复和报错。正常会输出八行 PASS。运行时测试会替换进程内的 DNS 和 Fetch，请按示例在独立进程运行。

## 在自托管网关查询模型

1. 在 Web Console 打开 Kunavo，连接[设置消费限额的专用密钥](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=oc_native_1215&utm_content=setup_zh#api-keys)。只填密钥，不含 `Bearer`。验证会请求 `GET /v1/balance`，服务端会保存密钥。记下连接名。
2. 在 Access 中创建运行时令牌，只授权此连接的 `kunavo.list_chat_models`。**两个操作都标记为 `read`，其中聊天操作会计费。** 请按完整操作名授权。
3. 在运行环境中提供 `OO_CONNECTOR_URL`（自托管网关的 HTTPS 地址，末尾不加 `/v1`）、`OO_CONNECTOR_TOKEN`（运行时令牌）和 `KUNAVO_CONNECTION`（连接名）。Kunavo 密钥与管理令牌留在服务端。

在 `open-connector/native` 运行 `node list.mjs`。[查询脚本](native/list.mjs)使用 [JavaScript SDK](https://github.com/oomol-lab/connector-sdk#self-hosted-runtime) 输出聊天模型 ID 与 token 上限。SDK 会解开一层响应，模型数组在 `result.data`。若使用原始 HTTP，向 `/v1/actions/kunavo.list_chat_models` 发送 POST 请求，携带运行时 Bearer 令牌和 `x-oo-connector-alias`，请求体为 `{"input":{}}`，解析后的数组在 `response.data.data`。

已安装独立的 [oo CLI](https://github.com/oomol-lab/oo-cli/blob/main/docs/self-hosted-connector.zh-CN.md) 时，也可以在已导出这三个变量的终端执行以下命令。变量缺失时会提前退出，避免回退到托管账号。

```sh
(
  set -eu
  : "${OO_CONNECTOR_URL:?}" "${OO_CONNECTOR_TOKEN:?}" "${KUNAVO_CONNECTION:?}"
  oo connector schema kunavo.list_chat_models
  oo connector run kunavo --action list_chat_models --connection-name "$KUNAVO_CONNECTION" --data '{}'
)
```

## 在本地准备聊天请求

把 `discoveryClient(options)()` 返回的模型数组、完整 ID 与非空文本传给 [prepareChat](native/discovery.mjs)，即可生成请求体。它不会发起推理。输出上限取 32 与模型公布上限中的较小值。模型缺失时本地报错。直接调用内置聊天操作会跳过此检查。

如需进一步调用，请先查看[价格](https://kunavo.com/pricing)和[数据保留说明](https://kunavo.com/legal/privacy)，单独授权非流式聊天。超时仍可能计费。请将 SDK 的 `maxRetries` 设为 `0`，重试前先核对用量。实测开启凭据加密后，SQLite 运行历史里仍能看到测试短消息和回复。请保护数据目录，避免提交敏感信息。未验证线上推理。
