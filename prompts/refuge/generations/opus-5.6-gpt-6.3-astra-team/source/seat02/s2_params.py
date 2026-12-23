import numpy as np
R=0.030; L=0.8776882334500516   # refreshed by s2_centerlines / asserted in s2_hoses
S_IMP=0.1789; TH_IMP=1.0
CR0,CR1=0.163,0.362              # crack start/end along hose
S0,S1=0.10,0.42                  # data map window
TEXT="FLEX  EP / CR  70 V"; TEXT_S=0.139; TEXT_TH=93.0; TEXT_CAP=0.0125
S_PULL,TH_PULL,PULL_HALF=0.228,88.0,0.150; PULL_VEC=(0.010,-0.022,0.038)
STRIPE_TH=134.0; STRIPE_W=0.0062
_cs=np.array([0.0,.160,.1789,.198,.225,.262,.300,.335,.362,1.0]); _ct=np.array([-2.,-1.,1.,19.,41.,50.,46.,54.,57.,57.])
def crack_theta(s):
    s=np.asarray(s,float)
    from_ = np.interp(s,_cs,_ct)
    # smooth by averaging neighbours, then small wander
    o=np.linspace(-.010,.010,11); sm=np.mean([np.interp(s+d,_cs,_ct) for d in o],0)
    env=np.clip((s-CR0)/.02,0,1)*np.clip((CR1-s)/.02,0,1)
    k=np.clip(1-np.abs(s-S_IMP)/.01,0,1)
    w=2.2*np.sin(s*210+1.0)+1.5*np.sin(s*433+2.0)+.9*np.sin(s*901)
    return sm*(1-k)+from_*k+w*env*(1-k)
