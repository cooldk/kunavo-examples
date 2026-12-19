# 两份 aimux 都写着 0.8.1，为什么只有一份能找到 Kunavo？

我是 Kunavo 运营者。2026 年 12 月 19 日，[上游 #577](https://github.com/arcships/aimux/pull/577) 把 Kunavo 加进了 Rust 的提供商注册表。此前已发布的 [aimux-providers 0.8.1](https://crates.io/crates/aimux-providers/0.8.1) 没有这项预设，合并后的源码也仍标成 0.8.1。因此，请先查当前项目编译进来的注册表。

已有 aimux-providers 依赖的 Rust 项目，可把 [check_aimux.rs](check_aimux.rs) 放进当前包的 examples 目录。在 macOS 或 Linux 进入该包，使用已有的 Cargo.lock 运行下面两行。

```sh
scratch=$(mktemp -d)
cargo run --locked --example check_aimux --target-dir "$scratch"
```

依赖首次下载需要联网。本地缓存完整时可加 `--offline`。示例只读取注册表里的环境变量名，无需密钥，不发模型请求。

- **absent** 表示当前依赖不带内置预设。可以保留已有自定义连接。更换密钥无法补上缺失的本地提供商。
- **present** 表示名称、地址和密钥变量名与合入的聊天预设相符。输出不会包含密钥值。如需实际调用，请另看[接入说明](https://kunavo.com/docs/quickstart?utm_source=github.com&utm_medium=referral&utm_campaign=aimux_preset_1219)。
- 如果元数据不同，程序以状态码 1 退出。先查本地依赖的定义，再决定如何设置。

我们对比两个源码目录时，共用编译目录的第一次试验曾误报旧版含预设。给两个版本分配不同的临时目录后，检查结果与注册表文件一致。[英文版](README.md)附上在上游源码中复测的命令。示例由 Codex 协助编写及验证，仅核验本地元数据。
