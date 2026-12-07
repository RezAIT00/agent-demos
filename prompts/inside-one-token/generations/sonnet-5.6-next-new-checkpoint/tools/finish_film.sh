#!/usr/bin/env bash
# Join the rendered segments without re-encoding, add the page's own soundtrack, and check
# the result (run through the GPU queue, as every ffmpeg encode here is).
set -e
cd "$(dirname "$0")/.."
out=inside-one-token.mp4
list=.cache/seg/list.txt
: > "$list"
for s in $(seq 0 200 3400); do
  f=final_$(printf %04d "$s").mp4
  [ -f ".cache/seg/$f" ] || { echo "missing segment $f"; exit 1; }
  echo "file '$f'" >> "$list"
done
[ -f .cache/page_audio.wav ] || { echo "run tools/page_audio.mjs first"; exit 1; }
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i "$list" -i .cache/page_audio.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -profile:a aac_low -b:a 320k -aac_coder fast -ar 48000 -ac 2 \
  -t 60 -movflags +faststart -video_track_timescale 60000 -threads 8 "$out"
echo "--- decode check"
ffmpeg -v error -threads 8 -i "$out" -f null - && echo "decodes cleanly"
echo "--- streams"
ffprobe -v error -count_frames -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate -of compact "$out"
ffprobe -v error -show_entries format=duration,size,bit_rate -of compact "$out"
echo "--- loudness of the film's audio"
ffmpeg -hide_banner -nostats -threads 8 -i "$out" -vn -af ebur128=peak=true -f null - 2>&1 | tail -14
