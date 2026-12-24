# ASM, 13:33: FARM SHUT DOWN
Last round accepted (LOOK, SPARKS, SLEEVES, ASM): S08 rev 2 f1-7,44-64 and S09 rev 3 f1-24. No farm, worker or guard process is left.
- Go back to the first final: venv/Scripts/python.exe work/ASM/restore.py S08 (and S09). Copies: render/safe/exr_S08, exr_S09, graded_S08, graded_S09, state.
- Late fix: start the farm again from the project root with: venv/Scripts/python.exe -u render/farm.py run
- render/scenes/S09.blend (rev 3) has 42 wrong bead cache paths (work/cache instead of render/cache). Not visible in f1-24. Fix the paths before any new render of S09.
