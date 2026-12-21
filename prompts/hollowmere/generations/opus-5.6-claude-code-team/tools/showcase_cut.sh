#!/bin/bash
# clip start-frame frames (36 frames = one beat)
L="walk:0:144 lake:20:108 dig:10:144 waterfall:6:108 forest:10:108 alpine:20:144 birch:6:108 canyon:0:144 build:8:252 night:3:144"
I=""; F=""; C=""; k=0
for e in $L; do IFS=: read n s d <<< "$e"; I="$I -i clips/$n.mp4"; F="$F[$k:v]trim=start_frame=$s:end_frame=$((s+d)),setpts=PTS-STARTPTS[v$k];"; C="$C[v$k]"; k=$((k+1)); done
FT="fontfile='C\:/Windows/Fonts/segoeuil.ttf'"; A="alpha='if(lt(t,21.35),0,min(1,(t-21.35)/0.5))'"
ffmpeg -v error -stats_period 10 -y $I -i audio.wav -filter_complex "$F${C}concat=n=$k:v=1:a=0,scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,drawtext=$FT:text='H O L L O W M E R E':fontcolor=white:fontsize=96:x=(w-tw)/2:y=h*0.30:$A,drawtext=$FT:text='every block, ray and leaf running live in a browser':fontcolor=white@0.85:fontsize=36:x=(w-tw)/2:y=h*0.30+130:$A,format=yuv420p[v]" -map "[v]" -map $k:a -r 60 -c:v libx264 -profile:v high -preset medium -crf 17 -maxrate 24M -bufsize 48M -threads 8 -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 192k -movflags +faststart -t 23.4 ../hollowmere_showcase.mp4
