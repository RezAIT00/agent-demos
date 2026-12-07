#!/usr/bin/env python3
"""Build the GitHub Pages site for this repo.

The whole repo is several GB (mostly videos and stills), far over the 1 GB
GitHub Pages limit, so the site holds only what a browser needs to play the
demos:

  * every generation's HTML pages, at the same paths as in the repo,
  * the local files those pages load (scripts, sound, textures), found by
    following the quoted relative paths in the pages and their scripts,
  * one small thumbnail per generation,
  * an index.html gallery that links to all of it.

Videos, full-size stills and source folders stay in the repo, and the
gallery links to them on GitHub.

Usage:  python .github/pages/build_site.py [output_dir]      (default: _site)

In CI the repo is checked out without videos and images (a sparse, blobless
clone). Any of those files the site needs are checked out on demand.
"""

from __future__ import annotations

import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path, PurePosixPath

REPO = "RezAIT00/agent-demos"
BRANCH = "main"
GITHUB = f"https://github.com/{REPO}"
ROOT = Path(__file__).resolve().parents[2]

# HTML inside these folders is build input or tooling, not a page to play.
NON_PAGE_DIRS = {"src", "source", "build", "tools", "node_modules", "checks"}
# Never copied into the site even if a page mentions them (render outputs).
SKIP_COPY_EXT = {".mp4", ".mov", ".webm", ".mkv", ".avi"}
# Quoted relative paths with these extensions are followed from pages/scripts.
ASSET_EXT = (
    "js|mjs|cjs|css|json|wav|mp3|m4a|ogg|flac|png|jpg|jpeg|webp|gif|svg|"
    "glb|gltf|bin|hdr|exr|ktx2|basis|woff2?|ttf|otf|wasm|txt|csv|html"
)
QUOTED_PATH = re.compile(r"""["'`]([^"'`\s<>()]+?\.(?:%s))(?:\?[^"'`\s]*)?["'`]""" % ASSET_EXT, re.I)
SCANNABLE = {".html", ".js", ".mjs", ".cjs", ".css", ".json"}
THUMB_WIDTH = 640


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True, text=True,
                          encoding="utf-8").stdout


TRACKED = set(git("ls-files", "-z").split("\0")) - {""}


def ensure_present(paths: set[str]) -> None:
    """Check out tracked files the sparse CI checkout left out, in one batch."""
    missing = sorted(p for p in paths if p in TRACKED and not (ROOT / p).exists())
    if not missing:
        return
    escaped = ["/" + re.sub(r"([\\*?\[\]!#])", r"\\\1", p) for p in missing]
    subprocess.run(["git", "sparse-checkout", "add", "--stdin"], cwd=ROOT, check=True,
                   input="\n".join(escaped) + "\n", text=True, encoding="utf-8")


def read_text(path: str) -> str:
    try:
        return (ROOT / path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def resolve(base_dir: str, ref: str) -> str | None:
    """Repo path for a relative reference, or None if it is not local or not tracked."""
    if re.match(r"^[a-z][a-z0-9+.-]*:|^//|^/|^#", ref, re.I):
        return None
    parts: list[str] = []
    for part in (PurePosixPath(base_dir) / ref).parts:
        if part in ("", "."):
            continue
        if part == "..":
            if not parts:
                return None
            parts.pop()
        else:
            parts.append(part)
    path = "/".join(parts)
    return path if path in TRACKED else None


# --------------------------------------------------------------------------- pages

BARE_IMPORT = re.compile(
    r"""(?:^|[;\n}])\s*import\s+(?:[\w$*{}\s,]+?\s+from\s+)?["'](?![./]|https?:)[^"']+["']"""
    r"""|\bimport\(\s*["'](?![./]|https?:)[^"']+["']\s*\)""")


def page_problem(page: str, text: str) -> str | None:
    """Why a page cannot run as a static file, or None if it should."""
    for src in re.findall(r"<script\b[^>]*\bsrc=[\"']([^\"']+)[\"']", text, re.I):
        if src.startswith("/") and not src.startswith("//"):
            return "loads its code from the site root and needs its build step to run"
        if re.search(r"\.(ts|tsx|jsx)(\?|$)", src):
            return "is TypeScript source and needs its build step to run"
    importmaps = re.findall(r"<script\b[^>]*type=[\"']importmap[\"'][^>]*>(.*?)</script>", text, re.I | re.S)
    for block in importmaps:
        try:
            targets = list(json.loads(block).get("imports", {}).values())
        except (json.JSONDecodeError, AttributeError):
            continue
        for target in targets:
            if re.match(r"^(https?:|data:|//)", target):
                continue
            local = resolve(str(PurePosixPath(page).parent), target)
            if target.startswith("/") or (not target.endswith("/") and not local):
                return "maps its packages to node_modules, which is not in the repo, so it needs npm install and a build"
    if not importmaps:
        for module in re.findall(r"<script\b[^>]*type=[\"']module[\"'][^>]*>(.*?)</script>", text, re.I | re.S):
            if BARE_IMPORT.search(module):
                return "imports npm packages by name and needs its build step to run"
    return None


def collect_assets(page: str) -> set[str]:
    """Local files a page loads, following scripts and stylesheets recursively."""
    page_dir = str(PurePosixPath(page).parent)
    seen: set[str] = set()
    queue = [page]
    while queue:
        current = queue.pop()
        cur_dir = str(PurePosixPath(current).parent)
        for ref in QUOTED_PATH.findall(read_text(current)):
            # Module imports resolve from the script; fetch/Audio/etc. from the page.
            for base in {cur_dir, page_dir}:
                target = resolve(base, ref)
                if not target or target in seen or target == page:
                    continue
                if PurePosixPath(target).suffix.lower() in SKIP_COPY_EXT:
                    continue
                if target.lower().endswith(".html"):
                    continue  # links to other pages are published on their own
                seen.add(target)
                if PurePosixPath(target).suffix.lower() in SCANNABLE:
                    queue.append(target)
    return seen


# --------------------------------------------------------------------------- metadata

def parse_root_readme() -> list[dict]:
    prompts = []
    row = re.compile(r"^\|\s*\[(?P<title>[^\]]+)\]\(prompts/(?P<slug>[^/)]+)/?\)\s*\|\s*(?P<desc>.*?)\s*\|\s*\d+\s*\|\s*$")
    for line in read_text("README.md").splitlines():
        m = row.match(line)
        if m:
            prompts.append(m.groupdict())
    listed = {p["slug"] for p in prompts}
    for d in sorted((ROOT / "prompts").iterdir()):
        if d.is_dir() and d.name not in listed:
            prompts.append({"slug": d.name, "title": d.name.replace("-", " ").title(), "desc": ""})
    return prompts


def strip_md(text: str) -> str:
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    return text.replace("`", "").replace("**", "")


def readme_thumbs(slug: str) -> dict[str, str]:
    """First image the prompt README shows for each generation (the owner's pick)."""
    thumbs: dict[str, str] = {}
    for line in read_text(f"prompts/{slug}/README.md").splitlines():
        m = re.search(r"\]\(generations/([^/)]+)/?\)", line)
        img = re.search(r"<img\s[^>]*src=\"(generations/[^\"]+)\"", line)
        if m and img and m.group(1) not in thumbs:
            path = resolve(f"prompts/{slug}", img.group(1))
            if path:
                thumbs[m.group(1)] = path
    return thumbs


def fallback_thumb(gen_dir: str) -> str | None:
    for name in ("thumbnail.png", "thumbnail.jpg", "poster.png", "poster.jpg"):
        if f"{gen_dir}/{name}" in TRACKED:
            return f"{gen_dir}/{name}"
    stills = sorted(p for p in TRACKED if p.startswith(f"{gen_dir}/stills/")
                    and p.lower().endswith((".png", ".jpg", ".jpeg", ".webp")))
    return stills[0] if stills else None


def generations(slug: str) -> list[dict]:
    base = f"prompts/{slug}/generations/"
    names = sorted({p[len(base):].split("/", 1)[0] for p in TRACKED if p.startswith(base) and "/" in p[len(base):]})
    thumbs = readme_thumbs(slug)
    gens = []
    for name in names:
        gen_dir = base + name
        meta = {}
        if f"{gen_dir}/generation.json" in TRACKED:
            try:
                meta = json.loads(read_text(f"{gen_dir}/generation.json"))
            except json.JSONDecodeError:
                meta = {}
        pages, blocked = [], []
        for path in sorted(p for p in TRACKED if p.startswith(gen_dir + "/") and p.lower().endswith(".html")):
            if NON_PAGE_DIRS & set(PurePosixPath(path).parts[:-1]):
                continue
            problem = page_problem(path, read_text(path))
            (blocked if problem else pages).append((path, problem))
        gens.append({
            "name": name,
            "dir": gen_dir,
            "label": meta.get("label") or name,
            "effort": meta.get("reasoning_effort"),
            "minutes": meta.get("build_time_minutes"),
            "date": meta.get("date"),
            "pages": [p for p, _ in pages],
            "blocked": blocked,
            "notes": f"{gen_dir}/NOTES.md" if f"{gen_dir}/NOTES.md" in TRACKED else None,
            "thumb_src": thumbs.get(name) or fallback_thumb(gen_dir),
        })
    return gens


# --------------------------------------------------------------------------- output

def make_thumb(src: str, out: Path) -> bool:
    try:
        from PIL import Image
    except ImportError:
        return False
    try:
        with Image.open(ROOT / src) as im:
            im = im.convert("RGB")
            if im.width > THUMB_WIDTH:
                im = im.resize((THUMB_WIDTH, round(im.height * THUMB_WIDTH / im.width)), Image.LANCZOS)
            out.parent.mkdir(parents=True, exist_ok=True)
            im.save(out, "JPEG", quality=82, optimize=True, progressive=True)
        return True
    except OSError as err:
        print(f"  thumbnail failed for {src}: {err}")
        return False


def page_label(gen: dict, page: str) -> str:
    if len(gen["pages"]) == 1:
        return "Play"
    return "Play " + PurePosixPath(page).name


def render_index(prompts: list[dict]) -> str:
    e = html.escape
    sections = []
    total_pages = sum(len(g["pages"]) for p in prompts for g in p["gens"])
    for p in prompts:
        cards = []
        for g in p["gens"]:
            meta = " · ".join(x for x in (
                g["effort"] and f"{g['effort']} effort",
                g["minutes"] and f"{g['minutes']} min build",
                g["date"],
            ) if x)
            thumb = (f'<img src="{e(g["thumb"])}" alt="" loading="lazy" width="640" height="360">'
                     if g.get("thumb") else '<div class="noimg"></div>')
            if g["pages"]:
                first = g["pages"][0]
                media = f'<a class="media" href="{e(first)}" target="_blank" rel="noopener" tabindex="-1">{thumb}<span class="play">▶</span></a>'
                actions = "".join(
                    f'<a class="btn primary" href="{e(pg)}" target="_blank" rel="noopener">▶ {e(page_label(g, pg))}</a>'
                    for pg in g["pages"])
            else:
                media = f'<div class="media">{thumb}<span class="tag">Video only</span></div>'
                actions = ""
            actions += f'<a class="btn" href="{GITHUB}/tree/{BRANCH}/{e(g["dir"])}" target="_blank" rel="noopener">Files &amp; video</a>'
            if g["notes"]:
                actions += f'<a class="btn" href="{GITHUB}/blob/{BRANCH}/{e(g["notes"])}" target="_blank" rel="noopener">Notes</a>'
            cards.append(f"""
      <article class="card">
        {media}
        <div class="body">
          <h3>{e(g["label"])}</h3>
          <p class="meta">{e(meta)}</p>
          <div class="actions">{actions}</div>
        </div>
      </article>""")
        sections.append(f"""
  <section class="prompt" id="{e(p["slug"])}" data-search="{e((p["title"] + " " + " ".join(g["label"] for g in p["gens"])).lower())}">
    <header>
      <h2><a href="#{e(p["slug"])}">{e(p["title"])}</a></h2>
      <a class="src" href="{GITHUB}/tree/{BRANCH}/prompts/{e(p["slug"])}" target="_blank" rel="noopener">Prompt &amp; results on GitHub ↗</a>
    </header>
    <p class="desc">{e(strip_md(p["desc"]))}</p>
    <div class="grid">{"".join(cards)}
    </div>
  </section>""")

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent Demos</title>
<meta name="description" content="Fixed prompts for coding agents, and what different models built from them. Play every demo in your browser.">
<style>
:root {{
  --bg: #0d0e11; --panel: #16181d; --line: #262931; --text: #e9eaee; --muted: #9a9fab;
  --accent: #7aa2ff; --accent-ink: #0b1020; --chip: #1f2229;
  color-scheme: dark;
}}
@media (prefers-color-scheme: light) {{
  :root {{ --bg: #f6f6f3; --panel: #ffffff; --line: #e3e3de; --text: #17181b; --muted: #62656d;
          --accent: #2f5bd3; --accent-ink: #ffffff; --chip: #efefea; color-scheme: light; }}
}}
* {{ box-sizing: border-box; }}
body {{ margin: 0; background: var(--bg); color: var(--text);
  font: 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
a {{ color: inherit; }}
.wrap {{ max-width: 1240px; margin: 0 auto; padding: 0 20px; }}
.top {{ padding: 48px 0 24px; border-bottom: 1px solid var(--line); }}
.top h1 {{ margin: 0 0 8px; font-size: clamp(28px, 4vw, 40px); letter-spacing: -0.02em; }}
.top p {{ margin: 0; color: var(--muted); max-width: 70ch; }}
.top .links {{ margin-top: 14px; display: flex; gap: 16px; flex-wrap: wrap; font-size: 14px; }}
.top .links a {{ color: var(--accent); text-decoration: none; }}
.bar {{ position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(10px); padding: 12px 0; border-bottom: 1px solid var(--line); }}
.bar .wrap {{ display: flex; gap: 12px; align-items: center; }}
.bar input {{ flex: 1; max-width: 420px; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--line);
  background: var(--panel); color: var(--text); font: inherit; }}
.bar .count {{ color: var(--muted); font-size: 13px; }}
.prompt {{ padding: 36px 0 8px; }}
.prompt header {{ display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }}
.prompt h2 {{ margin: 0; font-size: 22px; letter-spacing: -0.01em; }}
.prompt h2 a {{ text-decoration: none; }}
.prompt .src {{ font-size: 13px; color: var(--muted); text-decoration: none; }}
.prompt .src:hover {{ color: var(--accent); }}
.desc {{ color: var(--muted); margin: 6px 0 16px; max-width: 90ch; }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 16px; }}
.card {{ background: var(--panel); border: 1px solid var(--line); border-radius: 12px; overflow: hidden;
  display: flex; flex-direction: column; }}
.media {{ position: relative; display: block; aspect-ratio: 16 / 9; background: var(--chip); }}
.media img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.noimg {{ width: 100%; height: 100%; }}
.media .play {{ position: absolute; inset: 0; display: grid; place-items: center; font-size: 34px; color: #fff;
  background: rgba(0,0,0,.35); opacity: 0; transition: opacity .15s; }}
.media:hover .play {{ opacity: 1; }}
.media .tag {{ position: absolute; top: 10px; left: 10px; font-size: 12px; padding: 3px 8px; border-radius: 99px;
  background: rgba(0,0,0,.65); color: #fff; }}
.body {{ padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 4px; flex: 1; }}
.body h3 {{ margin: 0; font-size: 15px; }}
.meta {{ margin: 0; font-size: 13px; color: var(--muted); }}
.actions {{ margin-top: auto; padding-top: 10px; display: flex; flex-wrap: wrap; gap: 8px; }}
.btn {{ font-size: 13px; padding: 6px 11px; border-radius: 7px; text-decoration: none; background: var(--chip);
  border: 1px solid var(--line); white-space: nowrap; }}
.btn:hover {{ border-color: var(--muted); }}
.btn.primary {{ background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }}
.btn.primary:hover {{ filter: brightness(1.08); }}
footer {{ padding: 40px 0 56px; color: var(--muted); font-size: 13px; }}
@media (max-width: 560px) {{ .wrap {{ padding: 0 16px; }} .bar .count {{ display: none; }} }}
</style>
</head>
<body>
<div class="top"><div class="wrap">
  <h1>Agent Demos</h1>
  <p>Fixed prompts for coding agents, and what different models built from them. Every model gets the same prompt, word for word. Click any card to play the demo in your browser. They are heavy WebGL scenes, so a desktop with a decent GPU works best.</p>
  <div class="links"><a href="{GITHUB}" target="_blank" rel="noopener">GitHub repo ↗</a><span>{len(prompts)} prompts · {total_pages} playable pages</span></div>
</div></div>
<div class="bar"><div class="wrap">
  <input id="q" type="search" placeholder="Filter by prompt or model…" aria-label="Filter demos">
  <span class="count" id="count"></span>
</div></div>
<main class="wrap">{"".join(sections)}
</main>
<footer class="wrap">Built automatically from <a href="{GITHUB}">{REPO}</a> on every push to {BRANCH}. Videos and full-size stills live in the repo.</footer>
<script>
const q = document.getElementById('q'), count = document.getElementById('count');
const sections = [...document.querySelectorAll('.prompt')];
function filter() {{
  const words = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
  let shown = 0;
  for (const s of sections) {{
    const hit = words.every(w => s.dataset.search.includes(w));
    s.hidden = !hit; if (hit) shown++;
  }}
  count.textContent = words.length ? shown + ' of ' + sections.length + ' prompts' : '';
}}
q.addEventListener('input', filter);
</script>
</body>
</html>
"""


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "_site").resolve()
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    prompts = parse_root_readme()
    for p in prompts:
        p["gens"] = generations(p["slug"])

    # Work out every file the site needs, then fetch any the sparse checkout left out.
    copies: set[str] = set()
    for p in prompts:
        for g in p["gens"]:
            for page in g["pages"]:
                copies.add(page)
                copies |= collect_assets(page)
    thumbs = {g["thumb_src"] for p in prompts for g in p["gens"] if g["thumb_src"]}
    ensure_present(copies | thumbs)

    for path in sorted(copies):
        dest = out / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / path, dest)

    for p in prompts:
        for g in p["gens"]:
            if g["thumb_src"]:
                rel = f"thumbs/{p['slug']}/{g['name']}.jpg"
                if make_thumb(g["thumb_src"], out / rel):
                    g["thumb"] = rel

    (out / "index.html").write_text(render_index(prompts), encoding="utf-8")

    size = sum(f.stat().st_size for f in out.rglob("*") if f.is_file())
    pages = sum(len(g["pages"]) for p in prompts for g in p["gens"])
    print(f"Site: {pages} playable pages, {len(copies) - pages} supporting files, "
          f"{len(thumbs)} thumbnails, {size / 1048576:.1f} MB -> {out}")
    for p in prompts:
        for g in p["gens"]:
            for page, why in g["blocked"]:
                print(f"  not published: {page} ({why})")
            if not g["pages"] and not g["blocked"]:
                print(f"  video only: {g['dir']}")
    if size > 900 * 1048576:
        sys.exit(f"Site is {size / 1048576:.0f} MB, too close to the 1 GB GitHub Pages limit.")


if __name__ == "__main__":
    main()
