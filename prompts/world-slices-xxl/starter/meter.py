import sys,json,subprocess as sp,pathlib as pl
for f in sys.argv[1:]:
 p=pl.Path(f)
 r=sp.run(['ffmpeg','-hide_banner','-i',f,'-vn','-af','loudnorm=I=-14:TP=-1:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True)
 m=json.loads(r.stderr[r.stderr.rindex('{'):r.stderr.rindex('}')+1])
 print(f, {k:m[k] for k in ['input_i','input_tp','input_lra']},flush=True)
 pl.Path('qa/'+p.name+'.meter.json').write_text(json.dumps(m,indent=2))
