# Kunavo Messages for cc-router

I operate Kunavo and used Codex to prepare this independent, MIT-licensed [provider plugin](https://github.com/finch-xu/cc-router-community/blob/main/docs/provider-api.md). It gives cc-router a native Anthropic Messages endpoint and a wallet lookup. It contains no executable code. Generation uses prepaid credit.

## Before installing

1. Review [the manifest](cc-router-plugin.json) and [the provider descriptor](provider.yaml). In cc-router's Plugins screen, choose **Load from folder** and select this directory. A direct install is independent of the community review queue.
2. Confirm that the only host shown for your key is `api.kunavo.com`, for messages and balance. A regular Kunavo inference key can spend funds. Keep it out of the files, chats and reports. Use a separate limited key in the app.
3. Add a subscription and select Kunavo. Enter the exact ID of a supported Claude model, such as `claude-haiku-4-5`. Automatic discovery is deliberately off because the general catalog also lists GPT and media models. Those IDs cannot be used with this provider's Messages route. Check the [Messages guide](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_messages_0030&utm_content=native) before sending requests.

## Reading the balance

The wallet uses one GET to `/v1/balance` on the same host. The value is `available_usd` in dollars. If the wallet holds $5 and $3.52 is reserved, the available balance is $1.48. The plugin flags amounts below one cent. Key, group and account limits can still prevent a request even with a positive wallet. See the [balance fields](https://kunavo.com/docs/usage#balance).

Compatibility stays marked `untested`. The upstream configuration checker and offline balance-field tests do not exercise the interactive app or a paid completion.

## 中文

由 Kunavo 运营方制作，使用 Codex 辅助测试。插件只包含配置。它把 Claude 模型请求发送到原生 Messages 接口，并在同一域名查询扣除预留后的可用美元余额。安装前请检查清单，确认接收密钥的域名只有 `api.kunavo.com`。请在可信应用中使用单独的限额密钥，不要把真实密钥放入配置文件。

在订阅中手动指定完整 Claude 型号。通用目录还包含 GPT 和媒体模型，插件没有启用全量自动发现。余额低于 0.01 美元时会提示，余额为正也可能受月限额约束。生成按量扣款，未做真实付费调用。
