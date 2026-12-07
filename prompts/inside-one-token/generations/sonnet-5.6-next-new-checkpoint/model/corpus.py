"""Download public-domain fairy tales and children's stories from Project Gutenberg
(once each), strip the Gutenberg header/footer/licence, normalise, and write
model/corpus.txt plus the manifest model/corpus.md.

Every book's own "Title:" header must contain the expected words, so a wrong ID is
rejected instead of silently included.
"""
import hashlib
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
RAW.mkdir(exist_ok=True)

# (gutenberg id, words that must appear in the book's Title: line, short label)
BOOKS = [
    (2591, "grimm", "Grimms' Fairy Tales"),
    (5314, "grimm", "Household Tales by the Brothers Grimm"),
    (1597, "andersen", "Andersen's Fairy Tales"),
    (27200, "andersen", "Fairy Tales of Hans Christian Andersen"),
    (503, "blue fairy", "Lang: The Blue Fairy Book"),
    (540, "red fairy", "Lang: The Red Fairy Book"),
    (7277, "green fairy", "Lang: The Green Fairy Book"),
    (640, "yellow fairy", "Lang: The Yellow Fairy Book"),
    (5615, "pink fairy", "Lang: The Pink Fairy Book"),
    (6746, "grey fairy", "Lang: The Grey Fairy Book"),
    (641, "violet fairy", "Lang: The Violet Fairy Book"),
    (2435, "crimson fairy", "Lang: The Crimson Fairy Book"),
    (3282, "brown fairy", "Lang: The Brown Fairy Book"),
    (3027, "orange fairy", "Lang: The Orange Fairy Book"),
    (27826, "olive fairy", "Lang: The Olive Fairy Book"),
    (3454, "lilac fairy", "Lang: The Lilac Fairy Book"),
    (128, "arabian", "Lang: The Arabian Nights Entertainments"),
    (29021, "perrault", "The Fairy Tales of Charles Perrault"),
    (7439, "english fairy", "Jacobs: English Fairy Tales"),
    (14241, "more english", "Jacobs: More English Fairy Tales"),
    (7885, "celtic fairy", "Jacobs: Celtic Fairy Tales"),
    (34453, "more celtic", "Jacobs: More Celtic Fairy Tales"),
    (7128, "indian fairy", "Jacobs: Indian Fairy Tales"),
    (21, "aesop", "Aesop's Fables"),
    (11339, "aesop", "Aesop's Fables (V. S. Vernon Jones)"),
    (55, "wizard of oz", "Baum: The Wonderful Wizard of Oz"),
    (54, "land of oz", "Baum: The Marvelous Land of Oz"),
    (486, "ozma", "Baum: Ozma of Oz"),
    (420, "dorothy", "Baum: Dorothy and the Wizard in Oz"),
    (485, "road to oz", "Baum: The Road to Oz"),
    (517, "emerald city", "Baum: The Emerald City of Oz"),
    (955, "patchwork", "Baum: The Patchwork Girl of Oz"),
    (956, "tik-tok", "Baum: Tik-Tok of Oz"),
    (957, "scarecrow", "Baum: The Scarecrow of Oz"),
    (958, "rinkitink", "Baum: Rinkitink in Oz"),
    (959, "lost princess", "Baum: The Lost Princess of Oz"),
    (960, "tin woodman", "Baum: The Tin Woodman of Oz"),
    (419, "magic of oz", "Baum: The Magic of Oz"),
    (961, "glinda", "Baum: Glinda of Oz"),
    (4358, "sea fairies", "Baum: The Sea Fairies"),
    (4356, "sky island", "Baum: Sky Island"),
    (11, "alice", "Carroll: Alice's Adventures in Wonderland"),
    (12, "looking", "Carroll: Through the Looking-Glass"),
    (500, "pinocchio", "Collodi: The Adventures of Pinocchio"),
    (289, "wind in the willows", "Grahame: The Wind in the Willows"),
    (16, "peter", "Barrie: Peter Pan"),
    (113, "secret garden", "Burnett: The Secret Garden"),
    (146, "little princess", "Burnett: A Little Princess"),
    (708, "princess and the goblin", "MacDonald: The Princess and the Goblin"),
    (709, "curdie", "MacDonald: The Princess and Curdie"),
    (225, "north wind", "MacDonald: At the Back of the North Wind"),
    (2781, "just so", "Kipling: Just So Stories"),
    (236, "jungle book", "Kipling: The Jungle Book"),
    (1937, "second jungle", "Kipling: The Second Jungle Book"),
    (902, "happy prince", "Wilde: The Happy Prince and Other Tales"),
    (976, "tanglewood", "Hawthorne: Tanglewood Tales"),
    (701, "golden river", "Ruskin: The King of the Golden River"),
    (4018, "japanese fairy", "Ozaki: Japanese Fairy Tales"),
    (29939, "chinese fairy", "Wilhelm: The Chinese Fairy Book"),
    (501, "dolittle", "Lofting: The Story of Doctor Dolittle"),
    (778, "five children", "Nesbit: Five Children and It"),
    (836, "phoenix", "Nesbit: The Phoenix and the Carpet"),
    (837, "amulet", "Nesbit: The Story of the Amulet"),
    (14872, "squirrel nutkin", "Potter: The Tale of Squirrel Nutkin"),
    (25564, "water", "Kingsley: The Water-Babies"),
    (14838, "peter rabbit", "Potter: The Tale of Peter Rabbit"),
    (32242, "wonder", "Hawthorne: A Wonder-Book"),
    (16981, "russian", "Ransome: Old Peter's Russian Tales"),
    (2892, "irish fairy", "Stephens: Irish Fairy Tales"),
    (30973, "east", "East of the Sun and West of the Moon"),
    (35862, "fairy", "A fairy-tale collection"),
    (1448, "heidi", "Spyri: Heidi"),
    (479, "little lord", "Burnett: Little Lord Fauntleroy"),
    (271, "black beauty", "Sewell: Black Beauty"),
    (23661, "dragons", "Nesbit: The Book of Dragons"),
    (18155, "three little pigs", "The Story of the Three Little Pigs"),
    (9368, "welsh fairy", "Welsh Fairy Tales"),
]

UA = "story-corpus-fetch/1.0"


def fetch(book_id: int) -> bytes | None:
    path = RAW / f"pg{book_id}.txt"
    if path.exists():
        return path.read_bytes()
    miss = RAW / f"pg{book_id}.missing"
    if miss.exists():
        return None
    url = f"https://www.gutenberg.org/cache/epub/{book_id}/pg{book_id}.txt"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
    except Exception as e:  # noqa: BLE001
        print(f"  {book_id}: download failed: {e}", file=sys.stderr)
        miss.write_text(str(e))
        return None
    path.write_bytes(data)
    time.sleep(1.5)
    return data


def header_field(text: str, name: str) -> str:
    m = re.search(rf"^{name}:\s*(.+(?:\n[ \t]+.+)*)", text, re.M)
    return re.sub(r"\s+", " ", m.group(1)).strip() if m else ""


def strip_gutenberg(text: str) -> str | None:
    start = re.search(r"\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG.*?\*\*\*", text, re.S)
    end = re.search(r"\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG", text)
    if not start or not end:
        return None
    body = text[start.end():end.start()]
    # trailing "End of the Project Gutenberg EBook of ..." line before the marker
    body = re.sub(r"\n\s*End of (?:the |this )?Project Gutenberg.*$", "\n", body, flags=re.I | re.S)
    return body


PUNCT_MAP = str.maketrans({
    "‘": "'", "’": "'", "‚": "'", "‛": "'",
    "“": '"', "”": '"', "„": '"', "‟": '"',
    "—": "--", "―": "--", "–": "-", "‐": "-", "‑": "-",
    "…": "...", " ": " ", "﻿": "", "​": "", "\t": " ",
})


def normalise(body: str) -> str:
    body = body.replace("\r\n", "\n").replace("\r", "\n").translate(PUNCT_MAP)
    # illustration / transcriber blocks, footnote markers, italics underscores
    for _ in range(3):
        body = re.sub(r"\[(?:Illustration|Image|Picture|Frontispiece|Footnote|Transcriber|Sidenote)[^\[\]]*\]", " ",
                      body, flags=re.I | re.S)
    body = re.sub(r"\[(?:\d{1,3}|[a-z*†])\]", "", body)
    body = body.replace("_", "")
    body = re.sub(r"^[ \t]*(?:\*[ \t]*){3,}$", "", body, flags=re.M)
    body = re.sub(r"^[ \t]*[-=+|]{4,}.*$", "", body, flags=re.M)
    paras = re.split(r"\n[ \t]*\n+", body)
    out = []
    in_contents = False
    for p in paras:
        lines = [ln.strip() for ln in p.split("\n") if ln.strip()]
        if not lines:
            continue
        joined = " ".join(lines)
        joined = re.sub(r"[ ]{2,}", " ", joined).strip()
        up = joined.upper()
        if re.match(r"^(TABLE OF )?CONTENTS\b|^(LIST OF )?ILLUSTRATIONS\b|^INDEX\b|^LIST OF (PLATES|COLOURED)", up):
            in_contents = True
            continue
        if in_contents:
            # leave the table of contents at the first real prose paragraph
            if len(joined) > 220 and joined.count(". ") >= 2 and not re.search(r"\s\d{1,3}\s+\S", joined[:120]):
                in_contents = False
            else:
                continue
        # long all-capitals runs are tables of contents or title lists, not prose
        letters = [c for c in joined if c.isalpha()]
        if len(letters) > 160 and sum(c.isupper() for c in letters) > 0.6 * len(letters):
            continue
        # tables of contents / page-number lists / publisher blurbs
        if len(lines) >= 3 and sum(bool(re.search(r"(?:\s{2,}|\.{3,}\s*)\d{1,4}$", ln)) for ln in lines) >= len(lines) / 2:
            continue
        if re.search(r"(?i)project gutenberg|gutenberg\.org|distributed proofread|e-?text|transcriber|ebook|copyright", joined):
            continue
        if re.match(r"(?i)^(produced by|prepared by|printed (in|by)|published|first published|all rights)", joined):
            continue
        out.append(joined)
    return "\n".join(out) + "\n"


def dedup(clean: str, seen_paras: set) -> tuple[str, int]:
    """Drop long paragraphs already seen in an earlier book (the same translation is
    often reprinted in two collections, which would leak validation text into training)."""
    out, dropped = [], 0
    for p in clean.split(chr(10)):
        if len(p) > 100:
            key = re.sub(r"[^a-z0-9]", "", p.lower())[:160]
            if key in seen_paras:
                dropped += 1
                continue
            seen_paras.add(key)
        out.append(p)
    return chr(10).join(out), dropped


def main() -> None:
    manifest, texts, seen = [], [], set()
    seen_paras: set = set()
    total_dropped = 0
    for book_id, want, label in BOOKS:
        data = fetch(book_id)
        if data is None:
            continue
        text = data.decode("utf-8", errors="replace").lstrip("﻿")
        title = header_field(text.replace("\r\n", "\n"), "Title")
        author = header_field(text.replace("\r\n", "\n"), "Author") or header_field(text.replace("\r\n", "\n"), "Editor")
        lang = header_field(text.replace("\r\n", "\n"), "Language")
        if want.lower() not in title.lower() or (lang and not lang.lower().startswith("english")):
            print(f"  SKIP {book_id}: expected '{want}', got title '{title}' ({lang})")
            continue
        body = strip_gutenberg(text)
        if body is None:
            print(f"  SKIP {book_id}: no START/END markers")
            continue
        clean = normalise(body)
        digest = hashlib.sha1(clean.encode()).hexdigest()
        if digest in seen or len(clean) < 3000:
            continue
        seen.add(digest)
        clean, dropped = dedup(clean, seen_paras)
        total_dropped += dropped
        if dropped:
            print(f"     dedup {book_id}: dropped {dropped} repeated paragraphs")
        texts.append((book_id, clean))
        manifest.append({"id": book_id, "title": title, "author": author,
                         "raw_bytes": len(data), "clean_bytes": len(clean.encode("utf-8"))})
        print(f"  ok {book_id:>6} {len(clean)/1024:8.0f} KB  {title[:70]}  [{author[:30]}]")

    total = sum(m["clean_bytes"] for m in manifest)
    with open(HERE / "corpus.txt", "w", encoding="utf-8", newline="\n") as f:
        for _, t in texts:
            f.write(t)
            f.write("\n")
    (HERE / "corpus_books.json").write_text(json.dumps(
        [{**m, "bytes_in_corpus": m["clean_bytes"]} for m in manifest], indent=1), encoding="utf-8")
    lines = ["# Corpus manifest", "",
             "Public-domain books from Project Gutenberg, downloaded once each from "
             "`https://www.gutenberg.org/cache/epub/{id}/pg{id}.txt`, with the Gutenberg header, footer and licence removed, "
             "hard line wraps joined into one line per paragraph, curly quotes and dashes straightened, and "
             "illustration markers, contents pages and transcriber notes dropped, and paragraphs repeated between "
             f"collections removed ({total_dropped} of them). No other data of any kind.", "",
             f"**Books:** {len(manifest)}  ·  **Clean corpus:** {total:,} bytes "
             f"({total/1e6:.2f} MB)", "",
             "| Gutenberg ID | Title | Author / editor | Download bytes | Bytes used |",
             "|---:|---|---|---:|---:|"]
    for m in manifest:
        lines.append(f"| {m['id']} | {m['title']} | {m['author']} | {m['raw_bytes']:,} | {m['clean_bytes']:,} |")
    (HERE / "corpus.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"total {len(manifest)} books, {total/1e6:.2f} MB")


if __name__ == "__main__":
    main()
