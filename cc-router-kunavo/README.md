# Kunavo Messages for cc-router

I operate Kunavo and used Codex to prepare this independent, MIT-licensed [provider plugin](https://github.com/finch-xu/cc-router-community/blob/main/docs/provider-api.md). It gives cc-router a native Anthropic Messages endpoint and a wallet lookup. It contains no executable code. Generation uses prepaid credit.

**Before pressing Test connection** you can [preview the probe model offline](tools/README.md). The preview runs separately from the plugin. The app can make a billable request when testing.

[Plan your first conversation](https://cooldk.github.io/kunavo-examples/first-chat/?app=cc-router) with one of the three example model IDs before choosing a slot. The estimate itself sends no prompts.

## Before installing

1. Review [the manifest](cc-router-plugin.json) and [the provider descriptor](provider.yaml). In cc-router, look for **Kunavo Messages** in the [Sparrow Bakery community catalog](https://github.com/finch-xu/cc-router-community/blob/main/PLUGINS.en.md). The v1.0.0 catalog package contains only the manifest and descriptor. The optional tools in this repository are separate.
2. Confirm that the only host shown for your key is `api.kunavo.com`, for messages and balance. A regular Kunavo inference key can spend funds. Keep it out of the files, chats and reports. Use a separate limited key in the app.
3. Add a subscription and select Kunavo. Enter the exact ID of a supported Claude model, such as `claude-haiku-4-5`. Automatic discovery is deliberately off because the general catalog also lists GPT and media models. Those IDs cannot be used with this provider's Messages route. Check the [Messages guide](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_messages_0030&utm_content=native) before sending requests.

## Reading the balance

The wallet uses one GET to `/v1/balance` on the same host. The value is `available_usd` in dollars. If the wallet holds $5 and $3.52 is reserved, the available balance is $1.48. The plugin flags amounts below one cent. Key, group and account limits can still prevent a request even with a positive wallet. See the [balance fields](https://kunavo.com/docs/usage#balance).

Compatibility stays marked `untested`. The upstream configuration checker and offline balance-field tests do not exercise the interactive app or a paid completion.

## 中文

[社区目录](https://github.com/finch-xu/cc-router-community/blob/main/PLUGINS.md)已列出「Kunavo 消息接口」。想知道「测试连接」会用哪个型号，可先看[独立离线工具](tools/README.zh-CN.md)。工具不属于插件安装包。应用中的测试会发送真实请求，可能产生费用。

由 Kunavo 运营方制作，使用 Codex 辅助测试。插件只包含配置。它把 Claude 模型请求发送到原生 Messages 接口，并在同一域名查询扣除预留后的可用美元余额。安装前请检查清单，确认接收密钥的域名只有 `api.kunavo.com`。请在可信应用中使用单独的限额密钥，不要把真实密钥放入配置文件。

在订阅中手动指定完整 Claude 型号。通用目录还包含 GPT 和媒体模型，插件没有启用全量自动发现。余额低于 0.01 美元时会提示，余额为正也可能受月限额约束。生成按量扣款，未做真实付费调用。
