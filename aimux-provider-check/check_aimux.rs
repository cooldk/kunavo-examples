// Inspect the local aimux-providers registry without reading an API key or sending a request.
use aimux_providers::{provider_api_key_env, provider_default_base_url, provider_names};

fn main() {
    let present = provider_names().contains(&"kunavo");
    let url = provider_default_base_url("kunavo");
    let key_name = provider_api_key_env("kunavo");

    match (present, url, key_name) {
        (false, None, None) => println!("kunavo: absent"),
        (true, Some("https://api.kunavo.com/v1"), Some("KUNAVO_API_KEY")) => {
            println!("kunavo: present (https://api.kunavo.com/v1, KUNAVO_API_KEY)")
        }
        _ => {
            eprintln!("Kunavo metadata differs from the tested preset. Inspect your registry.");
            std::process::exit(1);
        }
    }
}
