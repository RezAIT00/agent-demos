"""One-shot run of the demo-taj PROMPT.md on amazon/ergo-1.0 via OpenRouter (streaming, no tools).

OpenRouter's only Ergo endpoint (Amazon Bedrock) has no tool support, so the model cannot act as an
agent. It gets the identical prompt text and answers in one reply; files are extracted afterwards.
The OpenRouter key is read from OpenCode's credential store in memory and only sent to openrouter.ai.
"""
import json, os, sqlite3, sys, time, urllib.request

PROMPT = os.path.expanduser(r"~\agent-skills\skills\demo-taj\PROMPT.md")
OUT = sys.argv[1]
EFFORT = sys.argv[2] if len(sys.argv) > 2 else "xhigh"
SYSTEM = ("You have no tools in this session: you cannot create files, run commands, open a browser or "
          "look at images. The operator will save the files you write into the folder and then render "
          "taj.mp4, the stills and the ffprobe stats from your taj.html with the capture method the task "
          "describes, so do not stop or ask: build the work now in this one reply. Output the complete "
          "taj.html (and NOTES.md and a capture script if you like), each file in its own fenced code block "
          "with the file name on the line just before the block. Never abbreviate or leave placeholders.")

os.makedirs(OUT, exist_ok=True)
prompt = open(PROMPT, encoding="utf-8").read().replace("{{FOLDER}}", OUT)

db = sqlite3.connect("file:" + os.path.expanduser(r"~\.local\share\opencode\opencode.db") + "?mode=ro", uri=True)
key = json.loads(db.execute("select value from credential where integration_id='openrouter' and active=1").fetchone()[0])["key"]
db.close()

body = {
    "model": "amazon/ergo-1.0",
    "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
    "reasoning": {"effort": EFFORT},
    "max_tokens": 131072,
    "stream": True,
    "usage": {"include": True},
}
req = urllib.request.Request(
    "https://openrouter.ai/api/v1/chat/completions",
    data=json.dumps(body).encode(),
    headers={"Authorization": "Bearer " + key, "Content-Type": "application/json", "X-Title": "demo-taj oneshot"},
)
del key

t0 = time.time()
content, reasoning, usage, meta, first_tok = [], [], None, {}, None
log = open(os.path.join(OUT, "ergo-stream.log"), "w", encoding="utf-8")
with urllib.request.urlopen(req, timeout=3600) as r:
    for raw in r:
        line = raw.decode("utf-8", "replace").strip()
        if not line.startswith("data:"):
            continue
        data = line[5:].strip()
        if data == "[DONE]":
            break
        try:
            ev = json.loads(data)
        except Exception:
            continue
        if "error" in ev:
            log.write("ERROR " + json.dumps(ev["error"]) + "\n"); log.flush()
            meta["error"] = ev["error"]
        for k in ("id", "model", "provider"):
            if k in ev: meta[k] = ev[k]
        if ev.get("usage"): usage = ev["usage"]
        for ch in ev.get("choices", []):
            d = ch.get("delta", {}) or {}
            if d.get("reasoning"): reasoning.append(d["reasoning"])
            if d.get("content"):
                if first_tok is None: first_tok = time.time() - t0
                content.append(d["content"])
            if ch.get("finish_reason"): meta["finish_reason"] = ch["finish_reason"]
        n = sum(len(c) for c in content)
        log.write(f"{time.time()-t0:7.1f}s content_chars={n} reasoning_chars={sum(len(x) for x in reasoning)}\n"); log.flush()

elapsed = time.time() - t0
open(os.path.join(OUT, "ergo-response.md"), "w", encoding="utf-8").write("".join(content))
open(os.path.join(OUT, "ergo-reasoning.txt"), "w", encoding="utf-8").write("".join(reasoning))
meta.update({"effort": EFFORT, "elapsed_s": round(elapsed, 1), "first_content_token_s": first_tok, "usage": usage,
             "content_chars": sum(len(c) for c in content)})
json.dump(meta, open(os.path.join(OUT, "ergo-run.json"), "w"), indent=2)
print(json.dumps(meta, indent=2))
