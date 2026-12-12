"""Extract native resolution sequences from the encoded masters, in display order."""
from pathlib import Path
from sheet import sheet
import json, sys, subprocess as sp
sequences={
 'wide':{
  'window':[0,.36,.84,1.22,1.47,1.65,1.85,2.35,3,4.4,5.16,5.75],
  'face-A':[14.21,15.32,21.25,23.62,31.2,32.38,37.55,39.1,45.54,47.58,54.55,56.72,61.45,63.59,70.65,71.22],
  'arch':[49.72,49.87,50.05,50.22,50.61,50.84,51.11,51.2,51.25,51.33,51.48,51.62],
  'chambers':[25.67,26.1,34.03,34.57,41.75,42.65,50.56,50.98,58.28,58.73,66.47,66.84,74.3,74.68,130.46,130.87],
  'hold':[76.0,85.3,87.96,90.4,94.25,95.6,95.983,96.0,96.25,97,98.7,99.34,105.7,106,108,110.51],
  'eclipse':[99.72,100.2,100.42,100.64,100.83,100.95,101.17,101.53,102.6,103.05,103.97,104.55],
  'face-B':[125.06,126.33,134.94,137.15,142.96,146.73,150.8,153.18,159.61,160.2,168.5,170.34,174.45,178.5,182.2,185.29],
  'drawing':[186,186.27,187.26,188.32,188.75,189.5,190.22,190.6,191,191.42,191.72,191.98],
 },
 'vertical':{
  'train':[0,.32,.9,1.3,1.78,2.33,3.45,4.32,5.67,5.9833],
  'turn':[6,6.16,7.58,8.8,9.3,9.95,10.52,11.45,11.8,11.9833],
  'ring':[12,12.16,13.42,14.46,14.83,15,15.35,16.4,17.63,17.9833],
  'window':[18,18.14,19.66,20.2,20.66,21.25,22.4,23.13,23.67,23.9833]
 }
}
for mode in sys.argv[1:] or sequences:
 vert=mode=='vertical'
 f='world-slices-xxl'+('-vertical' if vert else '')+'.mp4'
 d=Path('qa')/('step-'+mode)
 d.mkdir(parents=True,exist_ok=True)
 n=1440 if vert else 11520
 groups={k:[round(t*60) for t in times] for k,times in sequences[mode].items()}
 centres=([360,720,900,1080,1412] if vert else [99,916,1393,1922,2530,2855,3284,3817,4270,5760,6057,7521,8106,8804,9568,10111,10698,10932,11455,11516])
 for i,c in enumerate(centres):
  groups[f'strip-{i:02}']=[j for j in range(c-4,c+5) if 0<=j<n]
 frames=sorted(set(j for a in groups.values() for j in a))
 # Group consecutive frame numbers so FFmpeg's expression depth limit
 # is independent of the number of adjacent frames requested per shot.
 runs=[]
 for j in frames:
  if runs and j==runs[-1][1]+1:runs[-1][1]=j
  else:runs.append([j,j])
 parts=[rf'eq(n\,{a})' if a==b else rf'between(n\,{a}\,{b})' for a,b in runs]
 def total(items):
  if len(items)==1:return items[0]
  k=len(items)//2
  return '('+total(items[:k])+'+'+total(items[k:])+')'
 expr=total(parts)
 sp.run(['ffmpeg','-nostdin','-y','-loglevel','error','-i',f,'-vf','select='+expr,'-fps_mode','vfr','-q:v','2','-threads','6','-start_number','0',str(d/'index-%04d.jpg')],check=True)
 def frame(j):return d/f'{j:05}.jpg'
 for i,j in enumerate(frames):(d/f'index-{i:04}.jpg').replace(frame(j))
 (d/'index.json').write_text(json.dumps(groups,indent=1))
 for k,g in groups.items():
  paths=[frame(j) for j in g]
  cols=(3 if k.startswith('strip') else 5 if vert else 4)
  w,h=(207,368) if vert else (392,220)
  sheet(paths,d/(k+'.jpg'),cols,w,h,[f'{j}   {j/60:.3f}' for j in g])
 print(f,len(frames),'frames extracted',flush=True)
