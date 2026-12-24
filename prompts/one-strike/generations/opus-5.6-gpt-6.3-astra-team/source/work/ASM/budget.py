# frames, s/frame with haze, without haze, source (M measured alone, D dry run, E estimate)
T={"S01P":(108,8,8,"E"),"S01":(108,8,8,"E"),"S02":(72,8,6,"E"),"S03":(66,11.3,8.0,"M"),"S04":(56,7,6,"E"),"S05":(54,8,7,"E"),"S06":(108,3.0,3.0,"M"),"S07":(74,4.3,2.0,"M old"),"S08":(64,14,11,"D/E"),"S09":(156,13.5,7.6,"M"),"S10":(96,14.8,8.8,"M")}
a=sum(n*x for n,x,_,_ in T.values()); b=sum(n*y for n,_,y,_ in T.values()); N=sum(v[0] for v in T.values())
print(N,"frames; with haze %.0f min (%.1f s/frame); haze in grade %.0f min (%.1f)"%(a/60,a/N,b/60,b/N))
