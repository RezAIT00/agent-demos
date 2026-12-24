"""Copy the One Strike scripts into an empty work folder and fill in the real paths.

python tools/fill_placeholders.py <work folder> --blender <blender.exe>
"""
import argparse, pathlib, shutil, sys

p = argparse.ArgumentParser()
p.add_argument("folder")
p.add_argument("--blender", required=True)
a = p.parse_args()

here = pathlib.Path(__file__).resolve().parent.parent
work = pathlib.Path(a.folder).resolve()
if work == here or here in work.parents:
    sys.exit("Choose a work folder outside the source folder.")
if work.exists() and any(work.iterdir()):
    sys.exit(f"{work} is not empty.")

slash = lambda x: str(x).replace("\\", "/")
values = {"{{FOLDER}}": slash(work), "{{BLENDER}}": slash(pathlib.Path(a.blender).resolve())}
for src in here.rglob("*"):
    if not src.is_file() or "__pycache__" in src.parts:
        continue
    dst = work / src.relative_to(here)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.name in ("fill_placeholders.py", "README.md"):
        shutil.copyfile(src, dst)
        continue
    text = src.read_text(encoding="utf-8")
    for k, v in values.items():
        text = text.replace(k, v)
    dst.write_text(text, encoding="utf-8", newline="\n")
for d in ("assets", "publish", "stills", "tmp", "render/scenes", "render/frames", "board/mail", "cache"):
    (work / d).mkdir(parents=True, exist_ok=True)
print("Copied to", work)
