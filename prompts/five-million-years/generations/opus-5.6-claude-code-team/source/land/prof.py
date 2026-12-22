import cProfile, pstats, sim, numpy as np, sys
r=sim.Run(dict(sim.P),4.0); r.erupt(6.5); r.t=9.6; r.sub(9.6)
pr=cProfile.Profile(); r.skins(0,9.6); r.erode(.003,9.6)
pr.enable(); r.go(10.0,lambda k,t,s:None,np.array([9.6,9.8,10.0])); pr.disable()
pstats.Stats(pr).sort_stats("tottime").print_stats(16)
