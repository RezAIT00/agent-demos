import sys,json,numpy as np;sys.path[:0]=['countries/us/scripts','countries/in/scripts','shared']
from campath import *
import layout as Y
q=lambda s,n,z:(*Y.xy(s,n),z);w=lambda i,l,z:(*(Y.E0+Y.m*i+Y.e*l),z);c=lambda t,n,z:(*(Y.C0+Y.SB*t+Y.SN*n),z)
P=[w(-22,0,-29),w(-2,0,-22.5),w(11,0,-10.5),w(24,0,3.6),c(16,0,8.2),c(48,0,8.0),c(80,0,6.6),q(0,0,5.9),q(28,0,4.4),q(58,0,2.95),q(95,0,2.8),q(122,1.5,3.4),(-22,766,6.5),(17,739,12),(52,708,17.5),(98,681,21),(165,661,21),(243,647,18),(300,634,15.4)]
V=[(0,120,1),(.05,118),(.15,100),(.30,104),(.42,96),(.55,66),(.66,70),(.80,150),(.92,215),(1,120,1)]
L=[(0,(-215,668,-8)),(.07,(-205,672,4)),(.15,(-150,703,9)),(.30,(-100,735,7)),(.44,(*Y.T,24)),(.58,(*Y.T,29)),(.70,(*(Y.T-Y.a*10),27)),(.78,(75,800,22)),(.85,(150,715,16)),(.92,(300,625,14)),(1,(560,526,14))]
if __name__=='__main__':
    pos,v,Lt,k=path('in',P,V,901);lk=looks(L);d=smooth_dir(pos,lk,2.5);print('length %.0f scale %.2f'%(Lt,k))
    for i in range(0,151,8): s_,q_=Y.sq(*pos[i,:2]);print(901+i,pos[i].round(1),'v%.0f'%v[i],'s,q %.0f %.0f'%(s_,q_),'edge %.0f'%Y.edge(*pos[i,:2]))
    B=bank(pos,mx=20)*Y.smooth(66,84,np.arange(151.))+0*bank(pos);json.dump([dict(f=901+i,pos=[round(float(x),3) for x in pos[i]],look=[round(float(x),3) for x in pos[i]+d[i]*60],lens=20,roll=round(float(B[i]),2)) for i in range(0,151,2)],open('countries/in/cache/cam.json','w'))
