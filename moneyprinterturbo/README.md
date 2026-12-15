We operate Kunavo and used AI to write and test this example. 我们运营 Kunavo，并使用 AI 辅助编写和验证本示例。

# MoneyPrinterTurbo · Which provider should I choose? / 该选哪个服务商？

**Check the LLM provider list first.** Both the [v1.3.13 release](https://github.com/harry0703/MoneyPrinterTurbo/blob/9cd4b27d170ef039b462db7f1d0fd62b705eb193/app/__init__.py) and the [source build we verified](https://github.com/harry0703/MoneyPrinterTurbo/blob/7d1759dade5bf68473be3c5f03d3980e24cbd26b/app/__init__.py) report `1.3.13`. Only the second contains [the Kunavo preset](https://github.com/harry0703/MoneyPrinterTurbo/blob/7d1759dade5bf68473be3c5f03d3980e24cbd26b/app/providers/llm/definitions/kunavo.py). [Compare both setups locally](https://cooldk.github.io/kunavo-examples/connect/?preset=native#mpt) without entering a key.

**先看大模型提供商列表。** v1.3.13 正式版和本次验证的源码都显示 1.3.13。源码已合入 Kunavo 预设。可用[中文对照工具](https://cooldk.github.io/kunavo-examples/connect/?lang=zh&preset=native#mpt)查看两种配置，全程无需密钥。

## Native

**If Kunavo appears** in Settings → LLM Settings, use its own fields. This covers script and search term generation. Video generation uses separate settings. The connection test can send a paid text request even before you activate the provider. Use a dedicated low-limit key, keep the private profile on your machine and never post its `config.toml`. It stores both keys in plain text.

1. Open **Kunavo**. In a new profile, leave its URL and model blank to select `https://api.kunavo.com/v1` and `claude-haiku-4-5`. Check for saved overrides before entering your [Kunavo key](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=mpt_preset_1215&utm_content=setup#api-keys) in the Kunavo panel.
2. Click **Use this provider** if shown. Check `llm_provider = "kunavo"` under `[app]`. A connection test alone leaves the active provider unchanged.
3. To return to OpenAI, choose **OpenAI API** and activate it. The preset has separate fields for the two keys, models and base URLs. Changing the active provider leaves both keys on disk.

**如果列表有 Kunavo**，请在“设置 → 大模型设置”打开 Kunavo 面板。此设置仅涉及文案、搜索词等文本，视频生成需另行设置。测试连接也可能产生费用。请使用设置小额限额的专用密钥，妥善保管配置文件，两套密钥都会明文保存在 `config.toml` 中。

1. 新配置中将 Kunavo 的地址和模型留空，默认使用 `https://api.kunavo.com/v1` 和 `claude-haiku-4-5`。已有配置请先检查地址和模型有无覆盖，再填 Kunavo 专用密钥。
2. 如显示“设为当前服务商”，请点击。确认 `[app]` 下的 `llm_provider = "kunavo"`。测试连接不会切换实际使用的服务商。
3. 切回时选中并启用 **OpenAI API**。两套密钥、地址和模型分别保存，切换后密钥仍在本机。

## If Kunavo is missing / 如果列表没有 Kunavo


[v1.3.13](https://github.com/harry0703/MoneyPrinterTurbo/releases/tag/v1.3.13) · [v1.3.12](https://github.com/harry0703/MoneyPrinterTurbo/releases/tag/v1.3.12) · [Kunavo key setup](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=connect_1215&utm_content=mpt_setup#api-keys) · [Model IDs](https://kunavo.com/models)

Both releases support a custom OpenAI chat URL for scripts and stock search terms. The steps use the existing OpenAI settings. Video generation and media providers are outside this test. Use a **new private profile** to keep your existing OpenAI settings. From the installed source checkout, launch in a fresh terminal. Choose an unused folder if `.mpt-kunavo` already exists.

这两个版本都可用已有的 OpenAI 设置接入文案和素材检索词功能。这里不涉及视频生成和素材供应商。请使用**新的私有目录**，避免覆盖原有 OpenAI 设置。在已安装依赖的源码根目录打开新终端。如果 `.mpt-kunavo` 已存在，请换一个空目录。

**macOS / Linux**

```sh
MPT_HOME="$HOME/.mpt-kunavo" MPT_WEBUI_HOST=127.0.0.1 sh webui.sh
```

**Windows PowerShell**

```powershell
$env:MPT_HOME = Join-Path $HOME '.mpt-kunavo'
$env:MPT_WEBUI_HOST = '127.0.0.1'
.\webui.bat
```

In **Settings → LLM Settings**, enter these values in order. 在**设置 → 大模型设置**中按顺序填写。

| WebUI | `[app]` field | Value / 值 |
| --- | --- | --- |
| LLM Provider / 大模型提供商 | `llm_provider` | OpenAI API (v1.3.13) / OpenAI (v1.3.12) |
| Base URL | `openai_base_url` | `https://api.kunavo.com/v1` |
| Model Name / 模型名称 | `openai_model_name` | `claude-haiku-4-5` |
| API Key | `openai_api_key` | Kunavo key only / 仅填写 Kunavo 密钥 |

**In v1.3.13, click “Use this provider” if shown.** Browsing OpenAI API and even passing “Test Model Connection” can leave Moonshot active in a fresh profile. Before generating text, confirm that `[app]` has `llm_provider = "openai"` in the private profile’s `config.toml`. [How the test selects its route](https://github.com/harry0703/MoneyPrinterTurbo/blob/9cd4b27d170ef039b462db7f1d0fd62b705eb193/webui/settings/llm_panel.py#L410-L422) · [How activation saves it](https://github.com/harry0703/MoneyPrinterTurbo/blob/9cd4b27d170ef039b462db7f1d0fd62b705eb193/webui/settings/navigation.py#L149-L176)

**v1.3.13 如显示“设为当前服务商”，请点击。** 新配置默认使用 Moonshot。仅打开 OpenAI API 或成功执行“测试模型连接”，都不会切换实际生成文案的服务商。生成前请在本机核对私有目录的 `config.toml`，确认 `[app]` 下已有 `llm_provider = "openai"`。

**Check the URL before entering the key.** A blank URL falls back to OpenAI. Use a full chat model ID to avoid a 404 on shortcuts such as `sonnet`. Use a separate Kunavo key with a small spending limit. The WebUI saves keys in plain text in `config.toml`. Keep that file and key backups private. This profile uses Kunavo for connection tests, scripts, search terms and optional social metadata. These operations send text and may incur charges.

**先核对地址，再填密钥。** 地址留空会回退到 OpenAI。请使用完整聊天模型 ID，`sonnet` 等简称可能返回 404。请使用单独创建且设置小额限额的 Kunavo 密钥。WebUI 会把密钥明文写入 `config.toml`，请勿分享该文件或密钥备份。此配置下，测试连接、生成文案、搜索词和可选的发布信息都会向 Kunavo 发送文本，可能产生费用。

To return to your original profile, stop the app and relaunch as usual in your original terminal. The test profile stays on disk. 要恢复原配置，请停止应用，回到原终端按原方式启动。测试目录仍保留在磁盘上。

## Offline check / 离线验证

The [same script](check_mpt_1312.py) checks both releases and [source build 7d1759d](https://github.com/harry0703/MoneyPrinterTurbo/tree/7d1759dade5bf68473be3c5f03d3980e24cbd26b). It keeps the original filename for existing links. On the source build it also verifies that a missing Kunavo key stops the request even when an OpenAI key exists, then switches back and checks that the original OpenAI values survived. On v1.3.13 it exercises the browse and activation callbacks with simulated UI state. Run it from the unmodified release root with its Python 3.11 environment. It uses a temporary profile and simulated responses. Live service availability remains unverified. 两个发布版和上方指定源码共用同一个脚本。源码另验证缺少 Kunavo 密钥时不会借用 OpenAI 密钥，以及切回后原配置是否保留。v1.3.13 另用模拟界面状态验证浏览和启用操作。请在原始发布版根目录用其 Python 3.11 环境运行，测试只用临时配置和模拟响应，未验证在线服务可用性。

```sh
python -I -B /path/to/check_mpt_1312.py
```
