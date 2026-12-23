"""Regression fixtures for the independent, CPU-only source-frame checks."""
import tempfile, unittest
from types import SimpleNamespace
import qa_frames as qa
from qa_frames import Image, np, Path, Frame

class PictureChecks(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(dir=qa.HERE)
        self.base=Path(self.temp.name)
        self.image=Image.open(qa.ROOT/"frames/preview_beauty/0085.png").convert("RGB")
    def tearDown(self):
        self.temp.cleanup()
    def test_schedule(self):
        wipe,_=qa.fractions(True)
        a=qa.limits(1,720,True,wipe)
        self.assertEqual((len(a["beauty"]),len(a["wire"])),(331,116))
        b=qa.limits(1,108,False,wipe)
        self.assertEqual(b["wire"],list(range(56,109)))
        self.assertEqual(b["beauty"],list(range(1,109)))
        c=qa.limits(109,720,False,wipe)
        for f in (289,317,510,538):
            self.assertNotIn(f,c["beauty"])
            self.assertIn(f,c["wire"])
    def test_decode(self):
        path=self.base/"test.png"
        self.image.save(path)
        self.assertEqual(qa.verify(path,self.image.size).size,(960,540))
        with self.assertRaises(ValueError):qa.verify(path,(1920,1080))
        data=bytearray(path.read_bytes())
        path.write_bytes(data[:-38])
        with self.assertRaises(ValueError):qa.verify(path,(960,540))
        data[data.index(b"IDAT")+50]^=1
        path.write_bytes(data)
        with self.assertRaises((OSError,SyntaxError,ValueError)):qa.verify(path,(960,540))
    def test_frame_and_pair(self):
        a=Frame(self.image)
        b=Frame(self.image.copy())
        c=Frame(Image.new("RGB",self.image.size,(2,3,0)))
        d=Frame(Image.new("RGB",self.image.size,(10,125,0)))
        self.assertIn("near_black",c.stats()["flags"])
        self.assertEqual(qa.pair(a,b,a.stats(),b.stats())["freeze"],"duplicate")
        jump=qa.pair(c,d,c.stats(),d.stats())
        self.assertEqual(set(qa.abnormal({2:jump},1)[0]["flags"]),{"dy","chroma","mad"})
    def test_motion_and_artifacts(self):
        pixels=np.asarray(self.image)
        a,c=[Frame(Image.fromarray(np.roll(pixels,(i*4,i*6),axis=(0,1)))) for i in (-1,1)]
        b=Frame(self.image)
        for im,d in ((a,-1),(c,1)):
            raw,med=qa.motion(b,im)
            score=(med[8:25,20:42]==(4*d,6*d)).all(axis=2).mean()
            print("inlier fraction on moving hose",round(score,3))
            self.assertGreater(score,.65)
        pristine=qa.temporal(a,b,c)
        marked=pixels.copy()
        marked[131,741]=[255,255,255]
        marked[91,142]=[240,0,230]
        marked[365:405,711:751]=[21,248,22]
        flagged=qa.temporal(a,Frame(Image.fromarray(marked)),c)
        coords=[(p["x"],p["y"]) for p in flagged["spots"]["points"]]
        self.assertIn((741,131),coords)
        self.assertIn((142,91),coords)
        pop=flagged["pops"]["points"][0]
        self.assertLess(max(abs(pop["x"]-731),abs(pop["y"]-385)),12)
        print("pop score before/after",pristine["pops"]["points"][:1],pop)
        self.assertGreater(pop["score"],80)
    def test_registration(self):
        a=Frame(self.image)
        wire=Image.open(qa.ROOT/"frames/preview_wire/0085.png").convert("RGB")
        correct=qa.align(a,Frame(wire),.57)
        shift=np.roll(np.asarray(wire),(3,-6),axis=(0,1))
        moved=qa.align(a,Frame(Image.fromarray(shift)),.57)
        for d,v in (("dx",-6),("dy",3)):
            self.assertLessEqual(abs(correct["global_fit"][d]),1)
            self.assertLessEqual(abs(moved["global_fit"][d]-v),1)
        self.assertLess(correct["score"],.5)
        self.assertGreater(moved["score"],2)
    def test_partial_and_replaced(self):
        # Simulate out-of-order arrival plus replacement, without using the production tree.
        opts=SimpleNamespace(root=self.base,preview=True,name="fixture",start=1,end=7,fresh=True,top=0)
        old=qa.HERE
        qa.HERE=self.base
        try:
            folder=self.base/"preview_beauty"
            folder.mkdir()
            self.image.save(folder/"0001.png")
            self.image.save(folder/"0007.png")
            (folder/"0003.png").write_bytes(b"truncated")
            s=qa.Scan(opts)
            s.scan()
            r=s.report()
            self.assertEqual(r["summary"]["missing"]["beauty"],[5])
            self.assertIn(3,r["invalid"]["beauty"])
            self.assertEqual(r["summary"]["identical"]["beauty"],[[1,7]])
            for f in (3,5,7):Image.fromarray(np.roll(np.asarray(self.image),f,axis=1)).save(folder/f"{f:04d}.png")
            s.scan()
            r=s.publish()
            self.assertEqual(r["triples"]["beauty"],2)
            self.assertFalse(s.invalid)
            self.assertFalse(r["identical"]["beauty"])
            opts.fresh=False
            cached=qa.Scan(opts)
            self.assertFalse(cached.scan())
            self.assertEqual(cached.report()["summary"],r)
        finally:qa.HERE=old
if __name__=="__main__":
    qa.low_priority()
    unittest.main(verbosity=2)
