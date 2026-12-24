"""What the listener gets: the mix as AAC 320k in an MP4, as tools/encode.py writes it, measured with ffmpeg's ebur128 (needs no Python packages).   python -B aac.py ../preview/mix_v3.wav [192k]"""
import re
import subprocess
import sys
from pathlib import Path

src = Path(sys.argv[1]).resolve(); rate = sys.argv[2] if len(sys.argv) > 2 else "320k"; tmp = src.with_suffix(".aac_test.m4a")
run = lambda *a: subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *a], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr  # noqa: E731
run("-i", str(src), "-c:a", "aac", "-b:a", rate, "-ar", "48000", str(tmp))
for name, f in (("wav", src), (f"aac {rate}", tmp)):
    t = run("-i", str(f), "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"); t = t[t.rfind("Summary"):]
    print(f"{name:9} {re.search(r'I:\s+(-?[\d.]+)', t)[1]} LUFS, range {re.search(r'LRA:\s+([\d.]+)', t)[1]} LU, true peak {re.search(r'Peak:\s+(-?[\d.]+)', t)[1]} dBTP")
tmp.unlink()
