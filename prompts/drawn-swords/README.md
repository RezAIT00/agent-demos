# Drawn Swords

[`prompt.md`](prompt.md) asks a coding agent for **Drawn Swords**: a 60-second anime sword duel in full 3D, made entirely in code, in which the animation style itself changes every time the blades clash or a fighter opens their eyes.

**The film.** Two original swordfighters duel on a ridge above a sea of clouds, from golden afternoon to moonrise. The world is real 3D in three.js, with sculpted grass, a stone gate, a pine, distant peaks and a volumetric cloud sea, and a camera that orbits, cranes and dives through the fight. It is drawn in six styles:
- **Painted pastoral:** the warm, hand-painted feature-film tradition.
- **Modern sakuga:** a big-budget TV anime fight, with smears, speed lines and glossy sparks.
- **Ink manga:** black and white, with brush ink, screentone and hatching.
- **Bouncy cartoon:** squash and stretch, rubber blades and eyes that pop out on springs.
- **Deadpan and serious:** a dot-eyed doodle that snaps, with no in-between, into hyper-detailed grit.
- **Edo woodblock:** flat blocks, bokashi and mie poses, with no seals or signatures.

**The law of the styles.** The style changes only on a clash or an eye-opening. A clash cuts the frame with the next style already on the far side, and an eye-opening radiates the new style out from the iris. Every style is a complete renderer of the same 3D world, never a filter. In order, what matters most is the impacts, then the eyes, then the switches. There is no text on screen at all: no titles, captions, sound-effect lettering, seals or signatures.

Each generation delivers:
- **`index.html`**: the whole film in one page. It exposes `window.DURATION` and `window.renderAt(t)` for frame-exact capture, and a pinned three.js is its only outside request.
- **`drawn-swords.mp4`**: 1920×1080 at 24 fps, exactly 1,440 frames, with the soundtrack at about −14 LUFS, plus **`drawn-swords_x.mp4`**, a copy for X at about 8 Mbit/s.
- **Sheets:** a 3D character sheet, every eye-opening frame by frame, the three hero clashes from 8 frames before contact to 16 after, every style switch, and a contact sheet.
- **`checks/`**: audits of sync, flashes, brightness, no text and decoding.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** `TREATMENT.md`, written first, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, a closed eye in extreme close-up, half ink and half painted, cut by a hairline slash"> | Claude Code (T3 Code) | xhigh | 2 h 13 min | [video](generations/sonnet-5.6-next-new-checkpoint/drawn-swords_x.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/index.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the wall-clock time from the prompt to the agent's final reply, minus the time the build sat waiting in the shared GPU queue with none of its own jobs running.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0043_the_opening_eye.png" width="260" alt="Frame 43: A's eye opening, half ink and half painted, with B reflected in the iris"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0548_low_shot_under_the_blade.png" width="260" alt="Frame 548: a low shot past B's raised blade, with A small beyond, in the serious style"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/0764_the_manga_page.png" width="260" alt="Frame 764: the fight as a black-and-white manga page"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1247_two_irises.png" width="260" alt="Frame 1247: both fighters' eyes in split screen, each iris holding the other in a different style"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1295_the_shatter.png" width="260" alt="Frame 1295: the final clash shatters the frame into shards of every style"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/1439_the_moon_ending.png" width="260" alt="Frame 1439: the last frame, both fighters under the moon in the painted style"> |

The six stills are the frames the agent named as its proudest, taken from the master by frame number. The sheets are [`character_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/character_sheet.jpg), [`eyes_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/eyes_sheet.jpg), [`impact_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/impact_sheet.jpg) and [`style_switch_sheet.jpg`](generations/sonnet-5.6-next-new-checkpoint/style_switch_sheet.jpg).

**Time and cost.**
- The generation time is 2 h 13 min.
- The wall-clock time was 4 h 42 min, of which 2 h 28 min was spent waiting for turns in a GPU queue. The queue was shared by up to eight builds on one RTX 5090, and the build ran 54 GPU jobs totalling 31 min.
- About 35 minutes of the generation time went on a first, flat version. The first brief asked for a hand-drawn look and told the agent to avoid 3D. When the owner saw the side-on work in progress and asked for it to be "WAY MORE 3D", the brief was rewritten for full 3D and the agent was sent one follow-up message. It rebuilt the film in three.js, keeping its designs, beats, palettes and sound plan. `prompt.md` is the rewritten brief.
- The session used 63,532,507 tokens (860,494 output), about $22.08 at Sonnet 5.5 list prices.
- The agent worked alone. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, both messages and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 16 JavaScript files (6,421 lines). [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins them into the 335 KB `index.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 10 scripts (1,664 lines): a capture driver that talks to headless Edge over the DevTools protocol, the numpy synthesiser, the checks and the sheet renderers.
- [`TREATMENT.md`](generations/sonnet-5.6-next-new-checkpoint/TREATMENT.md), [`checks/`](generations/sonnet-5.6-next-new-checkpoint/checks/), [`tests_3d/`](generations/sonnet-5.6-next-new-checkpoint/tests_3d/) (the three 3D test frames) and [`audio_report/`](generations/sonnet-5.6-next-new-checkpoint/audio_report/).

**What the generation built:**
- **How a frame renders.** The world and both fighters are real geometry. Each of the seven looks (deadpan and serious count separately) draws its own G-buffer at 2× supersampling, ray-marches its own sky and cloud sea, and shades and lines it with its own shader. The painted look adds a brush-dab pass, ink makes screentone and hatching, and woodblock makes flat blocks, bokashi and grain. Effects, bursts, focus lines, depth of field and bloom follow where the look has them.
- **The switches.** During a switch, two complete renders are live, divided by a real plane through the point of contact or by an ink edge growing from the iris. There are 19 switches.
- **The fight.** 15 clashes, each solved so the two blades really cross at the contact point, with hit-stops and held impact frames. The three hero clashes land at 23.0 s (the cloud sea is cut into a canyon), 39.5 s (the gate is cut and a printed wave rises) and 53.0 s (the frame shatters into seven styles of one instant).
- **The eyes.** Six eye-openings, from the hook at 1.4 s, with B reflected in A's iris, to both fighters at 50.6 s, each iris holding the other in another style. Close-ups use their own stage: an eyeball with a refracting cornea, an iris with depth, individual lashes and a wet tear line.
- **Sound.** One theme in D minor at 120 BPM, ending in D major, synthesised in numpy and re-orchestrated on every switch frame: strings and flute for painted, drums and brass for sakuga, taiko and bamboo flute for ink, tuba and xylophone for cartoon, toy piano for deadpan, choir for serious, koto and clappers for woodblock. It measures −14.1 LUFS with a true peak of −1.6 dBTP. The agent's sync audit puts every clash and orchestra change within 0.1 frame of the picture.

**Where it falls short.** These are the agent's own notes.
- **The fighters.** In medium shots they have tube limbs and simple hands, and read more like well-dressed mannequins than drawn characters. From behind, B has next to no face.
- **Weak beats.** A's drop to one knee after the biggest hit so far (26–28 s) is the flattest beat. The stacked switches at 48–50 s read as noise on a first viewing.
- **Limits.** One second around the first hero clash sits exactly at the limit of three flashes. The shatter differs very slightly between renders along shard edges.
- **Not heard.** The sound was measured, never listened to. One very faint tone above 2 kHz lasts 0.73 s, over the 0.5 s target.
- **Process.** The 3D test frames and character sheet were saved from the finished build, not before animating as the brief asked.

`drawn-swords_x.mp4` is the agent's own copy for X, unchanged: 61.7 MB, H.264 at about 7.9 Mbit/s, with −14.1 LUFS sound. Against the master it measures SSIM 0.962 and PSNR 35.4 dB on average (21.5 dB on the worst frame). The master `drawn-swords.mp4` (222 MB), the soundtrack WAV and the original PNG sheets are not here.
