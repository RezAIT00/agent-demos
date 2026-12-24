import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import json,sys,numpy as np; sys.path.insert(0,'work/CAM')
from smooth import Rm,curves
SH=json.load(open('core/shots.json')); D={k:json.load(open(f'core/cams/{k}.json')) for k in SH}
def pr(k,f,p):
    e=D[k]['f'][f]; R=Rm(np.array([e['quat']]))[0]; d=np.subtract(p,e['loc'])@R; z=-d[2]; s=e['lens']/36/z; return .5+d[0]*s, .5-d[1]*s*16/9, z
P=lambda k,n:SH[k]['points'][n]
SUB={'S01':dict(lantern=[0,17,3.15],A=P('S01','A_face'),B=P('S01','B_face')),'S02':dict(eye=P('S02','eye'),mouth=P('S02','mouth')),'S03':dict(eye=P('S03','eye'),fang=P('S03','fang_tip')),'S04':dict(tsuba_or_mouth=P('S04','tsuba')),
 'S05':dict(foot=P('S05','foot')),'S06':dict(drop=P('S06','split')),'S07':dict(steel=P('S07','ji')),'S08':dict(cross=P('S08','cross'),A=P('S08','A_mask'),B=P('S08','B_mask')),'S09':dict(cross=P('S09','cross'),A=P('S09','A_mask'),B=P('S09','B_mask')),'S10':dict(B=[-1.7,0,1.7],A=[1.7,0,.9],mask=P('S10','mask_land'))}
K=sorted(SH)
for a,b in zip(K,K[1:]):
    n=SH[a]['frames']; s=lambda k,f:'  '.join(f"{m} ({x:.2f},{y:.2f})" for m,q in SUB[k].items() for x,y,z in [pr(k,f,q)] if z>0)
    ca,cb=curves(a),curves(b); v=lambda c,i:f"push {c['push'][i]+c['zoom'][i]:+.1f} travel {c['travel'][i]:.1f} subj ({c['subj_x'][i]:+.1f},{c['subj_y'][i]:+.1f}) roll {c['roll'][i]:+.1f}"
    print(f"{a}>{b}\n   out {s(a,n)} | {v(ca,-1)}\n   in  {s(b,1)} | {v(cb,0)}")
