# 在 OpenConnector 1.11.0 中加载 Kunavo 自定义连接器

本示例由 Kunavo 运营团队借助 OpenAI Codex 开发和测试。[English](README.md)

适合能修改 Node 宿主启动参数的开发者。使用正式包现有的 [customProviders](https://github.com/oomol-lab/open-connector/blob/main/docs/headless.md#custom-providers) 接口，服务名为 `kunavo_local`。[上游 PR #1113](https://github.com/oomol-lab/open-connector/pull/1113) 使用另一组操作名。只安装桌面应用无法自动获得这里的自定义操作。

## 本地复现

使用 Node 24.24.0 和 npm，在本目录执行以下命令。

```sh
npm ci --ignore-scripts
npm test
```

安装依赖需要联网。测试创建三个使用临时 SQLite 的真实 OpenConnector 实例，直接调用进程内的 Fetch 处理器。DNS 和上游 HTTP 使用模拟数据，无需账户或密钥。请仅在独立测试进程运行 `check.mjs`，避免替换宿主的网络函数。

预期输出五行 PASS。包含读取聊天模型、拒绝视频模型、收到模拟回复，以及重定向、异常响应和模型临时下线等测试。结果只说明本地流程可运行，未验证线上可用率、延迟和计费。

**还要检查本地存储。** 验证时，即使配置了凭据加密密钥，默认 SQLite 操作历史仍会保留普通字段里的提示词与回复。使用 `secretPrompt` 和 `secretAnswer` 两个字段名后，该版本将成功调用摘要中的这两项记录为 `[redacted]`。测试会直接核对存储结果。升级后需复查。这一机制依赖字段名，无法代替加密。调用方和模型服务仍会收到文本。请用合成文本测试，另外检查日志与备份的访问控制。

## 仅在独立宿主中接入

把 [kunavo.mjs](kunavo.mjs) 放到使用相同版本依赖的 Node 宿主。由应用在 `hostOptions` 中配置独立存储和不同的管理员令牌、运行令牌与加密密钥，并负责调用方鉴权。这里的访问策略会影响整个运行时，请单独创建实例。

```js
import { createConnectorRuntime } from '@oomol-lab/open-connector'
import { kunavoOnly } from './kunavo.mjs'

const runtime = await createConnectorRuntime({ ...hostOptions, ...kunavoOnly() })
// 关闭服务时执行 await runtime.close()
```

1. 在可信后端用管理员令牌请求 `POST /v1/connections/kunavo_local/connect/api-key`，JSON 的 `apiKey` 字段填专用、限额的密钥。运行时会保存凭据。请勿记录请求体或把管理接口暴露给浏览器。验证时会[只读查询余额](https://kunavo.com/docs/usage?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=connect_1215&utm_content=oc_setup#balance)，只将密钥 ID 返回到连接资料中。
2. 读取连接响应中的 `data.alias`，作为 `x-oo-connector-alias` 请求头。用权限受限的运行令牌请求 `POST /v1/actions/kunavo_local.list_chat_models`，正文为 `{"input":{}}`。结果 `data.ids` 只列出 `kunavo.endpoint` 为 `chat` 的模型。入列不能证明有权限或余额。
3. 只需查模型即可停在这里。开启付费操作前先核对[价格](https://kunavo.com/zh/pricing)和[隐私说明](https://kunavo.com/zh/legal/privacy)。提示词与输出可能保留最长 180 天。确认一个模型 ID 后，用 `kunavoOnly({ allowPaidChat: true, model: chosenId })` 重新创建独立实例。设置每月支出上限并限制请求频率。开关对整个实例生效，获授权的调用方可以重复执行并产生费用。单次输出限制无法封顶总支出。启用前请检查自动充值设置。
4. 仅在显式开启后才可用相同别名请求 `POST /v1/actions/kunavo_local.ask`。正文示例为 `{"input":{"secretPrompt":"Say hello"}}`。先查目录，确认模型后发送一次非流式请求。输入最多 2,000 个 UTF-16 码元，`max_tokens` 固定为 128。仅在 `finish_reason` 为 `stop` 且有正文时返回 `data.secretAnswer`，截断或过滤的结果也需核对用量。不附带历史消息、工具或自动改用其他模型。

遇到 404 时重新核对完整 ID。外层 HTTP 状态可能与上游不同。遇到超时、空回复或 5xx 时，先查用量再决定是否重发。建议关闭自动重试，未收到回复的请求也可能产生费用。
