# 从 OpenCode 切到 Oh My Pi，密钥为什么读不到？

[English](README.md)

我是 Kunavo 的运营者。我们用 Codex 把两个正式版客户端接到本机模拟服务上，发现同一段配置在两边含义不同。模拟服务会接受所有占位值，所以即使拿到成功回复，客户端也可能只发出了变量名。

## 先查变量写法

两个客户端都配置了名为 `desk` 的自定义供应商，模型固定为 `claude-sonnet-4-6`。下面三种写法都能读到测试变量的值。

| 客户端 | 配置字段 | 写法 |
| --- | --- | --- |
| OpenCode 2.6.6 | `provider.desk.options.apiKey` | `"{env:KUNAVO_API_KEY}"` |
| OpenCode 2.6.6 | `providers.desk.settings.apiKey` | `"{env:KUNAVO_API_KEY}"` |
| Oh My Pi 19.8.6 | `models.yml` 里的 `providers.desk.apiKey` | `KUNAVO_API_KEY` |

把变量名直接复制到 OpenCode，发出的是名字本身。把大括号表达式复制到 Oh My Pi，发出的是整段表达式。变量为空或缺失时，即使用对了上表的格式，OpenCode 也会省略鉴权头，Oh My Pi 会回退到变量名。测试范围限于上表的自定义配置。

可在启动客户端的终端执行 `test -n "${KUNAVO_API_KEY:-}" && echo 已设置 || echo 空或未设置`。这只检查当前终端里是否有值。变量还需导出给子进程，从桌面启动的应用也可能读到另一套环境。排查时请勿粘贴实际密钥或完整请求头。

## 再查请求地址和模型列表

- 两个客户端都会在基础地址后追加 `/chat/completions`。基础地址带 `/v1` 时，收到的是 `/v1/chat/completions`。删去它，两边都没有自动补上。选择 `desk/claude-sonnet-4-6` 时，请求体里的 ID 都是 `claude-sonnet-4-6`。
- 在 Oh My Pi 的单独测试里，模拟目录含聊天、图片和视频三个 ID，只带供应商自己的接口提示。自动发现列出了三项。手动选中图片或视频 ID，带标记的请求仍会发往聊天接口。若只用于聊天，可在 [Oh My Pi 配置说明](https://kunavo.com/zh/docs/integrations/oh-my-pi?utm_source=github.com&utm_medium=referral&utm_campaign=client_env_2310&utm_content=zh)中选固定列表写法。

[复测步骤](README.md#reproduce-on-macos-arm64) · [OpenCode 的 14 个场景](opencode.jsonl) · [Oh My Pi 的 11 个场景](omp.json)。一个场景有时会有额外的探测请求。脚本区分探测和带标记的用户请求，使用假数据，没有调用线上模型或验证真实计费。
