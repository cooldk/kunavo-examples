"""Read-only preset checks for two code search clients. No model calls."""

import argparse
import ast
import sys
from importlib import metadata
from pathlib import Path

ENDPOINT = "https://api.kunavo.com/v1"
PROVIDER = "kunavo"


def assignments(path):
    """Inspect syntax without importing ChunkHound or loading its configuration."""
    tree = ast.parse(path.read_bytes())
    values = {}
    for node in tree.body:
        if isinstance(node, ast.AnnAssign):
            targets = [node.target]
        elif isinstance(node, ast.Assign):
            targets = node.targets
        else:
            continue
        for name in targets:
            if isinstance(name, ast.Name):
                values[name.id] = node.value
    return values


def chunkhound(root):
    config = root / "chunkhound" / "core" / "config"
    llm = assignments(config / "llm_config.py")
    registry = assignments(config / "provider_registry.py")
    literal = llm["LLMProviderLiteral"]
    choices = llm["CLI_PROVIDER_CHOICES"]
    specs = registry["OPENAI_COMPATIBLE_PROVIDERS"]
    if not (isinstance(literal, ast.Subscript)
            and isinstance(literal.slice, ast.Tuple)
            and isinstance(choices, (ast.Tuple, ast.List))
            and isinstance(specs, ast.Dict)):
        return "unknown"
    groups = (literal.slice.elts, choices.elts, specs.keys)
    if not all(isinstance(x, ast.Constant) and isinstance(x.value, str)
               for group in groups for x in group):
        return "unknown"
    names = [[x.value for x in group] for group in groups]
    if not all("deepseek" in group for group in names):
        return "unknown"
    if all(PROVIDER not in group for group in names):
        return "missing"
    if any(group.count(PROVIDER) != 1 for group in names):
        return "unknown"
    spec = specs.values[names[2].index(PROVIDER)]
    if not isinstance(spec, ast.Call):
        return "unknown"
    opts = {item.arg: item.value.value for item in spec.keywords
            if isinstance(item.value, ast.Constant)}
    if opts.get("name") != PROVIDER or opts.get("default_base_url") != ENDPOINT:
        return "unknown"
    return "present"


def gortex(lines):
    """Read a local pipe, discard every other field, never echo input."""
    expected = {
        "name": PROVIDER, "base_url": ENDPOINT,
        "model": "claude-haiku-4-5", "api_key_env": "KUNAVO_API_KEY",
        "schema_mode": "prompt", "prompt_profile": "frontier",
    }
    fields = {}
    for line in lines:
        name, sep, value = line.partition(":")
        if sep and (name == "source" or name in expected):
            if name in fields:
                return "unknown"
            fields[name] = value.strip()
    if fields.get("name") != PROVIDER:
        return "unknown"
    source = fields.pop("source", "")
    if source.startswith("custom provider"):
        return "custom"
    if source.startswith("gateway preset (built in") and fields == expected:
        return "present"
    return "unknown"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="client", required=True)
    ch = commands.add_parser("chunkhound", help="inspect Python package files")
    ch.add_argument("--root", type=Path, help="source root containing chunkhound/")
    commands.add_parser("gortex", help="pipe in gortex provider show kunavo")
    args = parser.parse_args()
    try:
        if args.client == "chunkhound":
            root = args.root or metadata.distribution("chunkhound").locate_file("")
            result = chunkhound(Path(root))
        else:
            if sys.stdin.isatty():
                parser.error("Pipe in gortex provider show kunavo. Do not paste keys.")
            result = gortex(sys.stdin)
    except (OSError, UnicodeError, SyntaxError, ValueError, KeyError,
            metadata.PackageNotFoundError):
        result = "unknown"
    message = {
        "present": "Bundled Kunavo entry found. Check local overrides before use.",
        "missing": "This ChunkHound source lacks the named Kunavo provider.",
        "custom": "Gortex selected a custom entry. Verify its destination privately.",
        "unknown": "Could not verify the preset. Check the installation and format.",
    }
    print(result + " - " + message[result])
    return {"present": 0, "missing": 1, "custom": 1, "unknown": 2}[result]


if __name__ == "__main__":
    raise SystemExit(main())
