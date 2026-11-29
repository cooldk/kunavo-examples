# Check whether a repeated request reaches the provider

The [Python example](verify-litellm-redis.py) starts Redis and a counting HTTP server on loopback. An identical request should return the first response ID and leave the upstream call count at one. Changing the prompt should advance it to two. No provider credentials are needed.

Install Python 3.12 and `redis-server`, then run these commands from this directory.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install 'litellm[proxy]==1.111.1' redis
python verify-litellm-redis.py
```

The script prints the response ID, upstream calls and Redis key count for each request. The recorded run used LiteLLM 1.111.1 and Redis 8.6.1. [View the three observations](litellm-redis-2026-11-29.json).
