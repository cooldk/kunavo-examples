"""Observe MLflow prompt alias cache behavior across isolated local processes."""
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import tempfile

NAME = "local_alias_fixture"
ALIAS_URI = f"prompts:/{NAME}@production"
PINNED_URI = f"prompts:/{NAME}/1"
TEMPLATES = {1: "Version 1: {{item}}", 2: "Version 2: {{item}}"}
TTL = 3600  # Explicit fixture choice; no TTL expiry or default-TTL claim.

def worker():
    import socket
    attempts = []
    def deny_connection(*args, **kwargs):
        attempts.append("Python socket connection attempted")
        raise RuntimeError("No socket connections are allowed in this local fixture")
    socket.socket.connect = deny_connection
    socket.socket.connect_ex = deny_connection
    socket.create_connection = deny_connection
    # Guard precedes third-party imports, but is not an OS network sandbox.
    import importlib.metadata as metadata
    from mlflow import MlflowClient
    from mlflow.telemetry import get_telemetry_client

    client = MlflowClient(tracking_uri=os.environ["MLFLOW_TRACKING_URI"],
                          registry_uri=os.environ["MLFLOW_REGISTRY_URI"])
    for line in sys.stdin:
        command = json.loads(line)
        action = command["action"]
        if action == "initialize":
            versions = [client.register_prompt(NAME, template=template).version
                        for template in TEMPLATES.values()]
            client.set_prompt_alias(NAME, "production", 1)
            result = {"versions": versions}
        elif action == "set_alias":
            client.set_prompt_alias(NAME, "production", command["version"])
            result = {"set_version": command["version"]}
        elif action == "load":
            prompt = client.load_prompt(command.get("uri", ALIAS_URI),
                                        cache_ttl_seconds=command.get("ttl", TTL))
            result = {"version": prompt.version, "template": prompt.template}
        elif action == "info":
            result = {"pid": os.getpid(), "guarded_socket_attempts": len(attempts),
                      "telemetry_disabled": get_telemetry_client() is None,
                      "versions": {name: metadata.version(name) for name in
                                   ("mlflow-skinny", "sqlalchemy", "alembic")}}
        elif action == "stop":
            return
        else:
            raise ValueError("Unknown fixture action")
        print(json.dumps(result), flush=True)

class Worker:
    def __init__(self, cwd, uri):
        env = {key: os.environ[key] for key in ("PATH", "TMPDIR", "LANG") if key in os.environ}
        env.update({"MLFLOW_TRACKING_URI": uri, "MLFLOW_REGISTRY_URI": uri,
                    "MLFLOW_DISABLE_TELEMETRY": "true", "DO_NOT_TRACK": "true",
                    "MLFLOW_DISABLE_AGENT_HINT": "true", "MLFLOW_LOGGING_LEVEL": "ERROR"})
        self.process = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), "--worker"],
                                        cwd=cwd, env=env, text=True, stdin=subprocess.PIPE,
                                        stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=1)
    def ask(self, **command):
        self.process.stdin.write(json.dumps(command) + "\n")
        self.process.stdin.flush()
        ready, _, _ = select.select([self.process.stdout], [], [], 30)
        if not ready:
            raise TimeoutError("Local MLflow fixture worker did not respond within 30 seconds")
        line = self.process.stdout.readline()
        if not line:
            raise RuntimeError("Local worker stopped unexpectedly: " + self.process.stderr.read())
        return json.loads(line)
    def close(self):
        if self.process.poll() is None:
            self.process.stdin.write('{"action":"stop"}\n')
            self.process.stdin.flush()
            try:
                self.process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=10)
                raise RuntimeError("Local worker required forced shutdown")
        stderr = self.process.stderr.read()
        if self.process.returncode or stderr:
            raise RuntimeError(f"Local worker exit={self.process.returncode}: {stderr}")

checks = []
def check(condition, description):
    if not condition:
        raise AssertionError(description)
    checks.append(description)

def main():
    rows = []
    workers = []
    with tempfile.TemporaryDirectory(prefix="mlflow-prompt-alias-fixture-") as directory:
        uri = "sqlite:///" + str(Path(directory) / "registry.db")
        try:
            # A and B are distinct interpreters, not two clients sharing a singleton.
            a = Worker(directory, uri); workers.append(a)
            initialized = a.ask(action="initialize")
            check(initialized["versions"] == [1, 2], "fresh local registry has versions 1 and 2")
            b = Worker(directory, uri); workers.append(b)
            def record(label, process, expected, **request):
                observed = process.ask(action="load", **request)
                check(observed["version"] == expected, label + ": version")
                check(observed["template"] == TEMPLATES[expected], label + ": template")
                rows.append({"step": label, "version": observed["version"], "template": observed["template"]})
            record("A warms alias cache", a, 1)
            changed = b.ask(action="set_alias", version=2)
            check(changed["set_version"] == 2, "B completed external alias update")
            record("A loads cached alias after B update", a, 1)
            record("A bypasses cache once (ttl=0)", a, 2, ttl=0)
            record("A uses cached alias again", a, 1)
            c = Worker(directory, uri); workers.append(c)
            record("Fresh process C loads alias", c, 2)
            record("A loads explicit version 1", a, 1, uri=PINNED_URI)
            # Control: the same public mutator called locally invalidates A's cache.
            a.ask(action="set_alias", version=2)
            record("A sets alias locally, then loads it", a, 2)
            info = [w.ask(action="info") for w in workers]
            check(len({item["pid"] for item in info}) == 3, "three independent interpreter processes")
            for index, item in enumerate(info):
                check(item["guarded_socket_attempts"] == 0, f"worker {index}: no guarded socket attempts")
                check(item["telemetry_disabled"], f"worker {index}: telemetry is disabled")
            check(Path(directory, "registry.db").is_file(), "real local SQLite registry created")
            versions = info[0]["versions"]
        finally:
            for process in reversed(workers):
                process.close()
    print(json.dumps({"python": sys.version.split()[0], "versions": versions,
                      "cache_ttl_seconds": TTL, "independent_processes": 3,
                      "registry": "temporary local SQLite; no HTTP server",
                      "prompt_content": "two synthetic templates; no model invoked",
                      "observations": rows, "checks_passed": len(checks),
                      "guarded_socket_attempts": 0, "telemetry_disabled_in_all_workers": True,
                      "boundary": "public MLflow client APIs; sequential local process coordination; no TTL-expiry or distributed-server test"}, indent=2))

if __name__ == "__main__":
    if sys.argv[1:] == ["--worker"]:
        worker()
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("Run without arguments")
