"""Switch the complete beauty directory while preserving the original 19 pictures."""
from drop_compare import *
import os,shutil
from launch import valid
live=ROOT/'frames'/'beauty'
fresh=ROOT/'frames'/'_ready_drops256'
archive=ROOT/'frames'/'_old_A2'/'beauty'
prior=d/'before_swap'
def publish():
    assert len(json.loads((d/'joins.json').read_text()))==23
    assert live.resolve()==ROOT.resolve()/'frames'/'beauty'
    assert fresh.resolve()==ROOT.resolve()/'frames'/'_ready_drops256'
    assert prior.resolve()==ROOT.resolve()/'seat10'/'out'/'drops256'/'before_swap'
    assert not any(p.exists() for p in (fresh,archive,prior))
    upgrades={f'{f:04}.png' for f in range(34,53)}
    assert set(p.name for p in (d/'beauty').glob('*.png'))==upgrades
    assert len(list(live.iterdir()))==662
    for name in upgrades:
        p=d/'beauty'/name
        assert valid(p,(1920,1080)) and valid(live/name,(1920,1080))
        assert load_frame(p).shape==(1080,1920,3)
    archive.mkdir(parents=True,exist_ok=False)
    fresh.mkdir()
    for src in live.iterdir():
        assert src.is_file() and src.suffix=='.png'
        if src.name in upgrades:
            os.link(src,archive/src.name)
            os.link(d/'beauty'/src.name,fresh/src.name)
        else:os.link(src,fresh/src.name)
    assert len(list(fresh.iterdir()))==662 and len(list(archive.iterdir()))==19
    live.rename(prior)
    try:fresh.rename(live)
    except BaseException:
        prior.rename(live)
        raise
    assert all((live/p).samefile(d/'beauty'/p) and (prior/p).samefile(archive/p) for p in upgrades)
    print('Switched 19 approved beauty frames. Backup',archive)
if __name__=='__main__':publish()
