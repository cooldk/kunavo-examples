export default {
  "currency": "USD",
  "url": "https://kunavo.com/pricing.json",
  "retrieved": "2026-12-15 +08:00",
  "source_sha256": "836d3e4bbca4edb264d843077764a50b678812ee8053829cb719cfbc2fae238b",
  "models": [
    {
      "id": "claude-sonnet-5",
      "endpoint": "chat",
      "pricing": {
        "unit": "per_1m_tokens",
        "input": 1.4,
        "output": 7,
        "cache_read": 0.14,
        "cache_write": 1.75,
        "long_context": null,
        "per_unit": null,
        "tiers": null,
        "duration_seconds": null
      }
    },
    {
      "id": "claude-haiku-5-5",
      "endpoint": "chat",
      "pricing": {
        "unit": "per_1m_tokens",
        "input": 0.07,
        "output": 0.35,
        "cache_read": 0.007,
        "cache_write": 0.0875,
        "long_context": {
          "above_input_tokens": 100000,
          "input": 0.35,
          "output": 1.75,
          "cache_read": 0.035,
          "cache_write": 0.4375
        },
        "per_unit": null,
        "tiers": null,
        "duration_seconds": null
      }
    },
    {
      "id": "gpt-6-luna",
      "endpoint": "chat",
      "pricing": {
        "unit": "per_1m_tokens",
        "input": 0.04,
        "output": 0.2,
        "cache_read": 0.004,
        "cache_write": 0.05,
        "long_context": {
          "above_input_tokens": 272000,
          "input": 0.08,
          "output": 0.3,
          "cache_read": 0.008,
          "cache_write": 0.1
        },
        "per_unit": null,
        "tiers": null,
        "duration_seconds": null
      }
    }
  ]
}
