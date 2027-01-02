# 公开目录已更新，OpenCode 为什么还找不到三个型号？

[English](README.md)

我是 Kunavo 运营者，使用 Codex 在 Linux arm64 正式版上复测了模型列表。全程只用占位密钥，没有向模型发送提示词或发起付费推理。实际调用 Kunavo API 会使用预付余额。

本地费用插件漏算新型号时，可以[对照旧版内置价表](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=zh&model=gpt-6-3-astra)。页面只在本地试算。请保留实际请求中的原型号。

## 先看版本，再看完整 ID

在实际使用的项目目录执行 `opencode --version` 和 `opencode models --help`，按当前版本支持的方式操作。

| 实测版本 | 查看列表 | 目录仍旧时 |
| --- | --- | --- |
| 1.19.6 | `opencode models kunavo` | 可运行 `opencode models kunavo --refresh` 请求更新，之后核对输出。 |
| 2.7.0 | `opencode models --standalone` | 此命令启动独立服务。查看完整列表。实测加 `--refresh` 或在末尾加 `kunavo` 都返回退出码 1。 |

请逐项查找 `kunavo/claude-opus-5-6`、`kunavo/claude-sonnet-5-6`、`kunavo/gpt-6-3-astra`。空环境既无服务商凭据也没有手工条目时，两版都没列出 Kunavo。可在本地核对[接入步骤](https://kunavo.com/zh/docs/integrations/opencode?utm_source=github.com&utm_medium=referral&utm_campaign=oc_models_2136&utm_content=zh)，不要把密钥发到聊天或问题报告。

## 同一版本为什么会得到两份列表？

北京时间 2027 年 1 月 2 日，用 [v1 目录](https://models.dev/api.json)、[v2 服务商数据](https://models.dev/experimental/v2.0/providers/kunavo.json)及两版 OpenCode 的默认镜像核对，三个新 ID 均已出现。26 条记录中有 1 条弃用，其余 25 个与[公开聊天型号](https://kunavo.com/pricing.json)一致。

| 隔离环境，使用占位密钥 | 1.19.6 | 2.7.0 |
| --- | ---: | ---: |
| 只读随包目录，关闭远程更新 | 16 | 22 |
| 通过本地文件提供当次公开数据 | 25 | 25 |
| 手工增加独立服务商 | 16 加 3 个本地型号 | 22 加 3 个本地型号 |
| 模拟目录接口返回 200 | 25 | 25 |
| 模拟目录接口返回 503 | 16 | 22 |

两版在模拟 503 时仍返回退出码 0。旧版甚至会显示“Models cache refreshed”。可对照[旧版命令](https://github.com/anomalyco/opencode/blob/v1.19.6/packages/opencode/src/cli/cmd/models.ts#L27-L32)、[刷新逻辑](https://github.com/anomalyco/opencode/blob/v1.19.6/packages/core/src/models-dev.ts#L225-L252)和[新版随包目录](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/models-dev.ts#L1224-L1244)。升级也不能保证目录已经更新。能列出型号仍需另行确认账号权限。

## 仍然找不到怎么办？

检查运行环境是否设置了 `OPENCODE_MODELS_PATH`、禁用目录抓取或指定了镜像。独立服务也可能读取缓存。请保留原有配置，另建临时项目，选择对应版本的示例作为 `opencode.json`。

- [1.19.6 示例](v1.example.json)使用 `provider`、`npm` 和 `options`。
- [2.7.0 示例](v2.example.json)使用 `providers`、`package` 和 `settings`。

配置只引用环境变量。只测列表时，在隔离的空白环境中用占位值。旧版执行 **不加服务商参数** 的 `opencode models`，新版执行 `opencode models --standalone`。如果看到 `kunavo-local/claude-sonnet-5-6`，说明本地别名生效。它不能证明公共目录已刷新。内置条目已经可见时，无需再手工添加。

[复现两版共十个场景](REPLAY.md) · [DeepChat 和 cc-router 会话费用试算](https://cooldk.github.io/kunavo-examples/first-chat/?lang=zh)
