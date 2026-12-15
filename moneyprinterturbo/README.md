We operate Kunavo and used AI to write and test this example. 我们运营 Kunavo，并使用 AI 辅助编写和验证本示例。

# Kunavo chat in MoneyPrinterTurbo v1.3.12 · 文案与搜索词

[Release source](https://github.com/harry0703/MoneyPrinterTurbo/releases/tag/v1.3.12) · [Kunavo key setup](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=connect_1215&utm_content=mpt_setup#api-keys) · [Model IDs](https://kunavo.com/models)

This release supports a custom OpenAI chat URL for scripts and stock search terms. The steps use its existing OpenAI settings. Video generation and media providers are outside this test. Use a **new private profile** to keep your existing OpenAI settings. From the installed source checkout, launch in a fresh terminal. Choose an unused folder if `.mpt-kunavo` already exists.

此版本可用已有的 OpenAI 设置接入文案和素材检索词功能。这里不涉及视频生成和素材供应商。请使用**新的私有目录**，避免覆盖原有 OpenAI 设置。在已安装依赖的源码根目录打开新终端。如果 `.mpt-kunavo` 已存在，请换一个空目录。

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
| LLM Provider / 大模型提供商 | `llm_provider` | OpenAI (`openai`) |
| Base Url | `openai_base_url` | `https://api.kunavo.com/v1` |
| Model Name / 模型名称 | `openai_model_name` | `claude-haiku-4-5` |
| API Key | `openai_api_key` | Kunavo key only / 仅填写 Kunavo 密钥 |

**Check the URL before entering the key.** A blank URL falls back to OpenAI. Use a full chat model ID to avoid a 404 on shortcuts such as `sonnet`. Use a separate Kunavo key with a small spending limit. The WebUI saves keys in plain text in `config.toml`. Keep that file and key backups private. This profile uses Kunavo for connection tests, scripts, search terms and optional social metadata. These operations send text and may incur charges.

**先核对地址，再填密钥。** 地址留空会回退到 OpenAI。请使用完整聊天模型 ID，`sonnet` 等简称可能返回 404。请使用单独创建且设置小额限额的 Kunavo 密钥。WebUI 会把密钥明文写入 `config.toml`，请勿分享该文件或密钥备份。此配置下，测试连接、生成文案、搜索词和可选的发布信息都会向 Kunavo 发送文本，可能产生费用。

To return to your original profile, stop the app and relaunch as usual in your original terminal. The test profile stays on disk. 要恢复原配置，请停止应用，回到原终端按原方式启动。测试目录仍保留在磁盘上。

## Offline check / 离线验证

Run [the script](check_mpt_1312.py) from the unmodified release root with its Python 3.11 environment. It uses a temporary profile and simulated responses. Live service availability remains unverified. 在原始发布版根目录用其 Python 3.11 环境运行，测试只用临时配置和模拟响应，未验证在线服务可用性。

```sh
python -I -B /path/to/check_mpt_1312.py
```
