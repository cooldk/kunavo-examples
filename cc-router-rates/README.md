# Kunavo Messages rates for cc-router

I operate Kunavo and used Codex to prepare and test this MIT-licensed data-only price table. It estimates costs for [Kunavo Messages](../cc-router-kunavo/) subscriptions. It never contacts a service, asks for a key or changes a route.

## Before relying on an estimate

1. Review [the manifest](cc-router-plugin.json) and [the 14 rates](pricing.json). In the desktop app, use **Load from folder** with this directory. A local install is independent of community review.
2. The provider ID must be `plugin:kunavo-messages`. Only exact upstream model IDs match. This table has no wildcard and cannot apply to another provider.
3. If you use multiple pricing plugins, check the source shown by cc-router. A higher-priority table may win. Move this table above a generic table if you want Kunavo rates for the matching IDs. Verify the source again after changing priority.

Source checked **1 January 2027 UTC** against [Kunavo's public pricing feed](https://kunavo.com/pricing.json). All entries are in USD per million tokens for uncached input, output, cache reads and standard cache writes. They include `claude-sonnet-5-6` and `claude-opus-5-6`. There is no automatic rate refresh. Check for a newer version after prices change.

**Excluded:** Haiku 5.5 changes rates above an input threshold, which this table format cannot express. Another enabled plugin may still show a generic rate for it. GPT and media models are outside this provider's route. There is no separate field for cache retention duration. Other fees, discounts and rounding can change the final amount. Use the provider's usage records for actual charges.

## Check the math

For `claude-haiku-4-5`, assume 1,000 fresh input, 250 output, 500 cache-read and 200 cache-write tokens. The four rates are $0.70, $3.50, $0.07 and $0.875 per million. That gives (700 + 875 + 35 + 175) / 1,000,000 = **$0.001785**. These are explicit counts for a single request, with no additional client activity.

Try [a conversation with or without history](https://cooldk.github.io/kunavo-examples/first-chat/?app=cc-router). Before using a live key, check [the native Messages format](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_rates_2136&utm_content=english). Requests use prepaid credit. This pricing plugin is optional and independent of the provider plugin.

## 简体中文

我是 Kunavo 运营者，使用 Codex 协助制作和测试。桌面端从文件夹加载本目录即可。价格表只对 Kunavo 消息接口的 14 个完整 Claude 型号生效。若安装多张表，请核对价格来源，按需将本表移至通用表前面。

单价来自 2027 年 1 月 1 日公开价格表，未自动联网刷新。Haiku 5.5 采用分档单价，无法用单一费率准确表示，因此没有列入。其他插件仍可能为它显示通用价格。请核对实际用量账单。使用前可查看[消息接口说明](https://kunavo.com/zh/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_rates_2136&utm_content=chinese)。

## 日本語

この料金表は Kunavo Messages 専用です。デスクトップ版でこのフォルダーを読み込み、見積もりの料金ソースを確認してください。対象は Claude 14 モデルです。段階制の Haiku 5.5 は含まれません。2027 年 1 月 1 日の公開単価を使用し、自動更新やキーの取得は行いません。[Messages API の説明](https://kunavo.com/ja/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_rates_2136&utm_content=japanese)もご確認ください。
