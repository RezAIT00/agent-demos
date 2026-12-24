from pathlib import Path
p=Path('sound/build.py')
s=p.read_text(encoding='utf8')
s=s.replace("fx('wood',settle,", """# Dampen the inverted shell before its rim rocks back onto the stone.
a,b=n(settle-.068),n(settle+.093)
buses['hits'][a:b]*=env(b-a,[(0,1),(.051,.48),(.087,.48),(.161,1)])[:,None]
fx('wood',settle,""")
s=s.replace("DEST=WORK if DRAFT else OUT","DEST=WORK  # Stage each build until every check has passed.")
s=s.replace("subprocess.run([sys.executable,str(OUT/'qc.py')]+(['--draft'] if DRAFT else []),check=True)","""subprocess.run([sys.executable,str(OUT/'qc.py'),'--draft'],check=True)
if not DRAFT:
    import shutil
    for name in ['CREDITS.md','README.md','QC.md','one_strike_rain.wav','one_strike_hits.wav','one_strike_tone.wav','one_strike_mix.wav']:
        staged=WORK/('publish_'+name)
        shutil.copyfile(WORK/name,staged)
        staged.replace(OUT/name)
""")
p.write_text(s,encoding='utf8')
p=Path('sound/qc.py')
s=p.read_text(encoding='utf8')
s=s.replace("fingerprint=hashlib",r"""ranks=[]
for t in start[2:]:
    a=n(t)
    step=np.max(np.abs(mix[a]-mix[a-1]))
    nearby=np.max(np.abs(np.diff(mix[a-2400:a+2400],axis=0)),axis=1)
    ranks.append(100*np.mean(nearby<step))
log(f'Checked all nine shot boundaries and the cut to black for discontinuities. The largest percentile rank of any boundary sample step was {max(ranks):.1f}% within the surrounding 100 ms.\n')
fingerprint=hashlib""")
p.write_text(s,encoding='utf8')

