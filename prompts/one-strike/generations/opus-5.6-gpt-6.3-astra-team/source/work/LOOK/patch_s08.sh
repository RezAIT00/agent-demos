# all S08 repairs, 3 at a time (about 25 s): patch_s08.sh OUTDIR [--no45] [--no7]
o=$1; shift; for r in 1-9 10-17 18-24; do venv/Scripts/python.exe work/LOOK/patch_s08.py --out $o --frames $r "$@" & done; wait
