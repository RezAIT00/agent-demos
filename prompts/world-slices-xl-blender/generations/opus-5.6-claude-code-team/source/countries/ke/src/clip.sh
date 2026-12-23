#!/bin/bash
# clip.sh cc f0 f1 step az,el [WxH] [spp] : preview clip countries/<cc>/stills/<cc>_preview.mp4 (30 fps)
cd "{{FOLDER}}"; python tools/ws.py gpu --max 1500 -- blender -b countries/$1/$1.blend --python countries/ke/src/clip.py -- $1 $2 $3 $4 ${6:-640x360} ${7:-16} $5 > /tmp/clip_$1 2>&1; grep -aE "CLIP|Error|waited" /tmp/clip_$1 | tail -n 3
/c/ffmpeg/ffmpeg-8.1-essentials_build/bin/ffmpeg.exe -y -loglevel error -framerate 30 -i countries/$1/stills/clip/f_%04d.jpg -c:v libx264 -crf 20 -pix_fmt yuv420p countries/$1/stills/$1_preview.mp4 && ls -la countries/$1/stills/$1_preview.mp4
