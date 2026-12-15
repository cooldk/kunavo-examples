"""Run in a private temporary HOME. Uses only synthetic data."""
import contextlib
import io
import json
import os
from pathlib import Path
import runpy
import tempfile

assert not any(k.startswith(("CLAUDE_MEM_", "OPENAI_COMPAT_")) for k in os.environ)
check = runpy.run_path("check-stage.py")["check"]
base = json.loads(Path("settings.stage.json").read_text())
token = "sk-kn-" + "A" * 40
environment = "OPENAI_COMPAT_API_KEY=" + token + "\n"
passed = 0

def run(case, success=False, mode="staged", fields=None, content=environment,
        raw=None, overrides=None, detail=None):
    with tempfile.TemporaryDirectory() as scratch:
        profile = Path(scratch)
        config = profile / "settings.json"
        credentials = profile / ".env"
        config.write_text(json.dumps({**base, **(fields or {})}) if raw is None else raw)
        credentials.write_text(content)
        for path in (config, credentials):
            path.chmod(0o600)
        if detail:
            detail(profile)
        if overrides:
            os.environ.update(overrides)
        output = io.StringIO()
        try:
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                try:
                    check(mode, str(profile))
                    ok = True
                except (SystemExit, OSError, ValueError, TypeError, OverflowError, RecursionError) as exc:
                    if isinstance(exc, SystemExit):
                        print(exc)
                    ok = False
            assert ok == success, (case, output.getvalue())
            assert token not in output.getvalue() and str(profile) not in output.getvalue()
        finally:
            for name in (overrides or {}):
                del os.environ[name]
        print("PASS", case)
        global passed
        passed += 1


def symlink(profile):
    original = profile / ".env"
    original.unlink()
    original.symlink_to(profile / "settings.json")


run("clean staged sample", True)
run("clean readiness check", True, mode="ready", fields={"CLAUDE_MEM_OBSERVER_ENABLED":"true"})
run("CRLF credential line", True, content=environment.replace("\n", "\r\n"))
run("disabled profile in ready mode", mode="ready")
run("ready with local transcripts on", mode="ready", fields={
    "CLAUDE_MEM_OBSERVER_ENABLED": "true", "CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED": "true"})
run("ready with conversation signals on", mode="ready", fields={
    "CLAUDE_MEM_OBSERVER_ENABLED": "true", "CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED": "true"})
run("before the two new switches", raw=json.dumps({
    k: v for k, v in base.items()
    if k not in ("CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED", "CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED")
}))
run("capture settings overridden by the launcher", overrides={"CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED": "true"})
run("blank key", content="OPENAI_COMPAT_API_KEY=")
run("management credential", content=environment.replace("sk-kn-AAAAA", "sk-kn-mgmt-"))
run("extra credential", content=environment+"OPENAI_COMPAT_API_KEYS=extra\n")
run("duplicate credential", content=environment+environment)
run("wrong variable name", content="CLAUDE_MEM_"+environment)
run("credential in JSON", fields={"CLAUDE_MEM_OPENAI_COMPAT_API_KEY":token})
run("wrong model", fields={"CLAUDE_MEM_OPENAI_COMPAT_MODEL":"sonnet"})
run("unknown endpoint", fields={"CLAUDE_MEM_OPENAI_COMPAT_BASE_URL":"https://example.invalid"})
run("unexpected quota provider", fields={"CLAUDE_MEM_QUOTA_FALLBACK_PROVIDER":"claude"})
run("wrong type on media", fields={"CLAUDE_MEM_MEDIA_CAPTURE_ENABLED":"false"})
run("integer pretending to be false", fields={"CLAUDE_MEM_MEDIA_CAPTURE_ENABLED":0})
run("malformed settings", raw="{" + token)
run("duplicate key", raw='{"CLAUDE_MEM_OBSERVER_ENABLED":"true",'+json.dumps(base)[1:])
run("stale alternate key pool", overrides={"OPENAI_COMPAT_API_KEYS":token})
run("JSON overridden by environment", overrides={"CLAUDE_MEM_OPENAI_COMPAT_MODEL":token})
run("alternate credential file", overrides={"CLAUDE_MEM_ENV_FILE":"profile.env"})
run("unrelated Claude credential", overrides={"ANTHROPIC_API_KEY":token})
run("unrelated metadata ignored", True, detail=lambda d:(d/"anything").touch())
run("unsafe directory permissions", detail=lambda d:d.chmod(0o750))
run("unsafe key file permissions", detail=lambda d:(d/".env").chmod(0o644))
run("credential symlink", detail=symlink)
run("wrapped settings", fields={"env": {"CLAUDE_MEM_PROVIDER":"claude"}})
run("server runtime", fields={"CLAUDE_MEM_RUNTIME":"server"})
run("other data directory", fields={"CLAUDE_MEM_DATA_DIR":"/unexpected"})
run("unrelated seeded setting", True, fields={"CLAUDE_MEM_CONTEXT_OBSERVATIONS": "50"})
run("empty seeded credentials", True, fields={"CLAUDE_MEM_OPENAI_COMPAT_API_KEY": "", "CLAUDE_MEM_OPENAI_COMPAT_API_KEYS": ""})
run("active sync", fields={"CLAUDE_MEM_CLOUD_SYNC_TOKEN":token})
run("secondary key", fields={"CLAUDE_MEM_OPENAI_COMPAT_FALLBACK_API_KEY":token})
print(passed, "checks passed")
