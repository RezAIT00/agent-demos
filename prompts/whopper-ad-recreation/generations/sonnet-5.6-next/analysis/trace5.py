import numpy as np, json, cv2
exec(open('trace.py').read().split("if __name__ == '__main__':")[0].replace("HERE = os.path.dirname(os.path.abspath(__file__))","HERE='.'"))
im=load(376)
L=im@np.array([0.2126,0.7152,0.0722],np.float32)
r,g,b=im[...,0],im[...,1],im[...,2]
def poly_mask(pts):
    m=np.zeros((1080,1920),np.uint8); cv2.fillPoly(m,[np.array(pts,np.int32)],1); return m.astype(bool)
# visible paper (excluding the burger), hand-traced polygon
PAPER=[(0,668),(120,640),(130,760),(230,880),(420,932),(640,905),(900,862),(1105,742),(1175,600),(1180,368),(1420,352),(1650,322),(1790,340),(1920,372),(1920,846),(1850,880),(1700,1080),(0,1080)]
pm=poly_mask(PAPER)
json.dump(PAPER,open('crops/paper.json','w'))
# ink: much darker than the local paper/teal around it
bg=cv2.dilate(cv2.GaussianBlur(L,(0,0),1.0),np.ones((31,31),np.uint8)); bg=cv2.GaussianBlur(bg,(0,0),9)
ink=((bg-L)>40)&(L<66)
# teal: greener than red
teal=((g-r)>7)&(L>=62)&(L<175)
teal=cv2.morphologyEx(teal.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)).astype(bool)
teal=(teal|(ink&cv2.dilate(teal.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)))&pm
def clean(m,amin,hole):
    m=m.astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(m,8)
    for i in range(1,n):
        if st[i][4]<amin: m[lab==i]=0
    inv=1-m
    n,lab,st,_=cv2.connectedComponentsWithStats(inv,4)
    for i in range(1,n):
        if st[i][4]<hole: m[lab==i]=1
    return m.astype(np.float32)
save('wrap_teal', trace(clean(teal,900,500),(0,320,1920,760),up=2,blur=1.4,eps=2.2,min_area=500,corner_deg=48), 376)
textroi=poly_mask([(1000,905),(1700,655),(1795,690),(1330,1035),(1100,1015)])
save('wrap_title', trace(clean(ink&textroi,40,6),(990,650,820,390),up=4,blur=0.9,eps=1.5,min_area=8,corner_deg=40), 376)
icons=poly_mask([(1370,1080),(1400,985),(1500,905),(1640,835),(1760,765),(1800,735),(1900,735),(1880,800),(1760,860),(1640,905),(1545,985),(1500,1070)])
save('wrap_icons', trace(clean(ink&icons,10,3),(1370,730,540,350),up=4,blur=0.8,eps=1.4,min_area=3,corner_deg=40), 376)
lines=poly_mask([(1600,960),(1625,930),(1760,870),(1920,780),(1920,860),(1850,885),(1730,1060),(1620,1020)])|poly_mask([(1795,715),(1830,680),(1920,665),(1920,760),(1840,740)])
save('wrap_lines', trace(clean(ink&lines,12,3),(1590,660,330,400),up=4,blur=0.8,eps=1.4,min_area=3,corner_deg=40), 376)
# colour flash in the 'E' of WHOPPER
yellow=(r>130)&(g>100)&(b<80)&((r-b)>70)&((g-b)>45)
red=(r>130)&(g<75)&(b<75)
win=poly_mask([(1500,690),(1650,690),(1650,775),(1500,775)])
save('wrap_yellow', trace(clean(yellow&win,20,10),(1495,685,165,100),up=4,blur=0.8,eps=1.3,min_area=8), 376)
save('wrap_red', trace(clean(red&win,20,10),(1495,685,165,100),up=4,blur=0.8,eps=1.3,min_area=8), 376)
preview(['wrap_teal'],'crops/tr_wrapT.png',bg=(190,180,175))
preview(['wrap_title','wrap_icons','wrap_lines'],'crops/tr_wrapI.png',bg=(20,20,20))
