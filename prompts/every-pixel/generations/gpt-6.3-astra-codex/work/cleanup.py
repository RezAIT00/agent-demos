"""Remove intermediate dumps once the film is verified. Keeps what rebuilding and the documents need."""
import shutil
from pathlib import Path

root = Path(__file__).resolve().parent.parent
work = root / 'work'
keep_files = {'base.txt', 'design.json', 'fitting.json', 'law.json', 'stats.json', 'syntax.mjs', 'test.mjs',
              'music.wav', 'ffprobe.json', 'playback.json', 'decodedMeans.json', 'adjacent.csv', 'concat.txt',
              'wrapup.md', 'gated.sh', 'gate2.sh', 'locker.sh', 'apply.py', 'sim420.py', 'cleanup.py', 'PROGRESS.md',
              'LOCKED', 'CHOSEN', 'parents-compare.json'}
keep_dirs = {'cache'}
freed = 0


def size(p):
    return sum(f.stat().st_size for f in p.rglob('*') if f.is_file()) if p.is_dir() else p.stat().st_size


for p in work.iterdir():
    if p.name == 'proof':
        for f in p.iterdir():
            if f.name not in ('live.json', 'survey.json'):
                freed += size(f); f.unlink()
        continue
    if (p.is_dir() and p.name in keep_dirs) or (p.is_file() and p.name in keep_files):
        continue
    freed += size(p)
    shutil.rmtree(p) if p.is_dir() else p.unlink()
for p in [root / '__pycache__']:
    if p.exists():
        freed += size(p); shutil.rmtree(p)
print('freed %.1f MB' % (freed / 2**20))
