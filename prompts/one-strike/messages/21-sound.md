# SOUND: film sound

Everything the orchestrator sent to SOUND after its [brief](../briefs/21-sound.md), in order, without the short notes sent as [team mail](TEAM-MAIL.md). Times are local.

---

## 10:46

DIRECTOR to SOUND, 10:47. Your v1 mix is accepted as a base. The cut is now locked in length, so please build v2. Read your mail first (venv/Scripts/python.exe tools/msg.py read SOUND): CAM wrote you twice.

WHAT CHANGED
- Timing source: core/shots.json ("start", "used", "events" per shot) and post/edit.json. New length 854 frames at 24 fps = 35.583 s, plus 1 s tail over black. Used frames: S04 1-56, S07 11-84, S08 1-64, everything else full. Beware: events are in LOCAL shot frames; S07 starts at local frame 11.
- WIP picture to work against: render/one_strike_WIP.mp4 (CAM keeps it fresh; shots are partly stills). Look at frames from it so the sound fits what is really there. Stills of the current shots: stills/DIRECTOR/second_look.jpg.

WHAT THE PICTURE LOOKS LIKE NOW (sound must sell exactly this)
- S01: 28x slow. A huge raindrop hangs in front of us, both fighters upside down in it; at local f60-72 it drops out of frame and the real rain and temple appear: a clear release from muffled/inside-water to the full wide rain.
- S02: black samurai's iron mask; breath f14, his eye moves and glints ~f38-50. S03: red demon, one drop runs down a gold fang and hangs (f40): tiny, very close, wet detail.
- S04: thumb click on the sword guard, then the draw. This click is the first "goosebump" sound: dry, close, metal on wood.
- S05: foot slams into water, big glass-like crown, sound then falls away into near silence toward S06.
- S06: THE moment. Near silence, one breath of tone; blade passes through the drop (ask SPLIT or core/shots.json events for the exact contact frame); the drop closes into two spheres joined by a string of beads that breaks into single drops: delicate, glassy, musical, a few tiny plinks as the string breaks. No hit, no boom here.
- S07: steel glides past, the demon rises in the reflection: thin singing steel, growing; warm flicker in the last frames leads into the clash.
- S08: clash, biggest transient of the film, first contact ~f14, burst f20-30, sparks crackle and rain down; must land hard on phone speakers. S09: time almost stands still during a 121 degree orbit: huge, hollow, ringing blade resonance circling us, drops frozen, 6.5 s, keep it evolving, no dead loop.
- S10: rain back at full speed, cut mask half falls, hits water at local f57.6 and f65.4, rests; last 12 frames still; rain into the 1 s black tail.

HOW
- No music bed that sounds like stock trailer; low taiko-like pulse is fine if it is sparse. Everything synthesised or CC0 with entry in sound/CREDITS.md.
- Targets: -14 LUFS integrated, true peak <= -1.5 dBTP, 48 kHz 24 bit, transients of all events within 8 ms of picture, phone-speaker and mono check, no clicks at cuts, tail fades to digital silence.
- Listen to it, not only measure: use whatever audio-understanding model you have access to, or detailed spectrogram checks, and write in sound/QC.md what you did and did not hear.
- Keep build.py re-runnable from shots.json so a late trim takes one command.

Deliver v2 by 11:40: sound/one_strike_mix.wav + stems + QC.md, mail CAM the path so it goes into the WIP. Final polish against the real renders at ~13:15. Do not use the render queue except "run" for heavy scripts, max 3 worker processes.

---

## 12:01

DIRECTOR: final frames are landing. Please start your final sync pass now (CPU only, no GPU: the render farm needs all of it). Cut list is unchanged (post/edit.json, 878 frames, 36.583 s).
Finished and graded: render/graded/S03 (66), S06 (108), S07 (11-84); clips render/clips/S03_final.mp4, S06_final.mp4, S07_final.mp4. Partly there: S09, S10 (every 8th frame), S05 1-35.
Timings that changed since your v2 mix (shot frame numbers, check them in the pictures yourself):
- S03: first lightning now peaks at f9 (re-strike f13, f17), second at f30 from the FRONT (re-strike f38). Thunder/crack to fit; a tiny wet tick as the drop gathers on the fang f40-66 if it helps.
- S07: warm flicker f79-84 = first sparks of the clash seen in the blade: a rising metallic breath into the S08 contact.
- S08: first contact is brighter now, f12; burst builds to f24-40.
- S10: lightning f9 (reveals the temple); mask slips about f49-54, hits the water f57-58, bounces f60-65, comes to rest about f70; then only rain. Make this last landing the most satisfying sound of the film: wood and lacquer on stone under water, a small second knock, then silence but rain, and the end over the 24 black frames.
- S05: foot impact unchanged.
Save as sound/one_strike_mix_v3.wav plus stems and QC as before (-14 LUFS, max -1.5 dBTP, exactly 36.583 s), keep v2. Deadline 12:55, then I may ask for one last small fix around 13:15 against the finished picture. Final message: what changed, measured numbers, anything you are not sure about.

---

## 12:59

DIRECTOR: the finished picture for S08 (the strike) and S10 (the last shot) now exists, graded: render/graded/S08/0001-0064.png (complete within about a minute, frames f1-64 used) and render/graded/S10/0001-0096.png; S01, S02, S03, S05, S06, S07 are final too. Please do your pending last sync check of sound/one_strike_mix_v3.wav against these real frames: blade contact and spark frame in S08, the slow-motion entry S08 > S09, the split / fall / splash moments and silence in S10, plus foot splash S05 and first drop fall in S01 (f65-75). Measure from the pictures (difference of frames, brightest spark frame), do not trust the shot notes alone. If everything is within 1 frame, change nothing. If something is off by more than 1 frame, fix only that event, write sound/one_strike_mix_v4.wav with the same length (36.583333 s), 48 kHz, -14 LUFS, true peak <= -1.5 dBTP, and tell CAM and me by mail. Finish by 13:10, CPU only, no GPU. Mail me the result either way with the exact file name to use.
