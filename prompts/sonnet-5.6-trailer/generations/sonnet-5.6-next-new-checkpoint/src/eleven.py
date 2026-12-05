"""Tiny ElevenLabs client. The API key is read at runtime and never written anywhere.

Lookup order: $ELEVENLABS_API_KEY, then the file named by $ELEVENLABS_ENV,
then ../elevenlabs.env next to the project folder.
"""
import os
from pathlib import Path

import requests

BASE = "https://api.elevenlabs.io"
ROOT = Path(__file__).resolve().parent.parent


def _key() -> str:
    if os.environ.get("ELEVENLABS_API_KEY"):
        return os.environ["ELEVENLABS_API_KEY"]
    env = Path(os.environ.get("ELEVENLABS_ENV", ROOT.parent / "elevenlabs.env"))
    for line in env.read_text(encoding="utf-8-sig").splitlines():
        name, sep, value = line.partition("=")
        if sep and name.strip().removeprefix("export ").strip() == "ELEVENLABS_API_KEY":
            return value.strip().strip('"').strip("'")
    raise SystemExit("ELEVENLABS_API_KEY not found")


def call(method: str, path: str, **kw) -> requests.Response:
    headers = {"xi-api-key": _key()}
    r = requests.request(method, BASE + path, headers=headers, timeout=180, **kw)
    if r.status_code >= 400:
        # Body only: request headers carry the key and must not be echoed.
        raise RuntimeError(f"ElevenLabs {path} -> {r.status_code}: {r.text[:600]}")
    return r
