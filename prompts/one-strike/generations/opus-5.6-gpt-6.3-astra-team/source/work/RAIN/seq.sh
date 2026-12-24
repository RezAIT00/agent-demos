export PDIR=mo3 SPP=24
bash work/RAIN/m.sh mo3a multi.py plate:1-55-3:.35:wet=0:v3 & 
bash work/RAIN/m.sh mo3b multi.py plate:55-109-3:.35:wet=0:v3 &
wait
bash work/RAIN/m.sh mo3c multi.py drop:1-77-3:.35:wet=0:v3
cd stills/RAIN; ls S01_v3_*.png | sed "s/.*/file '&'\nduration 0.125/" > l3.txt; ffmpeg -y -loglevel error -f concat -safe 0 -i l3.txt -vf fps=24 -c:v libx264 -crf 16 -pix_fmt yuv420p S01_v3.mp4; rm l3.txt
