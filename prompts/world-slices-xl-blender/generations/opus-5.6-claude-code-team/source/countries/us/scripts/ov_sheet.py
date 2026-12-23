"""Contact sheet of thumbnails. ov_sheet.py dir out.jpg maxn sortkey cat..  (only CC-BY / CC0)"""
import sys,json,io,os,urllib.request,concurrent.futures as cf
from PIL import Image,ImageDraw
d,out,n=sys.argv[1],sys.argv[2],int(sys.argv[3]);cats=sys.argv[4:]
idx=json.load(open(d+'/ov_index.json'))
bad=('forza','gta','nfs','need for speed','ripped','rip ','assetto','beamng','gran turismo','from the game','ubisoft','sketchup','low poly','lowpoly','low-poly','roblox','minecraft','csgo','voxel','cartoon','toon')
rows=[(u,a) for u,a in idx.items() if a['cat'] in cats and a['lic'] in ('by','cc0') and not any(b in (a['name']+' '+a['desc']+' '+' '.join(a['tags'])).lower() for b in bad) and (a['size'] or 0)<90e6]
rows.sort(key=lambda r:-(r[1]['likes'] or 0));rows=rows[:n]
def g(r):
    try: return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(r[1]['thumb'],headers={'User-Agent':'python'}),timeout=30).read())).convert('RGB').resize((240,136))
    except Exception as e: return Image.new('RGB',(240,136),'red')
with cf.ThreadPoolExecutor(16) as ex: im=list(ex.map(g,rows))
c=7;S=Image.new('RGB',(c*240,((len(rows)+c-1)//c)*166),'black');D=ImageDraw.Draw(S)
for i,((u,a),t) in enumerate(zip(rows,im)):
    x,y=i%c*240,i//c*166;S.paste(t,(x,y));D.text((x+3,y+138),f"{u[:6]} {a['name'][:30]}",fill='white');D.text((x+3,y+151),f"{(a['faces'] or 0)//1000}k {int((a['size'] or 0)/1e6)}MB t{a['tex']} {a['lic']} L{a['likes']}",fill='yellow')
S.save(out,quality=85);print(len(rows),S.size)
