use mockito::{Matcher, Mock, Server, ServerGuard};
use serde_json::json;

pub const CHAT_IDS: [&str; 2] = ["claude-haiku-4-5", "gpt-6-sol"];

pub async fn start() -> (ServerGuard, Vec<Mock>) {
    let mut server = Server::new_async().await;
    let catalog = json!({"object": "list", "data": [
        {"id": "nano-banana", "kunavo": {"endpoint": "image"}},
        {"id": "claude-haiku-4-5", "kunavo": {"endpoint": "chat"}},
        {"id": "unknown"},
        {"id": "gpt-6-sol", "kunavo": {"endpoint": "chat"}}
    ]});
    let list = server
        .mock("GET", "/v1/models")
        .match_header("authorization", "Bearer local-only")
        .with_header("content-type", "application/json")
        .with_body(catalog.to_string())
        .expect(1)
        .create_async()
        .await;

    let mut mocks = vec![list];
    for id in CHAT_IDS {
        let request = json!({
            "model": id,
            "stream": false,
            "messages": [{"role": "user", "content": "ping"}]
        });
        let response = json!({
            "id": "local", "object": "chat.completion", "model": id,
            "choices": [{"index": 0, "finish_reason": "stop",
                "message": {"role": "assistant", "content": "local reply"}}]
        });
        let chat = server
            .mock("POST", "/v1/chat/completions")
            .match_header("authorization", "Bearer local-only")
            .match_body(Matcher::PartialJson(request))
            .with_header("content-type", "application/json")
            .with_body(response.to_string())
            .expect(1)
            .create_async()
            .await;
        mocks.push(chat);
    }
    (server, mocks)
}
