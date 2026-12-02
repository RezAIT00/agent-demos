"""Audit that house.html is pure code: only three.js comes from outside, nothing is embedded."""
import re, sys, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'house.html').read_text(encoding='utf-8')
rep = {'bytes': len(src.encode()), 'lines': src.count('\n') + 1}
rep['urls'] = sorted(set(re.findall(r"(?:https?:)?//[A-Za-z0-9.-]+\.[A-Za-z]{2,}[^\s'\"`)<]*", src)))
rep['import_specifiers'] = sorted(set(re.findall(r"^\s*import\s+.*?from\s+['\"]([^'\"]+)['\"]", src, re.M)))
rep['dynamic_imports'] = len(re.findall(r"\bimport\s*\(", src))
rep['data_uris'] = len(re.findall(r"data:[a-z]+/[a-z0-9.+-]+[;,]", src, re.I))
rep['base64_like_runs_over_120_chars'] = len(re.findall(r"[A-Za-z0-9+/]{120,}={0,2}", src))
rep['atob_or_base64'] = len(re.findall(r"\batob\s*\(|base64", src, re.I))
loaders = ['TextureLoader', 'ImageLoader', 'ImageBitmapLoader', 'GLTFLoader', 'OBJLoader', 'FBXLoader', 'RGBELoader', 'EXRLoader', 'AudioLoader', 'FontLoader', 'FileLoader', 'DRACOLoader', 'FontFace', 'new Image(', 'new Audio(', 'decodeAudioData', 'XMLHttpRequest', '<img', '<audio', '<video', '<svg', '@font-face', 'url(']
rep['asset_loaders_found'] = {k: src.count(k) for k in loaders if src.count(k)}
js_only = re.sub(r"/\* glsl \*/`.*?`;", '', src, flags=re.S)   # GLSL has a texel helper also called fetch()
rep['glsl_blocks_removed'] = len(re.findall(r"/\* glsl \*/`", src))
rep['fetch_calls'] = len(re.findall(r"\bfetch\s*\(", js_only))
# baked tables: bracketed runs of many numeric literals
tables = [m for m in re.finditer(r"\[(?:\s*-?\d+(?:\.\d+)?(?:e-?\d+)?\s*,){40,}", src)]
rep['numeric_literal_runs_over_40'] = len(tables)
longest = max((len(l) for l in src.split('\n')), default=0)
rep['longest_line_chars'] = longest
rep['source_modules'] = sorted(p.name for p in (root / 'src').iterdir())
rep['non_code_files_in_src'] = [p.name for p in (root / 'src').iterdir() if p.suffix not in ('.js', '.html')]
ok = (rep['data_uris'] == 0 and rep['base64_like_runs_over_120_chars'] == 0 and not rep['asset_loaders_found'] and rep['fetch_calls'] == 0
      and rep['numeric_literal_runs_over_40'] == 0 and rep['dynamic_imports'] == 0
      and all(u.startswith('https://cdn.jsdelivr.net/npm/three@0.170.0/') for u in rep['urls']) and rep['import_specifiers'] == ['three'])
rep['verdict'] = 'PURE' if ok else 'CHECK'
(root / 'checks' / 'verify' / 'purity.json').write_text(json.dumps(rep, indent=1))
print(json.dumps(rep, indent=1))
