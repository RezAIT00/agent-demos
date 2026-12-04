#!/bin/sh
# Mux the frame-captured video (stream copy) with the Lumina mix -> titan-mech.mp4
# AAC-LC 48 kHz stereo 256 kb/s, +faststart, exactly 15.000 s (900 frames @ 60 fps / 720000 samples).
cd "$(dirname "$0")/.."
ffmpeg -y -hide_banner -loglevel error \
  -i capture/titan-video.mp4 -i audio/titan-mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy \
  -c:a aac -profile:a aac_low -b:a 256k -ar 48000 -ac 2 \
  -t 15 -movflags +faststart titan-mech.mp4
