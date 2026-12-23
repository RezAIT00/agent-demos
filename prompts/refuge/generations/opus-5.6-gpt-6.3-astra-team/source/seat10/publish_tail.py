"""Validate an alternate ending. If the previous ending already exists, switch whole directories.
Both the previous files and the staged C2 ending are preserved. No individual version is mixed.
"""
from pathlib import Path
import os,sys,hashlib,json
sys.dont_write_bytecode=True
from launch import HERE,ROOT,valid
from composite import cv2
def publish(lock,expected):
    d=HERE/'out'/lock
    assert d.resolve().parent==(HERE/'out').resolve()
    assert hashlib.sha256((d/'master.blend').read_bytes()).hexdigest()==expected.lower()
    stage=d/'staged'/'beauty'
    paths=[stage/f'{f:04}.png' for f in range(694,721)]
    assert set(paths)==set(stage.glob('*.png'))
    live=ROOT/'frames'/'beauty'
    assert live.resolve().parent==(ROOT/'frames').resolve()
    previous=None
    for p in paths:
        assert valid(p,(1920,1080)),p
        im=cv2.imread(str(p),cv2.IMREAD_GRAYSCALE)
        assert im is not None and im.shape==(1080,1920) and im.mean()>4,p
        if previous is not None:assert cv2.absdiff(previous,im).any(),p
        previous=im
    old=[live/p.name for p in paths if (live/p.name).exists()]
    if all((live/p.name).exists() and p.samefile(live/p.name) for p in paths):
        print('Ending already published');return
    if not old:
        # There is no previous ending. Only link the frames after all 27 have passed.
        for p in paths:os.link(p,live/p.name)
    else:
        assert len(old)==27,'Incomplete previous ending'
        fresh=live.with_name('_beauty_with_C2')
        backup=live.with_name('_beauty_before_C2')
        assert not backup.exists() and not fresh.exists()
        fresh.mkdir()
        for p in live.iterdir():
            assert p.is_file() and p.suffix=='.png',p
            os.link(stage/p.name if p in old else p,fresh/p.name)
        assert sorted(p.name for p in fresh.iterdir())==sorted(p.name for p in live.iterdir())
        live.rename(backup)
        try:fresh.rename(live)
        except BaseException:
            backup.rename(live)
            raise
    assert all(p.samefile(live/p.name) for p in paths)
    print('Published 27 validated frames from',d)
if __name__=='__main__':
    publish(*sys.argv[1:])
