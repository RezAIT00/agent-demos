from pathlib import Path
import math,html,json
pairs=[('Japan','Italy','Fuji','Venetian lagoon','Rail and volcanic strait','Torii · five roofs','San Marco · market'),('Egypt','Norway','Giza plateau','Lofoten peaks','Two keels and water','Khafre · sailboat','Rorbu · trawler'),('Iceland','Indonesia','Ice and basalt','Agung','Suspended lenses','Falls · geyser','Meru · paddies'),('Brazil','China','Granite domes','Victoria Peak','Rotating lift','Cable car · court','Tower · tram'),('United States','Peru','Layered buttes','Huayna Picchu','Opposed waterfalls','Watchtower · mules','Terraces · stone rooms'),('India','Mexico','Agra gardens','Bellas Artes','Monarch chamber','Marble · reflecting pool','Canals · painted boats'),('Australia','France','Uluru','Seine','Iron cables','Harbour · sails','Lattice · viaduct'),('Kenya','Canada','Mara grassland','BC inlet','Paired migrations','Herd · balloon','Lions Gate · orcas')]
cols=['567f58','d89651','70999d','4d906e','c86941','93a755','b75b3a','c79947','a9926f','426067','5f924a','5d8a8c','759759','b57868','788e70','37675b']
data=json.loads(Path('qa/clearance.json').read_text())
out=Path('atlas');out.mkdir(exist_ok=True)
for i,(a,b,m,n,c,x,y) in enumerate(pairs):
 s=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1040" viewBox="0 0 1600 1040"><rect width="1600" height="1040" fill="#0d1e29"/>']
 def txt(x,y,t,size=20,col='dce8e6',align='start'):
  s.append(f'<text x="{x}" y="{y}" text-anchor="{align}" font-family="Segoe UI, sans-serif" fill="#{col}" font-size="{size}">{html.escape(t)}</text>')
 def path(points,fill='none',stroke='b7d2cd',w=1,closed=True):
  pts=' '.join(f'{x:.1f},{y:.1f}' for x,y in points)
  shape='polygon' if closed else 'polyline'
  s.append(f'<{shape} points="{pts}" fill="{fill}" stroke="#{stroke}" stroke-width="{w}"/>')
 def mark(x,y,c='ffcf86',r=5):s.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#{c}"/>')
 def line(x,y,X,Y,c='99b8b7',w=1):path([(x,y),(X,Y)],'none',c,w,False)
 txt(56,63,f'0{i+1}    /    {a}   +   {b}',38);txt(1542,59,'WORLD SLICES    /    LOCAL METRES',19,'e5c695','end')
 line(56,92,1544,92,'42606c')
 for j in [0,1]:
  C=306+759*j;sc=.138
  txt(C-214,140,('A     '+a if j==0 else 'B     '+b),27)
  def proj(x,z):return C+x*sc,129+z*sc
  def arc(r):return [proj(r*math.sin((k/80-.5)*math.pi/4),r*math.cos((k/80-.5)*math.pi/4)) for k in range(81)]
  path(arc(500)+arc(3600)[::-1],'#'+cols[i+8*j])
  path(arc(3140)+arc(3600)[::-1],'#207d8d','65b7bd')
  for k in [1000,1500,2000,2500,3000]:path(arc(k),'none','b9d4ba',.75,False)
  line(*proj(0,500),*proj(0,3600),'d9bb7a',1.7)
  for k in [-1,1]:
   for l in range(6):
    u=k*(225+65*l);line(*proj(u,2490),*proj(u,2980),'3a4747',4.3)
  for label,z,v in [('Shaft · 500 m',500,0),(m if not j else n,1650,0),(x if not j else y,2820,0),('Quay workshop',3010,(-160 if i==0 and j else 109 if i==6 and not j else 160)),('Cut · 3600 m',3590,0)]:
   X,Y=proj(v,z);mark(X,Y);yt=Y+(15 if z==3010 else 0);line(X,Y,C+195,yt,'ffe1ad');txt(C+205,yt+5,label,16,'ffdfad')
  line(C-192,636,C-54,636,'ffffff',3);txt(C-192,663,'1 km',16)
 line(56,691,1544,691,'42606c');txt(58,739,'RADIAL SECTION    /    '+c,24,'efcf96')
 # 3100 m longitudinal axis and 900 m depth, with vertical compression for print.
 X=lambda z:90+(z-500)*.431;Y=lambda h:866-h*.17
 def surf(j,t):return (1 if not j else -1)*(450+[445,97,271,256,144,88,150,84,19,339,365,263,256,156,106,290][i+8*j]*(.67+.15*math.sin(t*27+i)+.18*math.sin(51*t))*math.sin(math.pi*t)**2)
 path([(X(500+3100*t/100),Y(surf(0,t/100))) for t in range(101)]+[(X(500+3100*t/100),Y(surf(1,t/100))) for t in range(100,-1,-1)],'#75574c','9b8171')
 for h in [-310,-170,0,140,310]:path([(X(500+31*k),Y(h+17*math.sin(k/6+i))) for k in range(101)],'none','c39370',1.7,False)
 for k in [-1,1]:line(X(3070),Y(k*450),X(3590),Y(k*450),'45c1cf',7)
 line(X(500),866,X(3600),866,'ffda96',1)
 path([(X(z),Y(h)) for z,h in [(3410,-62),(3600,-62),(3600,62),(3410,62)]],'#0d1e29','ffd595',1.5)
 for label,h in [('A   +450',450),('Axle   0',0),('B   −450',-450)]:txt(1533,Y(h)+5,label,15,'e3ded2','end')
 txt(60,1013,'Concept plans. The B plan uses its own local left and right. Profiles and chamber apertures are schematic.',17,'9cb8c2')
 txt(1536,1013,'RIM   /   '+str(i+1),16,'e5c695','end')
 s.append('</svg>');(out/f'{i+1:02d}-{a.replace(" ","-")}-{b}.svg').write_text('\n'.join(s),encoding='utf8')
