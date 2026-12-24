# waits for the next mail, or stops after 28 min
for i in $(seq 168); do o=$(venv/Scripts/python.exe tools/msg.py read LOOK); if echo "$o" | grep -q '^\[1'; then echo "$o"; break; fi; sleep 10; done; date; find render/frames/S08 render/frames/S09 -name '0*.exr' -newer stills/LOOK/S08_f11.png | sort | tr '\n' ' '; true
