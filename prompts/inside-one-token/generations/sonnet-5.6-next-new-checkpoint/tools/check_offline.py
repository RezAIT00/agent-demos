"""The page's only outside request should be three.js from the pinned import map."""
import re
from pathlib import Path

page = (Path(__file__).resolve().parent.parent / "inside-one-token.html").read_text(encoding="utf-8")
# the embedded data blocks are base64: nothing to find there
text = re.sub(r'<script type="[^"]*" id="d-[^"]*">.*?</script>', "", page, flags=re.S)
urls = sorted(set(re.findall(r"https?://[A-Za-z0-9._~:/?#@!$&*+,;=%-]+", text)))
print("size: %.2f MB" % (len(page.encode()) / 1e6))
print("URLs in the page:", urls)
m = re.search(r'<script type="importmap">.*?</script>', text, flags=re.S)
print(m.group(0) if m else "no import map")
print("link tags:", len(re.findall(r"<link ", text)), " img tags:", len(re.findall(r"<img ", text)),
      " css url()/@import:", len(re.findall(r"@import|:\s*url\(", text)))
