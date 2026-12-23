#!/bin/bash
# motion check of version 2 on the processor: seven parts at once, then the summary next to version 1
cd "{{FOLDER}}/slow"; F=../renders/film_slow_v2.mp4
python jerk.py 0 966 out2/j0.npz $F &
python jerk.py 966 1932 out2/j1.npz $F &
python jerk.py 1932 2898 out2/j2.npz $F &
python jerk.py 2898 3864 out2/j3.npz $F &
python jerk.py 3864 4830 out2/j4.npz $F &
python jerk.py 4830 5796 out2/j5.npz $F &
python jerk.py 5796 6755 out2/j6.npz $F &
wait; echo "== VERSION 1"; python jerk2.py | grep -vE "^  0" ; echo "== VERSION 2"; python jerk2b.py
