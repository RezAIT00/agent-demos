"""Manual inspection boards made directly from the final PNGs. No overlay or grading."""
from qa_frames import *
def read(k,f):
    with Image.open(ROOT/"frames"/k/f"{f:04d}.png") as im:
        return im.convert("RGB")
def main():
    low_priority()
    p=argparse.ArgumentParser()
    p.add_argument("first",type=int)
    p.add_argument("last",type=int)
    p.add_argument("--kind",choices=["beauty","wire","split"],default="beauty")
    p.add_argument("--rect",type=int,nargs=4,help="top-left x y, width and height in source pixels")
    p.add_argument("--name",default="opening")
    p.add_argument("--cols",type=int,default=4)
    p.add_argument("--seam",type=int,help="native width of each wipe strip, split at the exported wipe position")
    p.add_argument("--lock",help="use the named frozen CTRL export exclusively")
    p.add_argument("--tag",default="")
    args=p.parse_args()
    if any(not val.replace("_","").replace("-","").isalnum() for val in (args.name,args.tag or "auto")):p.error("bad output name")
    wipe,meta=fractions(False)
    if args.lock:
        if not args.lock.replace("_","").replace("-","").isalnum():p.error("invalid lock")
        wipe=json.loads((ROOT/"seat10/out"/args.lock/"scene.json").read_text(encoding="utf-8-sig"))["wipe"]
    if args.seam:args.kind="split"
    w,h=(args.seam,1080) if args.seam else args.rect[-2:] if args.rect else (384,216)
    n=args.cols
    board=Image.new("RGB",(n*(w+2),math.ceil((args.last+1-args.first)/n)*(h+21)),(15,20,26))
    d=ImageDraw.Draw(board)
    for f in range(args.first,args.last+1):
        ix=f-args.first
        x,y=(w+2)*(ix%n),(h+21)*(ix//n)
        split=round(1920*wipe[f-1])
        if args.kind=="split":
            im=read("beauty",f) if split<1920 else read("wire",f)
            if 0<split<1920:
                im.paste(read("wire",f).crop((0,0,split,1080)),(0,0))
        else:im=read(args.kind,f)
        if args.rect or args.seam:
            u,v=(max(0,min(1920-w,split-w//2)),0) if args.seam else args.rect[:2]
            tile=im.crop((u,v,u+w,v+h))
        else:tile=im.resize((w,h),Image.Resampling.LANCZOS)
        board.paste(tile,(x,y+19))
        caption=f"{f:04d}    "+(f"seam {split}" if args.kind=="split" else args.kind)
        d.text((x+5,y+1),caption,fill="#d6e1ec",font=font(12 if args.seam else 14))
        if args.seam:d.line((x+split-u,y+14,x+split-u,y+18),fill="#f4b26c",width=2)
    folder=HERE/"qa"/args.name
    folder.mkdir(parents=True,exist_ok=True)
    out=folder/f"{args.tag or args.kind}_{args.first:04d}_{args.last:04d}.png"
    png(board,out)
    print(out)
if __name__=="__main__":main()
