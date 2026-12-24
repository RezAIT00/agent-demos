# try.sh name "sph args" vox frames ms
venv/Scripts/python.exe work/SPLASH/sph.py $2 --out tmp/splash/$1 --ms $5 >tmp/splash/$1.log 2>&1 </dev/null; venv/Scripts/python.exe work/SPLASH/mesh.py tmp/splash/$1 tmp/splash/${1}m --vox $3 --frames $4 > tmp/splash/${1}m.log 2>&1 </dev/null; tail -qn 1 tmp/splash/${1}.log tmp/splash/${1}m.log | cut -c1-200
