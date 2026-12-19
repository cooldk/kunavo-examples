# OpenCode 有回复，模型却没收到文件？

[English](attachments.md) · [接口路径排查](README.zh-CN.md)

我们是 Kunavo 运营团队，使用 Codex 辅助测试。命令行有正常回复，不代表附件已经送出。OpenCode 2.6.4 有时会将不支持的文件替换为一段文字提示，程序仍然发出请求。

## 同一个客户端，两份模型目录

2026 年 12 月 20 日，我们用同一个 macOS arm64 客户端分别读取程序内置目录和 [models.dev #17193](https://github.com/anomalyco/models.dev/pull/17193) 合入后的[供应商数据](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json)。在新建的临时配置中，每个模型各发一个图标和一份空白 PDF，只在本机接收请求。

| Kunavo 路由 | 内置目录发出 PNG / PDF | 更新目录发出 PNG / PDF |
| --- | ---: | ---: |
| 本次修正的六款 GPT | 6 / 6 | 0 / 0 |
| 其他四款 GPT | 0 / 0 | 0 / 0 |
| 十三款 Claude | 13 / 13 | 13 / 13 |

修正的是 `gpt-5-5`、`gpt-5-6-sol`、`gpt-5-6-terra`、`gpt-6-astra`、`gpt-6-luna` 和 `gpt-6-sol`。这些模型在 Kunavo 上只声明文本输入。其他供应商的同名模型可能不同。

## 遇到问题先查三项

1. 核对供应商前缀和完整模型 ID。
2. 检查这条路由是否支持文件类型。如果仅支持文本，可以改用允许分享的文字节选，或选用明确支持该格式的路由。
3. 同版本客户端表现不同时，比较使用的目录。我们在临时配置中明确指定目录文件，没有测量用户设备的自动刷新时延。

[复测步骤](attachments.md#reproduce-on-macos-arm64) · [92 条记录](attachments.csv)。表中数字表示本机接收到包含附件数据的请求数，不能证明服务端能否解析文件。本次未使用真实文档、账户密钥或付费模型。
