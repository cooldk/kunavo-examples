# 在隔离环境检查 Claude-Mem 的 custom 配置

Kunavo 运营团队借助 OpenAI Codex 编写并验证本指南。这里使用 Claude-Mem 已有的 [OpenAI 兼容接口](https://docs.claude-mem.ai/usage/openai-compatible-provider)及 `custom` 选项。已验证的本地 worker 版本为 [17.4.1](https://github.com/thedotmack/claude-mem/releases/tag/v17.4.1)、[17.6.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.6.0)、[17.7.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.7.0)、[17.8.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.8.0) 和 [17.9.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.9.0)。这五个版本均未内置 Kunavo 具名预设。完整的[英文步骤和排错表](README.md)与本说明配套。

## 先判断哪些内容能离开本机

[Kunavo 的运营主体](https://kunavo.com/legal/impressum)为 DaoWorks Limited，香港商业登记号码为 **78587872**。可在[香港公司注册处周报第 31 页第 540 项](https://www.cr.gov.hk/docs/wrpt/RNC063_2025.08.04-2025.08.10.pdf#page=31)核对名称与号码。仅凭模型 ID 无法判断每次调用的实际供应渠道。目前本指南没有可引用的 Claude、GPT 或 Gemini 逐项渠道说明。

观察器可能在多轮对话中发送提示、源码、工具输入输出和会话历史。一个任务可能多次产生费用。Kunavo 会将请求转发至上游，提示与输出可能保留最长 180 天。[隐私政策](https://kunavo.com/legal/privacy)与[条款](https://kunavo.com/legal/terms)目前标示为草案。条款允许切换同一模型的服务渠道。客户端关闭回退无法限制这类上游切换。自动脱敏可能遗漏敏感数据。

如工作要求限定供应渠道、缩短保留期或提供正式版条款，先保持观察关闭。只使用已获授权可外发的材料。可完全离线运行下面的合成测试，无需申请密钥。

**升级旧样例时请注意**，17.6.0、17.7.0、17.8.0 和 17.9.0 开启普通观察后，默认会在本地保存对话原文片段，还可能在符合条件的轮次额外分析一次对话并产生费用。即使付费试跑，也请将以下两项保持为字符串 `"false"`。

- `CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED` 设为 `"false"` 会停止保存新的原文片段，已有数据会保留。
- `CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED` 设为 `"false"` 会跳过额外对话分析。常规观察与摘要仍可能外发内容并计费。

请同时更新配置片段和检查脚本，启用观察前检查启动环境是否覆盖这些字段。

[复现五种开关组合](turn-check/)，只需 Node 24 和四个在 v17.7.0、v17.8.0 和 v17.9.0 中内容相同的源文件。无需启动 worker 或使用密钥。

## 在空白测试环境复核

在 macOS 或 Linux 的独立测试账号使用本地 worker。确保没有历史会话、其他供应商登录、云同步及环境变量覆盖。以下 36 项文件检查仅使用临时文件和模拟值，不会启动 Claude-Mem。请在本目录运行。

```sh
python3 -I -S test-stage.py
```

1. 关闭编辑器和代理，用已安装的 `claude-mem stop` 停止测试 worker。核对插件与 worker 使用同一个已验证版本。关闭观察可能丢弃缓冲事件，已经发出的请求也无法撤回。不要覆盖日常配置。
2. 用本地编辑器将 [配置片段](settings.stage.json) 合入测试账号 `~/.claude-mem/settings.json`。每个字段只留一份，检查 JSON 格式。观察字段 `CLAUDE_MEM_OBSERVER_ENABLED` 必须是字符串 `"false"`。图片开关使用样例中的布尔值 `false`。格式错误时程序可能恢复默认行为。
3. 核对基址为 `https://api.kunavo.com/v1`，客户端会追加 `/chat/completions`。示例固定 `claude-haiku-4-5`。可先用[匿名集合](../postman/)查公开报价。当前账户是否可用还需要核对已鉴权 `GET /v1/models` 的完整 ID 及 `kunavo.endpoint` 是否为 `chat`。不确定时停止。
4. 如要检查密钥格式，按[密钥文档](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=catalog_client_1215&utm_content=custom_zh#api-keys)另建专用标准密钥，先设月限额为 0 美元并核对已暂停。即使请求被拒，内容也可能发出。仍须关闭观察。按[空白模板](credential.env.example)将唯一一行填入测试账号的 `~/.claude-mem/.env`。只在本机编辑，不把值贴到命令行或版本库。目录权限设为 0700，两个文件设为 0600。
5. 在测试 worker 停止时，从本目录运行以下检查。通过只代表样例字段、密钥格式和当前 shell 符合要求。检查不会发请求，也无法验证另一个进程的环境、真实鉴权或支出。检查失败时保持停止，不要删除原有记录。

```sh
python3 -I -S check-stage.py staged "$HOME/.claude-mem"
```

**在这里停下就不会主动触发推理。** 需要付费试跑时请先读完[英文步骤](README.md#optional-paid-test-and-shutdown)，确认预算、数据授权及服务启动环境，限制为新项目的合成会话。并发、延迟和估算误差可能使实际费用超出限额。测试后应先停 worker，再暂停或撤销密钥、恢复关闭观察。

## 为什么关闭配额回退还不够

- 初次选择供应商时若找不到有效密钥或 URL，即使配额回退为 `off`，仍可能切换至 Claude。不要在运行时先移除密钥。
- 在 URL 和密钥已就绪时，使用样例的默认模型 `none` 并关闭会话和宿主选模，才可在缺少模型名时停止。拼写错误或媒体 ID 仍可能被发出。遇到 404 应先核对完整 ID，修正设置后重启测试进程。
- 服务管理器和编辑器可以覆盖配置。检查 `CLAUDE_MEM_*`、`OPENAI_COMPAT_*`、额外密钥池、配置档和替代端点，禁止把含凭据的完整环境打印到终端。

五个版本的原始 worker 源码各通过 29 项合成测试，网络请求均被本地拦截。17.6.0、17.7.0、17.8.0 和 17.9.0 各另通过 6 项内存 SQLite 测试。新版样例开启普通观察后，测试轮次没有保存对话原文片段，也没有触发额外分析请求。未验证实际推理、账户权限或编辑器端到端行为。升级后需重新核对。
