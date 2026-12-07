#!/usr/bin/env bash
# Join the six captured chunks, add the soundtrack from window.renderAudio(), and check the file.
# Run through the queue: node C:/demos/_gpu/turn.mjs --name the-page-that-woke-up -- bash tools/assemble.sh
set -e
cd "$(dirname "$0")/.."
OUT=the-page-that-woke-up.mp4
: > tmp/chunks/list.txt
for k in 00 01 02 03 04 05; do
  test -f tmp/chunks/c$k.mp4
  echo "file 'c$k.mp4'" >> tmp/chunks/list.txt
done
ffmpeg -hide_banner -v error -y -threads 8 -f concat -safe 0 -i tmp/chunks/list.txt -i audio_report/soundtrack.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -profile:a aac_low -b:a 320k -ar 48000 -ac 2 -t 60 -movflags +faststart $OUT
echo "--- clean decode check (no output is good)"
ffmpeg -v error -threads 8 -i $OUT -f null -
echo "--- ffprobe"
ffprobe -v error -count_frames -show_entries stream=codec_name,profile,level,width,height,pix_fmt,r_frame_rate,nb_read_frames,duration,sample_rate,channels,bit_rate -show_entries format=duration,size,bit_rate -of json $OUT
echo "--- loudness of the encoded audio"
ffmpeg -hide_banner -nostats -threads 8 -i $OUT -map 0:a -af ebur128=peak=true -f null - 2>&1 | tail -14
