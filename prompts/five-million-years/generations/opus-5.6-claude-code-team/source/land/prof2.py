import cProfile, pstats, sim, numpy as np, sys
r=sim.Run(dict(sim.P),float(sys.argv[1]))
pr=cProfile.Profile(); pr.enable(); r.go(9,lambda k,t,s:None,np.array([float(x) for x in sys.argv[2].split(",")])); pr.disable()
pstats.Stats(pr).sort_stats("tottime").print_stats(10)
