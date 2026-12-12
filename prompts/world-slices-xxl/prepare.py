"""Stage the original Astra starter and team brief outside the repo in a new folder."""
import argparse
from pathlib import Path
from shutil import copytree, ignore_patterns

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="a new working directory")
    folder = parser.parse_args().folder.expanduser().resolve()
    if folder.is_relative_to(ROOT):
        parser.error("Choose a new folder outside this demo.")
    if folder.exists():
        parser.error("The target already exists. Choose an unused folder.")
    brief = ROOT / "brief"
    refs = [(brief / f).resolve() for f in
            (brief / "sonnet-frames.txt").read_text(encoding="utf-8").splitlines()]
    if len(refs) != 12 or not all(p.is_file() and p.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n" for p in refs):
        parser.error("Check out the 12 World Slices XL Sonnet PNGs before preparing the run.")
    copytree(ROOT / "starter", folder,
             ignore=ignore_patterns("node_modules", "world-slices-xxl.html", "__pycache__", "*.pyc", "chunks", "qa", "stills"))
    for name in ["brief", "qa", "atlas", "chunks", "stills"]:
        (folder / name).mkdir(exist_ok=True)
    for src in [ROOT / "prompt.md", *brief.glob("*.md")]:
        text = src.read_text(encoding="utf-8").replace("{{FOLDER}}", folder.as_posix())
        if src.name == "01-detail-pass.md":
            text = text.replace("(../starter/)", f"(<{(ROOT / 'starter').as_posix()}/>)")
            text = text.replace("(../../world-slices-xl/generations/sonnet-5.6-next-new-checkpoint/stills/)",
                                f"(<{refs[0].parent.as_posix()}/>)")
        (folder / src.relative_to(ROOT)).write_text(text, encoding="utf-8")
    (folder / "brief/sonnet-frames.txt").write_text(
        "".join(p.as_posix() + "\n" for p in refs), encoding="utf-8")
    print(f"Run npm ci and node build.mjs in {folder}, then give the lead {folder / 'prompt.md'}.")


if __name__ == "__main__":
    main()
