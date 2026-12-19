# OpenCode 切换模型后，什么时候会自动压缩？

[English](README.md) · 我们是 Kunavo 运营团队，使用 Codex 辅助制作和验证这个本地示例。

两次对话首轮都报告 244,000 个输入 token，其中缓存读取 243,997 个，另有 3 个输出 token。第二轮前切换模型，缓冲都设为 75%，结果取决于新模型的输入窗口。

| 原输入窗口 | 新输入窗口 | 新的触发点 | 继续对话前发出的摘要请求 |
| ---: | ---: | ---: | ---: |
| 922,000 | 1,000,000 | 250,000 | 0 次 |
| 1,000,000 | 922,000 | 230,500 | 1 次 |

第二组由切换后的模型生成摘要，两次对话均成功。输入窗口来自模拟配置。测试用的是 OpenCode 2.6.4 的独立命令行模式，关闭了后台摘要，没有发送真实对话或使用账户密钥。

## 固定预留量为什么会失效

当总上下文和输入限制均为正数时，OpenCode 取较小的一项作为输入窗口。按[这个版本的源码](https://github.com/anomalyco/opencode/blob/v2.6.4/packages/core/src/session/compaction.ts#L1353-L1378)，`compaction.buffer` 表示要预留多少空间。填数字表示预留的 token 数，填百分比表示预留窗口的相应比例。

假设预留 650,000 个 token，窗口为 922,000 时，触发点是 272,000。换成 1,000,000 的窗口，触发点变成 350,000。如果窗口只有 200,000，预留量大于窗口，OpenCode 会退回默认计算，此时触发点是 170,000。

以 [GPT-6.2 Sol 的价格分档](https://kunavo.com/zh/models/gpt-6-2-sol?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_compaction_1220&utm_content=zh)为例，2026 年 12 月 20 日核对时，输入超过 272,000 个 token 就会切换到更高费率。第二种窗口下，触发点比价格分界高出 78,000 个 token。

## 先算再试

在当前目录使用 Python 3.11 或更高版本运行下面两条命令，无需安装 OpenCode。

```sh
python3 ceiling.py --context 1050000 --input-limit 922000 --buffer '75%'
python3 ceiling.py --context 1000000 --buffer 650000
```

[本机复测方法](README.md#check-locally)和[结果](observed.txt)区分了按公式算出的触发点和实际收到的摘要请求。OpenCode 估算下一次提示长度时会考虑缓存和上一轮输出。压缩本身也可能产生费用，单条很长的新消息仍可能越过价格分档。要核对用量，请逐次查看请求记录。
