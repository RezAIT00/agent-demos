# 3 thumbnail stills from the graded final frames -> render/thumb/ (lossless copies, 1920x1080)
import shutil,os
os.makedirs('render/thumb',exist_ok=True)
for i,(k,f) in enumerate([('S09',1),('S09',84),('S10',80)],1):
    shutil.copyfile(f'render/graded/{k}/{f:04d}.png',f'render/thumb/thumb_{i}_{k}_f{f:03d}.png'); print('thumb',i,k,f)
