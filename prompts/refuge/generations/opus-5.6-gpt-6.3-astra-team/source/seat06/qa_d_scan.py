"""CPU-only D verification. Single source poller. Read its cached manifest for inspections."""
from qa_frames import *
from types import SimpleNamespace
class NewBirds(Scan):
    def load_wipe(self):
        src=ROOT/'seat10/out/birds2/scene.json'
        now=json.loads(src.read_text(encoding='utf-8-sig'))['wipe']
        changed=now!=self.wipe
        self.expected={'beauty':list(range(539,721)), 'wire':list(range(486,556))}
        self.meta={'birds2':str(src.relative_to(ROOT))}
        self.wipe=now
        return changed
def make():
    return NewBirds(SimpleNamespace(start=486,end=720,root=ROOT/"frames/birds2",preview=False,name="birds2",fresh=False,top=12))
def main():
    low_priority()
    s=make()
    while True:
        t=time.monotonic()
        log("scan")
        changed=s.scan()
        summary=s.publish()
        log("decoded",summary["decoded"],"invalid",summary["invalid"],"dupes",summary["identical"])
        if len(s.stamps)==252 or clock()>="15:39:15":break
        time.sleep(max(0,62.-(time.monotonic()-t)))
    log("Scan ended")
if __name__=='__main__':main()
