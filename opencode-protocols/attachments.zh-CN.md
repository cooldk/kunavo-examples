# OpenCode 有回复，模型却没收到文件？

[English](attachments.md) · [接口路径排查](README.zh-CN.md)

我们是 Kunavo 运营团队，使用 Codex 辅助测试。命令行有正常回复，不代表附件已经送出。OpenCode 2.6.4 和 2.6.6 有时会将不支持的文件替换为一段文字提示，程序仍然发出请求。

## 同一条路由，为什么两台电脑的结果不同？

[选一个模型对照](https://cooldk.github.io/kunavo-examples/opencode/?model=gpt-6-sol&lang=zh#files)。以 GPT-6 Sol 为例，用内置目录时，2.6.4 发出了图片和 PDF，2.6.6 的请求里只留下文字提示。如果两边用同一份更新后的目录，结果就一致了。

2026 年 12 月 21 日，我们在 macOS arm64 上对比两版程序的内置目录和 [models.dev #17193](https://github.com/anomalyco/models.dev/pull/17193) 合入后的[公开目录](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json)。每个模型使用内置 ID，分两次发送一张图标和一份空白 PDF。下表按每种格式分别计数，两种格式结果相同。

| Kunavo 路由 | 2.6.4 内置目录 | 2.6.6 内置目录 | 两版各自读取公开目录 |
| --- | ---: | ---: | ---: |
| 本次修正的六款 GPT | 6 / 6 | 0 / 6 | 0 / 6 |
| 其他四款 GPT | 0 / 4 | 0 / 4 | 0 / 4 |
| 十三款 Claude | 13 / 13 | 13 / 13 | 13 / 13 |

修正的是 `gpt-5-5`、`gpt-5-6-sol`、`gpt-5-6-terra`、`gpt-6-astra`、`gpt-6-luna` 和 `gpt-6-sol`。这些模型在 Kunavo 上只声明文本输入。其他供应商的同名模型可能不同。

## 遇到问题先查三项

1. 核对供应商前缀和完整模型 ID。
2. 检查这条路由是否支持文件类型。如果仅支持文本，可以改用允许分享的文字节选，或选用明确支持该格式的路由。
3. 同版本客户端表现不同时，比较使用的目录。我们在临时配置中明确指定目录文件，没有测量用户设备的自动刷新时延。

[复测步骤](attachments.md#reproduce-on-macos-arm64) · 每版 92 条记录，见 [2.6.4](attachments.csv) 和 [2.6.6](attachments-266.csv)。表中数字表示本机接收到包含附件数据的请求数，不能证明服务端能否解析文件。本次未使用真实文档、账户密钥或付费模型。
