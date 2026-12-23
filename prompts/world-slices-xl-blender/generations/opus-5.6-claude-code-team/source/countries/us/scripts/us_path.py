import sys,json,numpy as np;sys.path.insert(0,'countries/us/scripts')
from campath import *
from scipy import ndimage as nd
z=np.load('countries/us/cache/height.npy');dr=np.load('countries/us/cache/dr.npy');R=np.load('countries/us/cache/river.npy')
hz=lambda p:nd.map_coordinates(z,[p[:,1]/.5,(p[:,0]+520)/.5],order=1,mode='nearest')
P=[(-262,650,13),(-222,668,10),(-184,683,3),(-146,694,-34),(-112,700,-62),(-74,684,-94),(-50,671,-119),(-26,669,-136.5),(8,680,-141.8),(40,699,-141.8),(68,725,-141.5),(96,752,-134),(130,768,-106),(168,772,-58),(204,764,-14),(236,745,11),(262,716,13),(281,690,8),(300,655,-13)]
V=[(0,120,1),(.10,160),(.20,190),(.30,165),(.42,80),(.62,62),(.72,110),(.82,200),(.92,190),(1,120,1)]
L=[(0,(-150,735,-10)),(.08,(-120,740,-22)),(.17,(-25,720,-95)),(.26,(20,700,-128)),(.40,(60,735,-134)),(.52,(100,785,-130)),(.62,(135,810,-118)),(.70,(185,790,-80)),(.78,(232,745,-10)),(.85,(262,690,4)),(.92,(330,600,-12)),(1,(520,543,-34))]
if __name__=='__main__':
    pos,v,Lt,k=path('us',P,V,751);lk=looks(L);d=smooth_dir(pos,lk);g=hz(pos)
    print('length %.0f scale %.2f min clearance %.1f at f%d'%(Lt,k,(pos[:,2]-g).min(),751+(pos[:,2]-g).argmin()))
    for i in range(0,151,10): print(751+i,pos[i].round(0),'v%.0f'%v[i],'ground %.0f'%g[i],'clear %.1f'%(pos[i,2]-g[i]),'dr %.0f'%dr[int(pos[i,1]*2),int((pos[i,0]+520)*2)])
    B=bank(pos,mx=15);keys=[dict(f=751+i,pos=[round(float(x),3) for x in pos[i]],look=[round(float(x),3) for x in pos[i]+d[i]*60],lens=20,roll=round(float(B[i]),2)) for i in range(0,151,2)]
    json.dump(keys,open('countries/us/cache/cam.json','w'))
    yy=R[(R[:,1]>560)&(R[:,1]<800)];print('river',yy[::30].round(0).tolist())
    print('rims east y700..800:',[(y,[int(x) for x in np.arange(150,335,12) if True],hz(np.array([[x,y,0] for x in np.arange(150,335,12)],float)).round(0).tolist()) for y in(690,730,770)])
