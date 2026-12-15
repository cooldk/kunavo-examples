# Use Kunavo with Claude-Mem’s custom endpoint

This independent guide comes from the Kunavo operator and was prepared with OpenAI Codex. It uses Claude-Mem’s existing [OpenAI-compatible provider](https://docs.claude-mem.ai/usage/openai-compatible-provider) with the `custom` preset. We checked local worker releases [17.4.1](https://github.com/thedotmack/claude-mem/releases/tag/v17.4.1), [17.6.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.6.0), [17.7.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.7.0), [17.8.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.8.0) and [17.9.0](https://github.com/thedotmack/claude-mem/releases/tag/v17.9.0). None includes a named Kunavo preset.

[中文说明](README.zh.md)

## Decide what may leave your computer

[Kunavo’s operator](https://kunavo.com/legal/impressum) is DaoWorks Limited, Hong Kong Business Registration Number **78587872**. You can check the name and number in the [Companies Registry report, page 31, entry 540](https://www.cr.gov.hk/docs/wrpt/RNC063_2025.08.04-2025.08.10.pdf#page=31). A model ID alone cannot tell you which upstream channel handles a request. We have no public channel breakdown to cite here for Claude, GPT or Gemini.

**Read this before enabling capture.** The observer can submit prompts, source code, tool inputs, tool outputs and session history on repeated turns. A single task can generate several billable requests. Kunavo forwards content to upstream providers and may keep prompts and outputs for up to 180 days for troubleshooting and support. Its [privacy policy](https://kunavo.com/legal/privacy) and [terms](https://kunavo.com/legal/terms) currently describe themselves as drafts. The terms allow rerouting through another channel serving the same model. Client fallback settings cannot disable that upstream behavior.

Use only material you are authorized to share under those conditions. If your project requires a particular upstream channel, finalized terms or shorter retention, leave capture off until you can verify those requirements. The sample enables [pattern-based redaction](https://docs.claude-mem.ai/usage/auto-redaction), which can miss sensitive content.

**Upgrading an earlier copy?** In 17.6.0, 17.7.0, 17.8.0 and 17.9.0, enabling ordinary capture also enables local transcript storage and an extra conversation analysis request on eligible turns by default. That request may cost money. Keep both of these settings at `"false"` even during a paid test.

- `CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED` set to `"false"` stops the worker from saving new transcript segments. Existing data remains.
- `CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED` set to `"false"` skips the additional conversation analysis. Ordinary observation and summary requests can still send content and incur charges.

Update the sample and checker together. Check the worker’s launch environment for overrides before enabling capture.

[Reproduce the five settings combinations](turn-check/) with Node 24 and four pinned source files shared by v17.7.0, v17.8.0 and v17.9.0. No running worker or API key is needed.

## Prepare a clean profile with capture off

1. Use a separate test account with a newly installed local worker, no saved sessions, no other provider logins and no cloud sync. Close connected editors and agents. Stop the worker with your installed `claude-mem stop` command. Verify the plugin and worker use the same tested release. Avoid changing a live profile. Disabling capture can discard buffered events and cannot retract a request already in flight.
2. In the default data folder `~/.claude-mem`, merge the fields in [settings.stage.json](settings.stage.json) into a valid, flat `settings.json` using a local JSON editor. Keep each field unique and preserve unrelated preferences. Never replace a working profile or paste a second JSON object after the first. Leave `CLAUDE_MEM_OBSERVER_ENABLED` at the exact string `"false"`. An unreadable file or a typo can restore capture.
3. Confirm the URL is exactly `https://api.kunavo.com/v1`. The worker adds `/chat/completions`. The sample pins `claude-haiku-4-5`. Check the [catalog snapshot](https://kunavo.com/llms.txt) and [pricing](https://kunavo.com/pricing). For a current account-specific check, use an authenticated `GET /v1/models` and require the exact `data[].id` on a row whose `kunavo.endpoint` is `chat`. Stop if unavailable. The worker will attempt an alias such as `sonnet` or a media ID without checking the catalog first.
4. Create one dedicated standard API key in [API keys](https://kunavo.com/app/keys). Keep its monthly limit at **$0** during setup. This pauses the key. Even a rejected request can transmit content, so keep the observer off. A positive [monthly limit](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=catalog_client_1215&utm_content=custom#api-keys) can be exceeded due to concurrent requests, usage data up to a minute old and final charges above estimates.
5. Use [credential.env.example](credential.env.example) for the format of `~/.claude-mem/.env`. In a private editor put the key immediately after the equals sign in the single line `OPENAI_COMPAT_API_KEY=`. Keep it out of the repository, chat, terminal history and settings JSON. Restrict the directory and both files to the owner, for example 0700 and 0600 on Unix. A blank line is an incomplete setup.

## Check the route before the first session

The sample uses provider `openai-compatible`, preset `custom` and quota fallback `off`. It disables host and session model overrides, named profiles, alternate routes, extra field condensation and automatic My Work refresh. Its 1,024-token output setting applies per response in this example. It cannot cap input cost, retries or total spend. Keep the image storage setting as the JSON boolean `false`. A first-run migration in this release can turn the legacy string `"false"` into `"true"` for that setting.

Check the environment of the process that starts the worker, including the IDE or service manager. Avoid dumping credentials to a terminal. Remove conflicting overrides from the test account before continuing.

- `CLAUDE_MEM_*` process settings override JSON, including an empty value. A stale base URL or primary profile can route a key to another host. A source mapping can route a particular editor to another provider.
- For this worker, a populated `CLAUDE_MEM_OPENAI_COMPAT_API_KEY` in the effective settings wins over `OPENAI_COMPAT_API_KEY` in the credential file. Extra `*_API_KEYS` entries can add old keys to the pool. `OPENAI_API_KEY` does not configure this route.
- `CLAUDE_MEM_ENV_FILE` or `CLAUDE_MEM_DATA_DIR` can select different files. Ensure the launcher uses the intended account and paths. Keep test credentials separate from any existing setup.

On macOS or Linux, an optional [offline checker](check-stage.py) compares this exact sample, checks the standard key format and flags environment conflicts in the current shell. Review the script first. Keep the unchanged `settings.stage.json` beside it. In that directory, run the following with the worker stopped.

```sh
python3 -I -S check-stage.py staged "$HOME/.claude-mem"
```

A pass does not authenticate the key, inspect another process, check the queue or verify an account's spend limit. If the check fails, keep the worker stopped. Never delete old settings or sessions to satisfy a check.

## Optional paid test and shutdown

For a test with no paid calls, stop here. For a paid test, first confirm your data-sharing permission, chosen model and budget. With the worker and editors still stopped, set only `CLAUDE_MEM_OBSERVER_ENABLED` to `"true"` in the local settings file. Run the second check.

```sh
python3 -I -S check-stage.py ready "$HOME/.claude-mem"
```

After confirming the settings, approve a small positive limit on that dedicated key. Start the installed worker with `claude-mem start`. Inspect `claude-mem status` and `claude-mem doctor` locally for the expected version, provider, endpoint and model. Stop on any mismatch. Run one synthetic session in an empty project, then close the agent and stop the worker. Inspect the key’s usage and call details before allowing more activity. Set its limit back to $0 or revoke it. Return capture to `"false"` while the worker is stopped. **Never remove the key first from a running setup.**

| Symptom | Action |
| --- | --- |
| Missing key or URL | Keep capture off. Even with quota fallback off, the initial provider selection can choose Claude and use another account if available. |
| Missing model | With a usable URL and key, `CLAUDE_MEM_OPENAI_COMPAT_DEFAULT_MODEL="none"` and both host-model options off, the worker stops before sending. Without these guards it can choose Claude or a session model. |
| 404 for a model | Check the exact chat ID and URL. A recognized model refusal can be remembered in this worker process. Correct the settings and restart before retrying. |
| 402 or a limit reached | Pause and inspect spend. Keep [quota fallback](https://docs.claude-mem.ai/usage/quota-fallback) explicitly `off`. An empty value means Claude. Compatible endpoint fallbacks and extra keys use separate settings. |

We ran 29 checks on each release’s unmodified worker source using synthetic data and intercepted requests. Six additional checks on 17.6.0, 17.7.0, 17.8.0 and 17.9.0 used in-memory SQLite to verify the two new settings. With ordinary capture enabled, the revised sample kept no transcript segments and made no extra analysis request for our test turn. Live authentication, paid inference and end-to-end editor behavior remain unverified. Recheck the behavior after an upgrade.

To reproduce the offline file checks on macOS or Linux, use a clean shell without provider environment variables in a disposable test account. Run `python3 -I -S test-stage.py` in this folder. These 36 checks use temporary files and synthetic values. They do not start Claude-Mem.
