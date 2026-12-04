@echo off
ffmpeg -y -framerate 30 -i frames\f_%%04d.png -vf "scale=1280:720:flags=lanczos" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 17 -movflags +faststart -an paris.mp4
