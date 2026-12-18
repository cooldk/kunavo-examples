# DeepChat 自定义服务商排错与升级

[English](README.md) · Kunavo 团队使用 AI 协助编写和测试。本文区分 [DeepChat v1.2.0 正式版](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.0) 和加入 [Kunavo 预设](https://github.com/ThinkInAIXYZ/deepchat/pull/2703) 的开发版。

## 为什么地址预览里出现了 /responses？

v1.2.0 需要手工添加 Kunavo。打开「服务商中心」→「添加自定义服务商」。地址填到版本号即可。表单会[按 API 类型拼接路径](https://github.com/ThinkInAIXYZ/deepchat/blob/902a53187644ec6d135bd5d6f986cf3d7719cfdf/src/renderer/settings/components/AddProviderFlow.vue#L252-L266)。

| API 类型 | API 地址 | 预览的路径 |
| --- | --- | --- |
| OpenAI | `https://api.kunavo.com/v1` | `/v1/responses` |
| **OpenAI Completions** | `https://api.kunavo.com/v1` | `/v1/chat/completions` |

需要 [Chat Completions](https://kunavo.com/zh/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_manual_1219) 时选第二行。能加载模型只说明列表请求成功，聊天使用另一条路径。连接真实网关会向外发送数据，推理可能产生费用。

## 用本地假服务检查一次

使用 Node.js 24 和临时 DeepChat 配置，关闭工具、附件和外部集成。只输入虚构内容。这个[示例服务](loopback.mjs)只监听本机，DeepChat 的其他功能仍可能联网。

1. 在此目录运行 `node --test loopback.test.mjs`，通过后执行 `node loopback.mjs`，保持终端开启。
2. 添加名为「本地路径测试」的自定义服务商，选 **OpenAI Completions**。把终端打印的完整本机地址填到 API 地址，保留末尾的 `/v1`。密钥只填 `local-test-only`，不要填真实密钥。
3. 点「连接并加载模型」→「查看模型」。仅启用虚拟模型 `claude-haiku-4-5`，保留 `fixture-image` 作为反例。
4. 在新对话里选择刚配置的服务商和聊天模型，发送 `hello`。应收到固定回复 `Local chat route confirmed.`。终端应打印 `POST /v1/chat/completions`。自动生成标题也可能多发一次请求。
5. 移除本地测试条目，在终端按 Ctrl+C 停止服务。

## 升级后搜到两个 Kunavo，该选哪一个？

在带预设的[开发版快照](https://github.com/ThinkInAIXYZ/deepchat/blob/e02e320c5360579c8dadeae37660761319a7eccf/src/main/provider/settings.ts#L438-L446)中，DeepChat 按 ID 区分服务商。手动添加的条目即使叫 Kunavo，依然有自己的 ID。我们把 v1.2.0 的手工配置迁到这个快照，查看了「浏览全部服务商」里的结果。

| 升级前做过什么 | 原来的自定义条目 | 新的内置预设 |
| --- | --- | --- |
| 连接并加载模型，保持启用 | 已配置，启用 | 空密钥，停用 |
| 保存但不测试 | 已配置，停用 | 空密钥，停用 |

保留原来能用的连接。在侧边栏选择它的「更多」→「重命名」，改成「Kunavo（手动）」。若侧边栏显示「停用」，确认配置无误后再点「更多」→「启用」。切换预设前先检查默认模型。手工项可能列出非聊天模型，预设会筛选聊天模型。

离线复测使用临时 SQLite 数据库和模拟密钥。原来的模型和开关得到保留，重启没有再添加同名项。没有迁移用户配置或测试桌面安装包、系统密钥服务和真实推理。手动修改过内部 ID 的配置不在这次测试范围内。
