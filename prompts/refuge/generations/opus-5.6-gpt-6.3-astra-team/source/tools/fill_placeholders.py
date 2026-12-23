"""Copy the REFUGE scripts into a work folder and replace the {{PLACEHOLDERS}} with real paths.

python tools/fill_placeholders.py <work folder> --blender <blender> --ffmpeg <ffmpeg> [--python <python>] [--shared <folder>]
"""
import argparse, pathlib, re, shutil, sys

p = argparse.ArgumentParser()
p.add_argument("folder")
p.add_argument("--blender", required=True)
p.add_argument("--ffmpeg", required=True)
p.add_argument("--python", default=sys.executable)
p.add_argument("--shared", help="folder with free Poly Haven files, default: <work folder>/../_shared")
a = p.parse_args()

here = pathlib.Path(__file__).resolve().parent.parent
work = pathlib.Path(a.folder).resolve()
if work == here or here in work.parents:
    sys.exit("Choose a work folder outside the source folder.")
if work.exists() and any(work.iterdir()):
    sys.exit(f"{work} is not empty.")

slash = lambda x: str(x).replace("\\", "/")
values = {
    "FOLDER": slash(work), "BLENDER": slash(a.blender), "FFMPEG": slash(a.ffmpeg), "PYTHON": slash(a.python),
    "SHARED_ASSETS": slash(a.shared or work.parent / "_shared"),
    "RENDER_QUEUE": slash(work / "tools/turn.mjs"), "RENDER_QUEUE_DIR": slash(work / "tools"),
}
left = set()
for src in here.rglob("*"):
    if not src.is_file() or "__pycache__" in src.parts:
        continue
    dst = work / src.relative_to(here)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.name == "fill_placeholders.py" or src == here / "README.md":
        shutil.copyfile(src, dst)
        continue
    text = re.sub(r"\{\{([A-Z_]+)\}\}", lambda m: values.get(m[1], m[0]), src.read_text(encoding="utf-8"))
    left |= set(re.findall(r"\{\{[A-Z_]+\}\}", text))
    dst.write_text(text, encoding="utf-8", newline="\n")
print("Copied to", work)
if left:
    print("Still to fill in by hand:", ", ".join(sorted(left)))
