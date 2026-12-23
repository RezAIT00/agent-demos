"""sheet of the last second: approved f720 beside the new one. args: tag"""
import sys
from PIL import Image, ImageDraw, ImageFont
import numpy as np
T=sys.argv[1]; P=lambda k: Image.open('tests/%s.png'%k).convert('RGB'); ft=ImageFont.truetype('arial.ttf',24)
o=Image.new('RGB',(1920,1620)); d=ImageDraw.Draw(o)
for n,k,x,y,w in [('f720 APPROVED','e1_base_720',0,0,960),('f720 NEW (light_end)',T+'_720',960,0,960),('f707',T+'_707',0,540,960),('f712',T+'_712',960,540,960),('f693','e1_693',0,1080,640),('f699',T+'_699',640,1080,640),('f703',T+'_703',1280,1080,640)]:
    o.paste(P(k).resize((w,w*9//16),1),(x,y)); d.text((x+10,y+8),n,fill=(255,235,120),font=ft)
o=o.crop((0,0,1920,1440)); o.save('tests/light_end_sheet.png')
a=np.asarray(P('e1_base_720'),float); b=np.asarray(P(T+'_720'),float); lin=lambda x:(x/255)**2.2; lum=lambda x: lin(x)@np.array([.2126,.7152,.0722])
for nm,(x0,x1,y0,y1) in {'A cheek':(305,385,240,290),'A blue wing':(210,320,290,370),'A breast':(330,385,290,380),'B head':(620,695,185,222),'B breast':(605,650,270,360),'B back':(660,740,200,290),'nest inside':(360,600,365,410),'nest front':(300,700,450,530),'wall at lamp':(390,470,110,210),'right rods':(870,930,120,400),'left edge':(0,120,60,300),'lamp glass':(475,555,180,260)}.items():
    p,q=a[y0:y1,x0:x1],b[y0:y1,x0:x1]; print('%-13s approved %s new %s  light x%.2f'%(nm,p.mean((0,1)).round().astype(int),q.mean((0,1)).round().astype(int),lum(q).mean()/lum(p).mean()))
print('clipped (all channels >250): %.4f%%'%(100*(b.min(2)>250).mean()),' near black (<6): approved %.1f%% new %.1f%%'%(100*(a.max(2)<6).mean(),100*(b.max(2)<6).mean()))
