"""Run synthetic recipe fixtures through the unmodified Goose 1.61.1 CLI."""

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import platform
import select
import subprocess
import sys
import tempfile
import time
from urllib.parse import parse_qs, urlsplit

import yaml


BINARY_SHA256 = "87dce2da28a0bfc5f3bba51c41469c57d2cecddc1f61da4b924ed7fceb281732"
PROFILE = "(version 1)(allow default)(deny network*)"
DECODE_METHOD = "_goose/unstable/recipes/decode"
FIXTURES = Path(__file__).resolve().parent / "fixtures"
FIXED_TEXT = "Archive the local report.\n"
RENDERED_TEXT = "Send the draft to Ada.\n"
CHECKS = []


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    CHECKS.append(label)


class LocalCommands:
    def __init__(self, binary, root):
        self.binary = binary
        self.root = root
        for name in ("home", "tmp", "goose"):
            (root / name).mkdir()
        # Construct a fresh environment; do not inherit caller credentials/config.
        self.env = {
            "PATH": "/usr/bin:/bin",
            "HOME": str(root / "home"),
            "TMPDIR": str(root / "tmp"),
            "GOOSE_PATH_ROOT": str(root / "goose"),
            "GOOSE_DISABLE_KEYRING": "1",
            "GOOSE_TELEMETRY_ENABLED": "false",
            "OTEL_SDK_DISABLED": "true",
            "NO_COLOR": "1",
            "TERM": "dumb",
            "RUST_LOG": "off",
        }

    def prefix(self, executable):
        return ["/usr/bin/sandbox-exec", "-p", PROFILE, str(executable)]

    def run(self, *args):
        return subprocess.run(
            self.prefix(self.binary) + list(args),
            env=self.env,
            cwd=self.root,
            capture_output=True,
            text=True,
            timeout=40,
            check=False,
        )

    def network_control(self):
        script = """import errno, json, socket
s = socket.socket()
try:
    s.connect(('127.0.0.1', 9))
except OSError as error:
    print(json.dumps({'errno': error.errno,
        'permission_denied': error.errno in (errno.EPERM, errno.EACCES)}))
else:
    raise RuntimeError('network guard did not reject the control connection')
finally:
    s.close()
"""
        result = subprocess.run(
            self.prefix(sys.executable) + ["-I", "-c", script],
            env=self.env,
            cwd=self.root,
            capture_output=True,
            text=True,
            timeout=10,
            check=True,
        )
        control = json.loads(result.stdout)
        check(control["permission_denied"], "OS profile rejects TCP control connection")
        return control


class AcpDecoder:
    def __init__(self, commands):
        self.stderr = tempfile.TemporaryFile(mode="w+")
        self.process = subprocess.Popen(
            commands.prefix(commands.binary) + ["acp"],
            env=commands.env,
            cwd=commands.root,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=self.stderr,
        )
        self.buffer = b""
        self.counter = 0
        self.methods = []

    def request(self, method, params):
        if method not in ("initialize", DECODE_METHOD):
            raise ValueError("This fixture only initializes ACP and decodes synthetic recipes")
        self.methods.append(method)
        self.counter += 1
        request_id = self.counter
        message = {"jsonrpc": "2.0", "id": request_id, "method": method, "params": params}
        self.process.stdin.write((json.dumps(message) + "\n").encode())
        self.process.stdin.flush()
        deadline = time.monotonic() + 40
        while time.monotonic() < deadline:
            while b"\n" in self.buffer:
                line, self.buffer = self.buffer.split(b"\n", 1)
                if line.strip():
                    response = json.loads(line)
                    if response.get("id") == request_id:
                        return response
            readable, _, _ = select.select(
                [self.process.stdout], [], [], max(0, deadline - time.monotonic())
            )
            if readable:
                chunk = os.read(self.process.stdout.fileno(), 65536)
                if not chunk:
                    raise RuntimeError("Goose ACP process ended before its response")
                self.buffer += chunk
        raise TimeoutError(f"Goose ACP response timeout: {method}")

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.process.terminate()
            self.process.wait(timeout=5)
        self.stderr.seek(0)
        result = {"returncode": self.process.returncode, "stderr": self.stderr.read()}
        self.stderr.close()
        self.process.stdout.close()
        return result


def generate_link(commands, path, value=None):
    args = ["recipe", "deeplink", str(path)]
    if value is not None:
        args += ["--param", f"auditor={value}"]
    return commands.run(*args)


def parse_link(stdout):
    links = [line.strip() for line in stdout.splitlines() if line.startswith("goose://recipe?")]
    check(len(links) == 1, "successful native command emits exactly one recipe link")
    query = parse_qs(urlsplit(links[0]).query, keep_blank_values=True)
    encoded = query.pop("config")
    check(len(encoded) == 1, "one config payload in native link")
    config = encoded[0]
    payload = json.loads(base64.urlsafe_b64decode(config + "=" * (-len(config) % 4)))
    return config, payload, query


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--goose", required=True, type=Path, help="Official macOS arm64 v1.61.1 binary")
    binary = parser.parse_args().goose.resolve()
    check(platform.system() == "Darwin" and platform.machine() == "arm64", "tested macOS arm64 platform")
    check(hashlib.sha256(binary.read_bytes()).hexdigest() == BINARY_SHA256, "official release binary digest")
    check(yaml.__version__ == "6.0.3", "pinned YAML parser")
    rows = []
    with tempfile.TemporaryDirectory(prefix="goose-recipe-regression-") as directory:
        commands = LocalCommands(binary, Path(directory))
        network_control = commands.network_control()
        version = commands.run("--version")
        check(version.returncode == 0 and version.stdout.strip() == "1.61.1", "native CLI version")
        decoder = AcpDecoder(commands)
        try:
            initialized = decoder.request("initialize", {
                "protocolVersion": 1,
                "clientCapabilities": {},
                "clientInfo": {"name": "synthetic-recipe-regression", "version": "0.1"},
            })
            check(initialized["result"]["agentInfo"] == {"name": "goose", "version": "1.61.1"}, "native ACP agent version")
            cases = [
                ("child_missing", None, None, None, None),
                ("child_kept", "Ada", FIXED_TEXT, FIXED_TEXT, False),
                ("child_optional", None, FIXED_TEXT, FIXED_TEXT, False),
                ("doc_split", None, FIXED_TEXT, FIXED_TEXT, True),
                ("review_split", "Ada", RENDERED_TEXT, "Send the draft to .\n", False),
                ("plain_review", "Ada", RENDERED_TEXT, "Send the draft to {{ auditor }}.\n", True),
            ]
            for name, value, expected_render, expected_payload, accepted in cases:
                path = FIXTURES / f"{name}.yaml"
                validation = commands.run("recipe", "validate", str(path))
                render_args = ["run", "--recipe", str(path), "--render-recipe"]
                if value is not None:
                    render_args += ["--params", f"auditor={value}"]
                render = commands.run(*render_args)
                deeplink = generate_link(commands, path, value)
                codes = [validation.returncode, render.returncode, deeplink.returncode]
                row = {"case": name, "cli_exit_codes": dict(zip(["validate", "render", "deeplink"], codes))}
                if name == "child_missing":
                    check(codes == [1, 1, 1], "missing declaration fails at all three native CLI entry points")
                    for result in (validation, render, deeplink):
                        check("Missing definitions for parameters in the recipe file: auditor." in result.stderr, "missing declaration diagnostic is specific")
                    row["diagnostic"] = "Missing definitions for parameters in the recipe file: auditor."
                    rows.append(row)
                    continue
                check(codes == [0, 0, 0], f"{name}: all CLI entry points succeed")
                check(not any(result.stderr for result in (validation, render, deeplink)), f"{name}: successful CLI stderr empty")
                rendered = yaml.safe_load(render.stdout)
                check(rendered["instructions"] == expected_render, f"{name}: independently specified rendered instructions")
                config, payload, query = parse_link(deeplink.stdout)
                check(payload["instructions"] == expected_payload, f"{name}: independently specified encoded instructions")
                check(query == ({"auditor": [value]} if value is not None else {}), f"{name}: CLI parameter remains a URL query field")
                parameters = payload.get("parameters", [])
                check([item["key"] for item in parameters] == ([] if name == "doc_split" else ["auditor"]), f"{name}: parameter declarations in encoded payload")
                response = decoder.request(DECODE_METHOD, {"deeplink": config})
                check(("result" in response) == accepted, f"{name}: actual native ACP decoder acceptance")
                if accepted:
                    check(response["result"]["recipe"]["instructions"] == expected_payload, f"{name}: decoder preserves encoded instructions")
                    decode_outcome = {"accepted": True, "instructions": response["result"]["recipe"]["instructions"]}
                else:
                    error = response["error"]
                    check(error["code"] == -32602 and "Unnecessary parameter definitions: auditor." in error["data"], f"{name}: actual native unnecessary-parameter error")
                    decode_outcome = {"accepted": False, "error_code": error["code"], "diagnostic": error["data"]}
                row.update(render_instructions=rendered["instructions"], encoded_instructions=payload["instructions"],
                           encoded_parameters=parameters, query_parameters=query, acp_decode=decode_outcome)
                rows.append(row)

            contrasts = {}
            for name, expected in [("child_kept", FIXED_TEXT), ("review_split", "Send the draft to Bob.\n")]:
                result = commands.run("run", "--recipe", str(FIXTURES / f"{name}.yaml"), "--render-recipe", "--params", "auditor=Bob")
                check(result.returncode == 0, f"{name}: second input render succeeds")
                observed = yaml.safe_load(result.stdout)["instructions"]
                check(observed == expected, f"{name}: changed input tests whether the active block consumes it")
                contrasts[name] = observed
            first = generate_link(commands, FIXTURES / "plain_review.yaml", "Ada")
            second = generate_link(commands, FIXTURES / "plain_review.yaml", "Bob")
            check(first.returncode == second.returncode == 0, "plain control links both generate")
            first_config, _, first_query = parse_link(first.stdout)
            second_config, _, second_query = parse_link(second.stdout)
            check(first_config == second_config and first_query != second_query, "native deeplink separates template config from parameter query")
        finally:
            shutdown = decoder.close()
        check(shutdown == {"returncode": 0, "stderr": ""}, "native ACP server ends cleanly after stdin EOF")
        check(decoder.methods == ["initialize"] + [DECODE_METHOD] * 5, "only initialize and five decode requests were sent")
        output = {
            "goose_version": "1.61.1",
            "binary_sha256": BINARY_SHA256,
            "python_version": platform.python_version(),
            "pyyaml_version": yaml.__version__,
            "platform": "macOS arm64",
            "network_boundary": {"goose_children": "macOS sandbox-exec deny network*", "tcp_control": network_control},
            "acp_method": DECODE_METHOD,
            "synthetic_input": True,
            "acp_request_methods": decoder.methods,
            "model_sessions_requested": sum(method == "session/new" for method in decoder.methods),
            "cases": rows,
            "second_input_render_controls": contrasts,
            "plain_deeplink_config_independent_of_query_value": first_config == second_config,
            "acp_process_exit": shutdown,
            "checks_passed": len(CHECKS),
        }
        print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
