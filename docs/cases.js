// Snapshot from sonnet-404/cases.json. Run the regression tests after an SDK change.
const traces = [
  {
    "name": "duplicate version",
    "client": "anthropic",
    "base_url": "https://gateway.invalid/v1",
    "get_path": "/v1/v1/models",
    "get_status": 404,
    "post_path": "/v1/v1/messages",
    "post_status": 404,
    "sent_model": "claude-sonnet-5",
    "in_first_page": null,
    "first_check": "duplicate /v1"
  },
  {
    "name": "missing version",
    "client": "openai",
    "base_url": "https://gateway.invalid",
    "get_path": "/models",
    "get_status": 404,
    "post_path": "/chat/completions",
    "post_status": 404,
    "sent_model": "claude-sonnet-5",
    "in_first_page": null,
    "first_check": "missing /v1"
  },
  {
    "name": "unlisted alias",
    "client": "anthropic",
    "base_url": "https://gateway.invalid",
    "get_path": "/v1/models",
    "get_status": 200,
    "post_path": "/v1/messages",
    "post_status": 404,
    "sent_model": "sonnet",
    "in_first_page": false,
    "first_check": "check exact ID, aliases and pagination"
  },
  {
    "name": "listed, wrong endpoint",
    "client": "openai",
    "base_url": "https://gateway.invalid/v1",
    "get_path": "/v1/models",
    "get_status": 200,
    "post_path": "/v1/chat/completions",
    "post_status": 404,
    "sent_model": "other-protocol-only",
    "in_first_page": true,
    "first_check": "check endpoint support and access"
  },
  {
    "name": "messages baseline",
    "client": "anthropic",
    "base_url": "https://gateway.invalid",
    "get_path": "/v1/models",
    "get_status": 200,
    "post_path": "/v1/messages",
    "post_status": 200,
    "sent_model": "claude-sonnet-5",
    "in_first_page": true,
    "first_check": "success"
  },
  {
    "name": "chat baseline",
    "client": "openai",
    "base_url": "https://gateway.invalid/v1",
    "get_path": "/v1/models",
    "get_status": 200,
    "post_path": "/v1/chat/completions",
    "post_status": 200,
    "sent_model": "claude-sonnet-5",
    "in_first_page": true,
    "first_check": "success"
  }
];
