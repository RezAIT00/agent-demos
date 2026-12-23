#!/bin/bash
# Final assembly of the slow film, version 3 (keeps 1 and 2). Usage: bash finish.sh ; six parts at once, then joined with the finished sound.
cd "{{FOLDER}}/slow"; e=(0 1126 2252 3378 4504 5630 6756); rm -f out3/f.txt
for i in 1 2 3 4 5 6; do python build2.py ${e[$((i-1))]} ${e[$i]} out3/f$i.mp4 16 > out3/f$i.log 2>&1 & echo "file 'f$i.mp4'" >> out3/f.txt; done; wait; cat out3/f?.log
ffmpeg -y -loglevel error -f concat -i out3/f.txt -i ../audio/final/world_slices_xl_slow.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -movflags +faststart ../renders/film_slow_v3.mp4
ffprobe -v error -select_streams v -count_packets -show_entries stream=nb_read_packets,r_frame_rate,width,height:format=duration,size -of csv ../renders/film_slow_v3.mp4
