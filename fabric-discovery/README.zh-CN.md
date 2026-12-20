# Fabric 能列出模型，为什么有些型号不见了？

[English](README.md) · 我们是 Kunavo 的运营团队，使用 Codex 辅助编写并测试。

Fabric v1.4.620 已经包含 Kunavo。它会[按每条记录的用途筛选](https://github.com/danielmiessler/Fabric/blob/v1.4.620/internal/plugins/ai/openai_compatible/providers_config.go#L113-L131)，只有 `kunavo.endpoint` 等于 `chat` 的模型才会进入列表。图片、音频、视频型号以及缺少该字段的条目都会被略过。

## 在本机复测

从 [Fabric 正式版](https://github.com/danielmiessler/Fabric/releases/tag/v1.4.620) 获取并校验 `fabric_Darwin_arm64.tar.gz`，解压后把可执行文件路径传给脚本。需要 Apple 芯片的 Mac、Python 3.11 以上版本和系统提供的 `sandbox-exec`。下面两条命令可在本目录运行。

```sh
python3 -m unittest -q
python3 check.py /path/to/extracted/fabric
```

脚本会核对可执行文件摘要，使用临时配置、占位密钥和本地模拟服务。第一步在六个虚构型号中列出两个聊天型号。第二步单独测试一轮对话，先收到 `GET /v1/models`，再收到 `POST /v1/chat/completions`，模型字段为 `fixture-alpha`，固定回复为 `SYNTHETIC_OK`。不用购买服务或填写真实密钥。

另一次测试把 2026 年 12 月 20 日公开报价数据中的 47 个型号和用途放入模拟列表，实际列出的 23 项与聊天型号逐项匹配。未验证真实服务的可用性或模型质量。

## 换成自己的配置时

先确认 `fabric --version`。若通过代理访问，检查代理有没有移除模型用途字段。真实调用用 `--vendor Kunavo` 指定服务商，`--model` 只填模型 ID。模型列表成功不代表对话也会成功。连接前先核对[请求格式与密钥用法](https://kunavo.com/zh/docs/quickstart?utm_source=github.com&utm_medium=referral&utm_campaign=fabric_release_2310&utm_content=zh)，真实推理可能产生费用。
