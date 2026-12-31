# DeepChat 升级后出现两个 Kunavo，怎么选？

[English](README.md) · 我们是 Kunavo 运营团队，使用 AI 协助编写和测试。

| 你看到的情况 | 建议操作 |
| --- | --- |
| [正式版 v1.2.1](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1) | 在 **浏览全部服务商** 里搜索 **Kunavo**。新预设默认停用，密钥为空。原连接能用就先保留，按需启用新预设。 |
| [正式版 v1.2.0](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.0) | 这个版本需要手动添加。要用 Chat Completions，选 **OpenAI Completions**。 |
| [预发布版 v1.2.1-beta.1](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.1)、[v1.2.1-beta.2](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.2)、[v1.2.1-beta.3](https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1-beta.3) | 进入「服务商中心」→「浏览全部服务商」，搜索 Kunavo。[内置预设](https://github.com/ThinkInAIXYZ/deepchat/pull/2703)初始停用，密钥为空。首次使用时再配置。 |
| 升级后搜到两个同名条目 | 保留原来能用、标有「已配置」的条目。可以给它改名，无需再填一次密钥。 |

## 如何检查 v1.2.1 正式版的预设

若通过 GoModel 0.2.16 连接，请另建 OpenAI Completions 条目，填入网关签发的客户端密钥。网关返回两个型号时，内置预设仍可能显示空列表。[查看六组对照](../gomodel/native/)。

使用密钥前，先[估算一段对话的费用](https://cooldk.github.io/kunavo-examples/first-chat/?app=deepchat&lang=zh)。切换是否重发历史，可以看出每轮增加了多少输入。

[默认地址](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/defaults.ts#L971-L981)已经是 `https://api.kunavo.com/v1`。需要新建连接时，在应用里填写独立的限额密钥，检查服务商是否启用，再选用聊天模型。确认可以使用后再改默认连接。不要在排障记录中粘贴密钥。

代理返回 HTTP 200，列表也可能为空。可在本地按[正式版筛选条件](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1/src/main/provider/providers/aiSdkProvider.ts#L732-L744)核对目录。我们用 2026 年 12 月 30 日的公开价格表构造 44 条模拟记录，正式版列出 22 个聊天型号。只返回两个带标记的聊天型号时显示 2 个，去掉所有 `kunavo.endpoint` 标记后显示 0 个。下文预发布版使用的是另一批样本。

自定义地址以代理要求为准。模拟地址结尾为 `/prefix/v1/` 时请求 `/prefix/v1/models`，结尾为 `/prefix/` 时请求 `/prefix/models`。测试使用正式版源码和模拟网络响应。另对 Mac arm64 正式安装包做了静态检查，没有安装应用。实际生成按量计费，可先查阅[聊天请求格式](https://kunavo.com/zh/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_121_0030&utm_content=zh)。

### 早期预发布版测试

预设[按聊天能力筛选模型](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/main/provider/providers/aiSdkProvider.ts#L420-L431)。如果之前通过 GoModel 限制某把客户端密钥只能用两个模型，请保留网关上的白名单。切换到预设不会继承这项限制。连接真实服务前可以先核对[聊天请求与流式响应格式](https://kunavo.com/zh/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=deepchat_beta_1416&utm_content=zh)。

## beta.3 的地址还要写 /v1 吗？

**通过自定义地址访问 Kunavo 时，请保留 `/v1`。** [beta.3 的地址修复](https://github.com/ThinkInAIXYZ/deepchat/blob/7cbaeea8402a1bdc641574bb8f7a34469e6ca1c0/src/main/agent/dim/modelCatalog.ts#L533-L553)只适用于 **New API** 类型。用模拟代理分别测试 Kunavo 预设和手工添加的 **OpenAI Completions** 连接，地址填到 `/prefix/` 时，两者都向 `/prefix/models` 取模型。填到 `/prefix/v1/` 时，两者都向 `/prefix/v1/models` 取模型。直接使用 Kunavo 预设的默认地址已经包含版本号。

内置模型资料和代理返回的模型列表是两个来源。用缺少一个模型的旧缓存离线复测，beta.3 选中了更新的内置资料，原手工项也保留了模型选择。代理返回的记录仍需带聊天标记。

## 代理返回了模型，预设列表为什么是空的？

[beta.2 的筛选代码](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.2/src/main/provider/providers/aiSdkProvider.ts#L420-L431)要求 `kunavo.endpoint` 等于 `chat`。只保留 ID 的代理可能丢掉该字段。先在本地检查已保存的 `GET /v1/models` 响应正文，下面的命令只输出总数和带聊天标记的条数。

```sh
jq -e '
  .data | if type == "array" then
    {rows: length, marked_chat: ([.[] | select(.kunavo.endpoint? == "chat")] | length)}
  else error("Expected a model list in .data") end
' models.json
```

用同一份 47 条记录的目录回放，两版预设都显示 23 个聊天模型。去掉接口标记后，预设都显示 0 个，使用独立 ID 的自定义连接两次都显示 47 个。这里检查的是目录字段，模型访问权限还要单独确认。

我们使用模拟配置，从 v1.2.0 分别直接升级到 beta.2 和经 beta.1 再升级到 beta.2。两条路径都保留了原手工项的启用状态、占位密钥和选中模型。再次启动模拟流程没有新增重复项。另静态核实了 Linux arm64 的 beta.2 安装包包含该预设。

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

在[预发布版 v1.2.1-beta.1](https://github.com/ThinkInAIXYZ/deepchat/blob/v1.2.1-beta.1/src/main/provider/settings.ts#L438-L446)中，DeepChat 按 ID 区分服务商。手动添加的条目即使叫 Kunavo，依然有自己的 ID。我们把 v1.2.0 的手工配置迁到这个版本的源码测试环境，查看了「浏览全部服务商」里的结果。

| 升级前做过什么 | 原来的自定义条目 | 新的内置预设 |
| --- | --- | --- |
| 连接并加载模型，保持启用 | 已配置，启用 | 空密钥，停用 |
| 保存但不测试 | 已配置，停用 | 空密钥，停用 |

保留原来能用的连接。在侧边栏选择它的「更多」→「重命名」，改成「Kunavo（手动）」。若侧边栏显示「停用」，确认配置无误后再点「更多」→「启用」。切换预设前先检查默认模型。手工项可能列出非聊天模型，预设会筛选聊天模型。

离线复测使用临时 SQLite 数据库和模拟密钥。原来的模型和开关得到保留，重启没有再添加同名项。另核对两个版本的 Linux arm64 安装包，正式版只有模型资料提及 Kunavo，预发布版已包含预设和模型筛选。未安装应用或迁移真实用户配置，也没有调用系统密钥服务或发起真实推理。手动修改过内部 ID 的配置不在这次测试范围内。
