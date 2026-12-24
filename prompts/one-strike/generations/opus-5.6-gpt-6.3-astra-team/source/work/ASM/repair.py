# repair.py SID : dot repair over a finished shot; originals stay in render/frames/_old/SID_raw. Safe to run twice (always starts from the original).
import sys,os,glob,shutil; sys.path.insert(0,'render'); import despeckle; from concurrent.futures import ProcessPoolExecutor
sid=sys.argv[1]; D=f'render/frames/{sid}'; O=f'render/frames/_old/{sid}_raw'
def one(p):
    n=os.path.basename(p); o=os.path.join(O,n)
    if not os.path.exists(o): shutil.copy2(p,o+'.t'); os.replace(o+'.t',o)
    return int(n[:4]),despeckle.fix(o,p)
if __name__=='__main__':
    os.makedirs(O,exist_ok=True)
    with ProcessPoolExecutor(4) as ex: r=sorted(ex.map(one,sorted(glob.glob(D+'/[0-9]*.exr'))))
    v=[x for _,x in r]; print(sid,len(r),'frames repaired, pixels per frame min/mean/max',min(v),sum(v)//len(v),max(v))
