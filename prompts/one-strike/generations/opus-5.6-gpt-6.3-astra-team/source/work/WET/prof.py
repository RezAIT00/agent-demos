import sys,cProfile,pstats; sys.path.insert(0,'core'); sys.argv=sys.argv[:sys.argv.index('--')+1]+['lacq','dry']
src=open('work/WET/proxy.py').read(); pr=cProfile.Profile(); pr.enable(); exec(compile(src,'proxy','exec')); pr.disable(); pstats.Stats(pr).sort_stats('tottime').print_stats(14)
