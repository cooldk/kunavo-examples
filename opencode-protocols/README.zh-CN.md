# 模型列出来了，为什么在 OpenCode 发消息还会遇到 404？

[English](README.md) · [Português do Brasil](README.pt-BR.md) · [打开请求路径对照表](https://cooldk.github.io/kunavo-examples/opencode/?lang=zh)

我们运营 Kunavo，用 Codex 编写并验证了这个独立示例。模型列表加载成功只能说明发现模型的步骤完成了。排查对话请求时，先看实际发出的路径，再看请求体里的模型 ID。

[检查 PNG 或 PDF 是否真的发给了模型](attachments.zh-CN.md)。

## 先比较同一模型的两次请求

打开对照表，选择 GPT-6.2 Sol。左侧是内置配置，右侧是给这个模型加的本地别名。两次请求都用 Authorization 认证，发往服务端的模型 ID 都是 `gpt-6-2-sol`。

![OpenCode 中文界面示例，内置项请求 Chat Completions，别名请求 Responses](opencode-zh.png)

| 在 OpenCode 里选择 | 模拟服务收到的路径 | 请求体中的 model |
| --- | --- | --- |
| `kunavo/gpt-6-2-sol` | `/v1/chat/completions` | `gpt-6-2-sol` |
| `kunavo/gpt-6-2-sol-responses` | `/v1/responses` | `gpt-6-2-sol` |
| `kunavo/claude-sonnet-4-6` | `/v1/chat/completions` | `claude-sonnet-4-6` |
| `kunavo/sonnet-messages` | `/v1/messages` | `claude-sonnet-4-6` |

最后一行使用本目录的[短别名](opencode.json)。网页给同一个模型生成的别名是 `claude-sonnet-4-6-native`。两种写法都使用 `x-api-key`，发给服务端的模型 ID 相同。

## 只改错的那一项

1. **路径重复或缺少版本段**。检查客户端 Base URL 和代理重写规则。这个适配器的自定义地址要包含 `/v1`，末尾不要再填 `/chat/completions`。传给其他 SDK 的地址可能不同。
2. **路径正确，模型 ID 却带上了别名后缀**。检查别名配置里的 `modelID`，用网关实际接受的模型 ID。别名用来在客户端选择路由。
3. **两项都正确**。确认这个网关支持目标接口，并核对当前密钥允许的模型和路径。仅凭 404 无法确定原因。与他人核对时仅分享脱敏后的路径、模型 ID 和错误类型，删除密钥、请求头值、对话内容和账号信息。

如果要切换协议，请只合并对照表给出的单项配置，并保留原选择器。切回原选择器就能做对照。给整个供应商换适配器可能同时改变其他模型的请求。

## 不用真实密钥也能复测

[按说明运行本机回放](README.md#replay-on-macos)。默认校验三条请求，加 `--all` 后校验全部 40 条。脚本使用临时配置、占位密钥和模拟回复。输出里的 `7+3` 来自本地测试数据。

我们分别在 macOS arm64 的 OpenCode 2.6.0、2.6.1、2.6.3、2.6.4、2.6.6 和 2.6.7 上验证了 23 个内置项和 17 个别名。换版本、供应商或插件后请重新核对。以上测试不能证明你的账号有权限，也不能验证线上计费。真实调用可能产生费用。
