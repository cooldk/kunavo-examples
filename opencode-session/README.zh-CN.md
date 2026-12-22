# 到第四轮，OpenCode 会把哪些内容再发一次？

我是 Kunavo 的运营者，用 Codex 在本机复测了 OpenCode 2.6.6。给同一个模拟模型依次发送四条短消息。一组从第二轮起使用 `--continue`，另一组每轮新开会话。两组每轮的新输入相同。

到了第四轮，延续会话的请求里能看到前三轮的提问和回答。新会话里只能看到这一轮的提问标记。

| 轮次 | 延续会话中的标记 | 新会话中的标记 |
| --- | --- | --- |
| 1 | U1 | U1 |
| 2 | U1 A1 U2 | U2 |
| 3 | U1 A1 U2 A2 U3 | U3 |
| 4 | U1 A1 U2 A2 U3 A3 U4 | U4 |

U 代表用户输入，A 代表模拟回复。四次延续会话请求里，除了 4 次新输入，还重复出现了 6 次过去的提问和 6 次过去的回复。四次独立请求里共看到 4 次新输入。[查看实测数据](observed.csv)

估算多轮预算时，要考虑每轮重新发送的历史。上轮的输出可能成为下轮的输入。标记次数无法换算成 token 数、缓存命中率或费用。即使新开会话，系统提示和工具定义也可能占用输入。此次关闭了上下文压缩。另开会话也会失去原有上下文。

## 离线复现

12 月 22 日用 2.6.7 重跑，两个四轮序列与 2.6.6 的 CSV 逐字节一致。

需要 macOS、Python 3.11 或更新版，以及 `@opencode/cli-darwin-arm64@2.6.6` 或 `@opencode/cli-darwin-arm64@2.6.7` 包里的 Apple 芯片可执行文件。在本目录执行下列命令，路径换成解包后的二进制文件。

```sh
python3 -IB replay.py /path/to/package/bin/opencode > trial.csv
cmp observed.csv trial.csv
```

[脚本](replay.py)核对可执行文件的 SHA-256，每次运行都使用[仅允许本机回环的沙盒策略](../opencode-protocols/loopback.sb)。两组分别使用全新临时目录、占位密钥和同一个 `desk/demo-chat` 配置。每轮都使用 `run --standalone`，开新会话时指定标题。脚本核对会话标识、每轮的单次请求与回复，只输出合成标记统计，不需要真实密钥或付费模型。

## 轮数和费用怎么对应

[打开预算对照](https://cooldk.github.io/kunavo-examples/opencode/session/?lang=zh)。四轮回放只验证历史消息是否再次发送。计算器使用另一个六轮例子。假设每次请求携带一份 80,000 个 token 的项目资料，每轮输入 5,000、输出 1,000。每多一轮历史，下一次输入就增加 6,000 个 token。

按 2026 年 12 月 22 日的 [Kunavo 价目快照](../docs/opencode/session/rates.mjs)，Claude Haiku 5.5 六轮的输入依次为 85k、91k、97k、103k、109k、115k。第四轮首次超过 100k，后三次请求按长输入档对全部输入和输出计价。忽略缓存读写、压缩、工具及重试，连续会话估算为 0.13986 美元。每轮重新开始时，六次请求合计 0.0378 美元，但无法沿用之前的回答。实际费用取决于真实请求。

[计算逻辑](../docs/opencode/session/estimate.mjs) · [边界测试](../session.test.mjs) · [最新价格](https://kunavo.com/pricing.json)
