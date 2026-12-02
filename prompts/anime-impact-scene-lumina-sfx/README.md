# Anime Impact Scene (Lumina SFX)

This is a longer, more detailed version of the [Anime Impact Scene](../anime-impact-scene/) brief, with sound effects from [Lumina SFX](https://github.com/LuminaBench/lumina-sfx).

[`prompt.md`](prompt.md) starts with the original open brief, word for word. It then asks for:
- something even more detailed, to make the viewer go "woah....."
- a film at least 30 seconds long
- sound effects from Lumina SFX

The rest of the prompt pins down the film so a fresh run can land on the same result:
- the story, the two fighters and a 22-shot plan with timings
- the colour changes on each impact and the letterbox behaviour
- the quality bar
- how to use Lumina, the synthesized score and the loudness target
- the render watchdog and the flash check
- what to deliver

The picture must be entirely code. The sound effects come from Lumina SFX, an offline sound-effects studio for coding agents. It shapes and layers 2,882 effects, including CC0 field recordings, and exports WAVs. The score is synthesized in code under them. Replace `{{FOLDER}}` with an empty output folder.

> **Flashing:** the Opus 5.5 film has full-screen ink impact frames in crimson, white and black at 14.0–14.9 s and 23.7–25.2 s.
> - The agent's own BT.1702-style check counted a peak of 3 flashes per second, at the guideline limit.
> - A rougher whole-frame check at publishing time counted about 4 near 24 s.
>
> Don't watch it if you are sensitive to flashing light, and add a photosensitivity warning if you repost it. Neither check is a full photosensitivity test.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/thumbnail.png" width="260" alt="Opus 5.5, two fighters locked fist to fist inside a crimson shock bubble"> | Claude Code (T3 Code) | xhigh | 119 min | [video](generations/opus-5.5-claude-code/impact_scene_v2_share.mp4) · [notes](generations/opus-5.5-claude-code/NOTES.md) · [cue sheet](generations/opus-5.5-claude-code/lumina_cue_sheet.txt) · [contact sheet](generations/opus-5.5-claude-code/contact_sheet.jpg) · [stills](generations/opus-5.5-claude-code/stills/) |

Build time is wall-clock time from the first message to the agent's final reply. For this run that includes about 43 minutes when a deadlocked render sat idle. [`generation.json`](generations/opus-5.5-claude-code/generation.json) has the details.

## Opus 5.5 (Claude Code)

The film is 35 s in 22 shots at 1920×1080 and 24 fps, with sound. Two rivals meet on a stone causeway above a sea of clouds at sunset:
- **Ren:** white hair, red scarf, a fist that burns gold.
- **Vael:** long black hair, a lightning gauntlet.

How it builds the hit:
- **Wind-up:** a vista, Vael's cyan glint, then Ren's iris igniting gold. A golden flame aura lifts the stones, and the two dash at each other. The picture slows, and the sound drops almost to silence before contact.
- **Impact 1 (14.0 s):** the letterbox blows open to full frame. Ink impact frames cut in: black silhouettes and white cracks on crimson. The whole world regrades crimson, and a shock sphere blows a ring out of the cloud sea.
- **Lock-up:** the fists grind in extreme close-up. The camera orbits the fighters inside a shock bubble as debris rises, and then there's a split screen of both faces.
- **Impact 2 (24.7 s):** the bubble shatters, and a second set of impact frames shows white figures on black with gold lightning. The palette turns violet and gold, and a pillar of light rises through a hole punched in the clouds.
- **Aftermath:** Vael is thrown away among shards, and Ren stands with a smoking fist. A crane reveals the cracked arena, and the bars close.

<img src="generations/opus-5.5-claude-code/stills/05_crimson_ring_15.80s.jpg" width="49%" alt="The crimson shockwave blowing a ring out of the cloud sea"> <img src="generations/opus-5.5-claude-code/stills/08_pillar_26.50s.jpg" width="49%" alt="A pillar of light rising through the hole in the violet cloud sea">

**Sound.** The agent built the soundtrack from Lumina SFX. It rendered 38 effects from 37 catalog sounds and placed them as 66 cues synced to the picture. They include:
- a howling wind bed and rock-slot gusts
- cloth flapping and lightning arcs
- capacitor and power-core spool-ups for the charge
- quarry explosions, a concussion wave and a C4 pressure front for Impact 1
- an open-water sonic boom and a rolling thunder strike for the shockwave
- a glass wall collapsing for the break-through
- a jet takeoff rumble, pitched down, under the pillar of light

Every cue is listed with its frame, gain and purpose in [`lumina_cue_sheet.txt`](generations/opus-5.5-claude-code/lumina_cue_sheet.txt). Under the effects, a score synthesized in Python adds pads, choir, brass, taiko, string tremolo and a heartbeat, with synthesized sub-bass under both hits. The final mix measures −13.9 LUFS with true peak at −2.5 dBTP.

**Picture.** The renderer is the agent's own Python. skia-python draws cel shading, ink lines and rim light over a posable 3D rig with cached cloth simulation, and numpy and OpenCV handle compositing and grading. The code is in [`src/`](generations/opus-5.5-claude-code/src/), about 5,950 lines.

The renderer hung once inside skia's path boolean operations. The agent added a per-frame watchdog, and the final render took 186 s for 840 frames.

**In its final reply, the agent named its three weakest moments:**
- tube-like limbs and mitten fists in the lock-up and aftermath
- a floaty, held pose when Vael is thrown
- a soft, under-detailed final crane

**How the run was set up.** The run was staged, and [`prompt.md`](prompt.md) consolidates it:
- **Model check:** the delegated session first answered the owner's no-tools model question with "Anthropic".
- **First message:** the original brief, the request for more detail and 30+ seconds, and setup notes. It pointed the agent to an earlier, shorter Opus 5.5 attempt as the bar to beat, without reusing its code.
- **Mid-run:** the owner asked for Lumina SFX for the sound, and the agent rebuilt the soundtrack around it.

[`generation.json`](generations/opus-5.5-claude-code/generation.json) has the full account.

**Rebuild.** Follow [`NOTES.md`](generations/opus-5.5-claude-code/NOTES.md). It needs Python with skia-python, OpenCV, numpy, scipy and soundfile, plus ffmpeg, Node 22.12+ and a Lumina SFX checkout. A clean copy of the uploaded files was checked before publishing:
- The Lumina renders and the mix rebuilt the soundtrack sample for sample.
- Two test frames matched the original pixel for pixel.

The repo has a 55 MB copy of the film with the original audio stream. The 171 MB master, the mixed WAV and the Lumina renders are left out, and the scripts rebuild them.
