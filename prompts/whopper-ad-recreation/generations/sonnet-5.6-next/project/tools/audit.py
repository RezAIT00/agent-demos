"""Code-only audit of project/ (the only folder the renderer can serve).
Fails if anything could smuggle footage, images, models or other downloaded art into a frame."""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(HERE, '..'))
SKIP = {'node_modules'}
MEDIA = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff', '.avif', '.mp4', '.mov', '.webm', '.mkv', '.m4v',
         '.hdr', '.exr', '.ktx', '.ktx2', '.dds', '.glb', '.gltf', '.obj', '.fbx', '.stl', '.ply', '.usdz', '.svg', '.m4a', '.wav', '.mp3'}
BANNED = {
    'data URI': r'data:(image|video|audio|model|font|application/octet-stream)[^\s\'"]{0,40}base64',
    'long base64 run': r'[A-Za-z0-9+/]{400,}={0,2}',
    'remote URL': r'https?://(?!127\.0\.0\.1|www\.w3\.org)[^\s\'")]+',
    'model/texture loader': r'\b(TextureLoader|GLTFLoader|OBJLoader|FBXLoader|RGBELoader|EXRLoader|KTX2Loader|ImageLoader|ImageBitmapLoader|VideoTexture|createImageBitmap)\b',
    'image or video element': r'(new Image\s*\(|<img\b|<video\b|createElement\(\s*[\'"](img|video|image)[\'"])',
    'pixel upload': r'\b(putImageData|DataTexture|createPattern\([^)]*img)\b',
    'unseeded randomness / clock': r'\b(Math\.random|Date\.now|performance\.now)\b',
    'reference to the source footage': r'(whopper-original|analysis/frames|\.\./source/|\.\./analysis)',
}
# tools/ and the Node renderer do not run inside the page; they are listed but not scanned for page-only rules
PAGE_EXEMPT = ('tools' + os.sep, 'render.mjs', 'render_all.mjs', 'package.json', 'package-lock.json', 'README.md', 'REVERSE.md')

def main():
    files, problems = [], []
    for base, dirs, names in os.walk(PROJ):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for n in names:
            p = os.path.join(base, n)
            rel = os.path.relpath(p, PROJ)
            files.append((rel, os.path.getsize(p)))
            ext = os.path.splitext(n)[1].lower()
            if ext in MEDIA:
                problems.append('media file inside project: ' + rel)
    for rel, size in files:
        ext = os.path.splitext(rel)[1].lower()
        if ext not in ('.js', '.mjs', '.json', '.html', '.css', '.py', '.md'):
            if ext != '.woff2':
                problems.append('unexpected file type: ' + rel)
            continue
        if rel.startswith(PAGE_EXEMPT) or rel in PAGE_EXEMPT:
            continue
        text = open(os.path.join(PROJ, rel), encoding='utf-8').read()
        for name, rx in BANNED.items():
            for m in re.finditer(rx, text):
                problems.append('%s in %s: %s' % (name, rel, m.group(0)[:80]))
    # data files must be numbers (plus vector path commands for traced outlines)
    data_report = []
    for rel, size in files:
        if rel.startswith(os.path.join('src', 'data')) and rel.endswith('.json'):
            obj = json.load(open(os.path.join(PROJ, rel), encoding='utf-8'))
            bad = []
            def walk(o):
                if isinstance(o, dict):
                    for v in o.values(): walk(v)
                elif isinstance(o, list):
                    for v in o: walk(v)
                elif isinstance(o, str):
                    if not re.fullmatch(r'#[0-9a-fA-F]{6}|[a-z_0-9]{1,16}|[0-9]{3}', o): bad.append(o[:40])
                elif not isinstance(o, (int, float)) and o is not None:
                    bad.append(type(o).__name__)
            walk(obj)
            data_report.append('%s %d bytes, numbers only: %s' % (rel, size, not bad))
            if bad: problems.append('non-numeric data in %s: %s' % (rel, bad[:3]))
    traced = json.load(open(os.path.join(PROJ, 'src', 'text', 'traced.json'), encoding='utf-8'))
    for k, v in traced.items():
        if not re.fullmatch(r'[MLCZ0-9 .\-]*', v['d']):
            problems.append('traced path %s holds something other than path commands' % k)
    chars = sum(len(v['d']) for v in traced.values())
    print('files scanned: %d (excluding node_modules)' % len(files))
    for rel, size in sorted(files):
        print('  %8d  %s' % (size, rel.replace(os.sep, '/')))
    print('traced outlines: %d shapes, %d characters of SVG path commands (M/L/C/Z + numbers)' % (len(traced), chars))
    for line in data_report: print(line)
    print('PROBLEMS: %d' % len(problems))
    for p in problems: print('  !', p)
    sys.exit(1 if problems else 0)

main()
