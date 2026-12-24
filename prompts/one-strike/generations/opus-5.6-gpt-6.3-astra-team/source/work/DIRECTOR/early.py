"""grade finished farm frames as they land; print one line when a shot has its first test frames, and one when complete."""
import os,time,glob,json,subprocess,sys
P=sys.executable; st="work/DIRECTOR/early.json"
told=json.load(open(st)) if os.path.exists(st) else {}
N={"S01P":108,"S01":108,"S02":72,"S03":66,"S04":56,"S05":54,"S07":74,"S08":64,"S09":156,"S10":96}
END=time.time()+float(sys.argv[1])
def sheet(s,fs,tag):
    out=f"stills/DIRECTOR/{s}_{tag}.jpg"; subprocess.run([P,"work/DIRECTOR/sheet.py",out,"3","960","540"]+fs,capture_output=True); return out
while time.time()<END:
    try: ap=json.load(open("render/APPROVED.json"))
    except Exception: ap={}
    for s,n in N.items():
        ex=glob.glob(f"render/frames/{s}/[0-9][0-9][0-9][0-9].exr")
        if not ex or s=="S01P" and len(ex)<n: 
            if s!="S01P" or len(ex)<8: continue
        rv=str(ap.get(s,{}).get("rev",0)); gd=f"render/graded/{s}"; os.makedirs(gd,exist_ok=True)
        new=[]
        for e in ex:
            g=f"{gd}/{os.path.basename(e)[:4]}.png"
            if os.path.exists(g) and os.path.getmtime(g)<os.path.getmtime(e): os.remove(g)
            if not os.path.exists(g): new.append(g)
        first=f"{s}r{rv}first"; done=f"{s}r{rv}done"
        want=5
        if new and (len(new)>=8 or (first not in told and len(ex)>=want) or len(ex)>=n):
            r=subprocess.run([P,"post/grade.py","--shot",s,"--in-dir",f"render/frames/{s}","--out-dir",gd,"--jobs","2","--missing"],capture_output=True,text=True)
            if r.returncode: print(f"{s}: GRADE FAILED {r.stderr[-300:]}",flush=True)
        gs=sorted(glob.glob(f"{gd}/[0-9]*.png"))
        if first not in told and len(gs)>=want:
            told[first]=1; print(f"{s} rev {rv}: first {len(gs)} frames graded -> {sheet(s,gs[:9],'first'+rv)}",flush=True)
        tk=f"{s}r{rv}t"
        if tk not in told: told[tk]=time.time()
        need=[]
        for part in str(ap.get(s,{}).get("frames","")).split(","):
            if part.strip():
                a=[int(q) for q in part.split("-")]; need+=range(a[0],a[-1]+1)
        fresh=all(os.path.exists(f"render/frames/{s}/{q:04d}.exr") and os.path.getmtime(f"render/frames/{s}/{q:04d}.exr")>told[tk] for q in need)
        if done not in told and fresh and len(gs)>=n and len(ex)>=n:
            told[done]=1
            fr=int(os.path.basename(gs[0])[:4]); c=f"render/clips/{s}_final.mp4"; os.makedirs("render/clips",exist_ok=True)
            subprocess.run(["ffmpeg","-v","error","-y","-framerate","24","-start_number",str(fr),"-i",f"{gd}/%04d.png","-c:v","libx264","-crf","14","-preset","fast","-pix_fmt","yuv420p",c])
            k=max(1,len(gs)//12); print(f"{s} rev {rv}: ALL {len(gs)} graded, clip {c}, sheet {sheet(s,gs[::k][:15],'done'+rv)}",flush=True)
        json.dump(told,open(st,"w"))
    time.sleep(8)
