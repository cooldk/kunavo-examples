// Keep the adapter namespace when going from a model picker to exec_chat.
mod fixture;

#[cfg(not(feature = "native"))]
use genai as sdk;
#[cfg(feature = "native")]
use genai_native as sdk;

use sdk::Client;
use sdk::adapter::AdapterKind;
use sdk::chat::ChatRequest;
use sdk::resolver::{AuthData, Endpoint, ProviderConfig};
use std::time::Duration;

#[cfg(not(feature = "native"))]
const ROUTE: (AdapterKind, &str) = (AdapterKind::Custom(1), "genai_1");
#[cfg(feature = "native")]
const ROUTE: (AdapterKind, &str) = (AdapterKind::Kunavo, "kunavo");

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let (kind, namespace) = ROUTE;
    let (server, mocks) = fixture::start().await;
    assert!(server.socket_address().ip().is_loopback());
    let endpoint = Endpoint::from_owned(format!("{}/v1/", server.url()));
    let config =
        ProviderConfig::from_endpoint(endpoint).with_auth(AuthData::from_single("local-only"));
    let http = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(5))
        .build()?;
    let client = Client::builder()
        .with_reqwest(http)
        .append_provider_config(kind, config)
        .build()?;

    let ids = client.all_model_names(kind, ()).await?;
    println!("{kind:?} discovered {ids:?}");
    #[cfg(not(feature = "native"))]
    assert_eq!(
        ids,
        ["nano-banana", "claude-haiku-4-5", "unknown", "gpt-6-sol"]
    );
    #[cfg(feature = "native")]
    assert_eq!(ids, fixture::CHAT_IDS);

    // The generic adapter returns every ID. Pick only known chat models here.
    for wanted in fixture::CHAT_IDS {
        let id = ids.iter().find(|s| *s == wanted).ok_or("missing chat ID")?;
        let default_route = AdapterKind::from_model(id)?;
        assert_ne!(default_route, kind);
        let model = format!("{namespace}::{id}");
        assert_eq!(AdapterKind::from_model(&model)?, kind);
        let reply = client
            .exec_chat(&model, ChatRequest::from_user("ping"), None)
            .await?;
        assert_eq!(reply.model_iden.adapter_kind, kind);
        assert_eq!(reply.first_text(), Some("local reply"));
        println!("Bare {id} selects {default_route:?}. {model} sent model={id}");
    }
    for mock in mocks {
        mock.assert_async().await;
    }
    println!("PASS  1 GET /v1/models and 2 POST /v1/chat/completions on loopback");
    Ok(())
}
