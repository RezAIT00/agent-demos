from pathlib import Path
import subprocess as sp
from PIL import Image
from sheet import sheet
base=Path('qa/crops');base.mkdir(exist_ok=True)
stamps=[1.56,1.59,14.383,35.03,95.96,96.03,100.56,100.6,160,160.15,191.86,191.95]
for t in stamps:
 sp.run(['ffmpeg','-loglevel','error','-y','-ss',str(t),'-i','world-slices-xxl.mp4','-frames:v','1','-vf','crop=600:330','-update','1',str(base/f'{t}.png')],check=True)
sheet([str(base/f'{t}.png') for t in stamps],'qa/step.jpg',2,600,330)
