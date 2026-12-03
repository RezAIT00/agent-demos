"""Concatenate src/*.js (in name order) into one self-contained scrapgod.html."""
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parent
src = root / "src"


def build(out: pathlib.Path, extra: list[pathlib.Path] | None = None, only_upto: str | None = None) -> None:
    files = sorted(src.glob("*.js"))
    if only_upto:
        files = [f for f in files if f.name < only_upto]
    files += extra or []
    code = "\n".join(f.read_text(encoding="utf-8") for f in files)
    if "</script" in code:
        raise SystemExit("source contains </script, which would end the inline module early")
    template = (src / "template.html").read_text(encoding="utf-8")
    if "/*__GAME__*/" not in template:
        raise SystemExit("template is missing the /*__GAME__*/ marker")
    html = template.replace("/*__GAME__*/", code)
    out.write_text(html, encoding="utf-8", newline="\n")
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KiB, {html.count(chr(10))} lines) from {len(files)} files")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args and args[0] == "--test":
        # test build: real modules plus a throwaway harness supplied on the command line
        build(pathlib.Path(args[1]), [pathlib.Path(a) for a in args[2:]])
    else:
        build(root / "scrapgod.html")
