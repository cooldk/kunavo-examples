We operate Kunavo and used AI to build and test this collection.

# Check a chat migration

Import `kunavo-chat-migration.postman_collection.json` into Postman and run the collection, or use Newman.

```sh
newman run kunavo-chat-migration.postman_collection.json --ignore-redirects --no-insecure-file-read
```

If `sonnet` returns 404, copy a full chat ID from the console. It also lists base input and output prices in USD per million tokens. Use `https://api.kunavo.com/v1` as the SDK base URL.

Two anonymous GETs check [prices](https://kunavo.com/pricing.json) and the [OpenAPI description](https://kunavo.com/openapi.json). No key, variables, prompt or paid call is involved. Passing checks do not guarantee model availability or account access.

Tested with Newman 6.2.3. The live catalog changes. A model may appear in the price feed even when unavailable, and caching or long contexts can change a charge. Review the [SDK quickstart](https://kunavo.com/docs/quickstart?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=catalog_client_1215&utm_content=postman) for the separate authenticated step.

## 中文说明

这份集合由 Kunavo 运营团队借助 AI 编写和验证。导入同目录的 JSON，在没有环境变量的情况下运行全部两条请求即可。只读公开报价和接口规范，无需密钥。也可以在这个目录执行上面的 Newman 命令。

如果用 `sonnet` 返回 404，先在控制台核对完整聊天模型 ID，再检查 SDK 基址中的 `/v1` 是否只出现一次。控制台显示标准输入和输出价，单位是美元每百万 token，不含缓存或长上下文调整。测试通过只说明公开资料中的字段符合预期。实际可用性取决于当前账号及服务状态。
