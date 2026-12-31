# cc-router 的「测试连接」会用哪个模型？

[English](README.md)

我是 Kunavo 的运营者，使用 Codex 辅助开发和验证。这个独立工具预览 cc-router v7.3.0 使用 API Key 的 Messages 订阅。工具在本地运行，不读取应用数据、不接收密钥、不联网、不改订阅。应用里的「测试连接」会实际发送一条短消息，可能产生费用。

## 先看已经保存的设置

在[订阅编辑页](https://github.com/finch-xu/cc-router/blob/v7.3.0/src/routes/SubscriptionEdit.tsx#L279-L287)点击测试，只会传入订阅 ID。[后端](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/commands/subscriptions.rs#L868-L904)读取已经保存的订阅。编辑框里尚未保存的改动不会出现在这次请求中。

把本目录的 [probe.mjs](probe.mjs) 下载到本地，使用 Node.js 22 或更新版本。只填写公开型号。不要输入密钥、账号配置或真实日志。

```sh
node probe.mjs --sonnet claude-sonnet-4-6 --haiku claude-haiku-4-5
```

输出的槽位是 `sonnet`，型号是 `claude-sonnet-4-6`。测试依次检查 Sonnet、Haiku 和 Opus。交换命令行参数顺序，结果不变。测试不遍历 Fable 和 fallback 槽位。正常对话使用的路由可能不同。

## 为什么没到时段也会选中规则里的型号？

```sh
node probe.mjs --rule sonnet=7@22:00-02:00=claude-opus-4-8 --at 1@12:00 --haiku claude-haiku-4-5
```

周一中午 12 点，周日的夜间规则已经结束。预览仍返回 `claude-opus-4-8`，原因为 `first-rule-outside-window`。Sonnet 槽位既没有生效的规则，也没有默认型号。测试会先取该槽位的第一条规则，然后才考虑下一个槽位。

在同一命令里追加 `--sonnet claude-sonnet-4-6`，中午就会选用这个默认型号。把时间改成 `1@01:30`，夜间规则生效，原因为 `active-rule`。

- 多条规则按保存顺序重复写 `--rule`，格式为 `槽位=星期@开始-结束=型号`。星期一到星期日用 1 至 7 表示，可用半角逗号分隔。开始与结束时间取整点或半点，含开始、不含结束，结束可填 24:00。以运行 cc-router 的机器的本地时间为准。
- 三个槽位都选不出型号时，可用 `--route NAME=ID` 写出该订阅在各自定义路由中第一次出现时明确指定的上游型号。第一次出现时未指定型号的路由应跳过。工具按 ASCII 名称升序取首条。若无匹配，可用 `--example ID` 指定订阅保存的第一个示例。工具无法推断遗漏的设置。
- 传入 `--fable` 可验证该槽位不影响测试。工具只覆盖常用 ASCII 名称和型号，不模拟 System One、OAuth、推理强度改写或测试后的健康状态变化。

## 可选步骤，核对 Kunavo 目录

单独下载[公开价格表](https://kunavo.com/pricing.json)并存为 `pricing.json`。如果同时下载了测试文件，还可运行第二条命令。

```sh
node probe.mjs --example claude-haiku-4-5 --prices < pricing.json
node --test probe.test.mjs
```

Kunavo Messages 1.0.0 的第一个示例是 `claude-haiku-4-5`。工具按完整 ID 检查 Claude 前缀、Anthropic 厂商和 chat 类型。匹配仅代表候选，实际能否调用取决于账户权限与路由。没有找到的型号也可能是别名，或是目录更新造成的差异。发起真实请求前可核对 [Messages 请求格式](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_show_1839&utm_content=manual_model)。

2026 年 12 月 31 日，工具在 3,456 组合成输入下选出的型号和槽位与上游 [Rust 选择函数](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/subscription/ping.rs#L464-L516)及[时段逻辑](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/subscription/schedule.rs#L122-L164)一致。验证时编译了相应函数，用内存中的模拟数据代替应用状态。没有运行桌面应用或进行付费调用。
