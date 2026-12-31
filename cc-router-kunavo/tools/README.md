# Which model does Test connection send?

[简体中文](README.zh-CN.md)

I operate Kunavo and used Codex to build and check this standalone Node.js example. It previews a saved **cc-router v7.3.0 API-key Messages subscription**. It does not read the app, accept a key, send a request or change a subscription. The actual app sends a short prompt and can use paid credit.

## Check the saved slot

In [SubscriptionEdit](https://github.com/finch-xu/cc-router/blob/v7.3.0/src/routes/SubscriptionEdit.tsx#L279-L287), the test sends the subscription ID. The [backend](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/commands/subscriptions.rs#L868-L904) reads the saved subscription. Edits still in the form do not go into this request.

Use Node.js 22 or later in this directory. No installation is needed. Copy only public model IDs, never credentials, account files or real logs.

```sh
node probe.mjs --sonnet claude-sonnet-4-6 --haiku claude-haiku-4-5
```

The result names `sonnet` and `claude-sonnet-4-6`. The test checks Sonnet, Haiku and Opus in that order. Specifying Haiku first on the command line produces the same result. Fable and the fallback slot are skipped. This predicts a connection test only. Ordinary chat routing can differ.

## Check a time rule

```sh
node probe.mjs --rule sonnet=7@22:00-02:00=claude-opus-4-8 --at 1@12:00 --haiku claude-haiku-4-5
```

At local noon on Monday the Sunday night rule is **inactive**. The preview still returns `claude-opus-4-8` with reason `first-rule-outside-window`. For the Sonnet slot there is no active rule and no saved default. The probe tries its first rule **before** checking the next slot. Add `--sonnet claude-sonnet-4-6` to the same example and the default wins. Change noon to `1@01:30` and the rule is active.

- Repeat `--rule` in saved order. Syntax is `slot=days@start-end=ID`. Weekdays run from 1 (Monday) through 7. Use commas for multiple days. Times start on the hour or half hour. The end is exclusive and may be 24:00. Use the local clock of the machine running cc-router.
- When no tested slot yields a model, pass each matching custom route as `--route NAME=ID`. Supply only the first occurrence of this subscription in each route and omit routes without an explicit override there. The smallest ASCII route name with an override wins. If none qualifies, pass the subscription's first example as `--example ID`. The tool cannot infer a missing input.
- The `--fable` flag lets you check that this slot has no effect on the probe. Names and IDs here support a restricted ASCII subset. This preview excludes System One, OAuth, effort rewriting and any health state changes following a real probe.

## Optional Kunavo catalog check

Download the [public pricing JSON](https://kunavo.com/pricing.json) separately. Use the saved file locally.

```sh
node probe.mjs --example claude-haiku-4-5 --prices < pricing.json
node --test probe.test.mjs
```

The first example stored by Kunavo Messages 1.0.0 is `claude-haiku-4-5`. The tool looks for an exact ID with the Claude prefix, Anthropic vendor and chat endpoint. A match is only a candidate. Account access and routing can vary. An ID missing from the file may be an alias or a recent change. Verify the [Messages request format](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=cc_show_1839&utm_content=manual_model) before a live request.

On 31 December 2026, the preview matched the model and slot selected by the tagged [Rust selector](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/subscription/ping.rs#L464-L516) and [schedule functions](https://github.com/finch-xu/cc-router/blob/v7.3.0/src-tauri/src/subscription/schedule.rs#L122-L164) in 3,456 synthetic combinations. We compiled the selection functions with in-memory stand-ins for app state. We did not run the desktop app or make a paid call.
