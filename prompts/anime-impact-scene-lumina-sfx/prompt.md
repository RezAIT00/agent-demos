I want you to make an anime scene. It needs to be extremely mind blowing and extremely detailed. Basically focus heavily, and I mean heavily on the impact scene. It needs to look like a production scene. Colors need a change on impact. It needs to feel heavy. It needs to be done entirely in code.

Make it even more detailed than a typical attempt. It really needs to blow my socks off, like I need to go "woah.....". It needs to be at least 30 seconds long.

Use Lumina SFX for the sound effects.

---

## Setup

- Put all your files, including temporary ones, in {{FOLDER}}, which is empty.
- Make it from scratch. Don't read or reuse other projects on this computer or online. The one exception is Lumina SFX, described below. Installing ordinary tools and libraries is fine.
- Do the work yourself. Don't start subagents, delegate or call other models.
- Don't publish or upload anything.

## Picture

- **Format:** 1920×1080 at 24 fps, at least 30 seconds. Aim for about 35 s.
- **Code only:** draw every frame in your own code. Don't use image or video models, downloaded images or footage, or 3D model files.
- **Quality bar:**
  - Draw both fighters fully shaded and lit in every shot, including the dash and the lock-up, never as flat silhouettes, except inside deliberate ink impact frames.
  - Animate the bodies, and simulate cloth on scarves, coat tails and hair so the wind moves them.
  - Don't end on a held, static wide shot. Move the camera.

### Story and shots

Build this film:
- **Setting:** two rivals on a stone causeway of tall pillars above a sea of clouds at sunset.
- **Ren:** white spiky hair, a long red scarf, a dark coat, and a wrapped fist that burns gold.
- **Vael:** long black hair, a long coat with tails, cyan eyes, and a dark gauntlet that crawls with lightning.

Use this shot plan. Times are in seconds.

| Time | Shot |
|---|---|
| 0.00–3.50 | Wide vista of the causeway over the cloud sea at sunset, with birds. Fade up from black. |
| 3.50–5.50 | Over Ren's shoulder toward Vael across the arena platform. A gust whips the scarf. |
| 5.50–7.00 | Vael close. Lightning crawls on the gauntlet, and his eye opens with a cyan glint. |
| 7.00–8.25 | Extreme close-up of Ren's eye. The iris ignites gold. |
| 8.25–10.25 | Ren powers up. The fist bursts into a golden flame aura, and stones lift off the floor. |
| 10.25–11.00 | Ren launches. The stone cracks under the push-off. |
| 11.00–12.00 | Ren dashes, burning, scarf streaming. |
| 12.00–12.83 | Vael charges in, wrapped in lightning. |
| 12.83–14.00 | Slow-motion wind-up as the two close in. The sound drops almost to silence. |
| 14.00–14.25 | Contact: wrapped fist meets gauntlet in close-up. |
| 14.25–14.92 | **Impact 1:** ink impact frames, with black silhouettes and white cracks on crimson, and inverted frames. |
| 14.92–17.92 | Crimson wide shot. A shock sphere blows a huge ring out of the cloud sea. |
| 17.92–19.42 | Extreme close-up of the fists grinding together, with lightning and speed lines. |
| 19.42–22.42 | Lock-up inside a shock bubble. The camera orbits while rocks and debris rise. |
| 22.42–23.67 | Split screen of both faces, teeth gritted. |
| 23.67–24.67 | Break-through. A white burst as the bubble shatters like glass. |
| 24.67–25.17 | **Impact 2:** a second set of impact frames, white figures on black with gold lightning. |
| 25.17–28.17 | The palette turns violet and gold. A pillar of light rises from a hole punched through the cloud sea. |
| 28.17–29.83 | Vael is blown away through the air among shards. Make it violent, not floaty. |
| 29.83–31.83 | Ren stands on the causeway, fist smoking, in the violet dusk. |
| 31.83–34.50 | Crane up and back to reveal the cracked arena on the causeway above the sea. |
| 34.50–35.00 | Black. |

### Colour and framing

- **Colour:** warm dusk palette until contact. Impact 1 regrades the whole world crimson, and Impact 2 repaints it violet and gold.
- **Letterbox:** keep 2.39:1 bars until Impact 1, blast them open to full frame on contact, and close them again over the last half-second of the crane.

## Sound

- **Effects:** use Lumina SFX (github.com/LuminaBench/lumina-sfx), an offline sound-effects studio for coding agents.
  - Clone it outside {{FOLDER}}, or install it as a skill with `npx skills add LuminaBench/lumina-sfx -g`. It needs Node 22.12+.
  - Read its SKILL.md and references/launch-audio.md.
  - Find sounds with `scripts/search.mjs`. Render them into {{FOLDER}} with `scripts/remix.mjs <id> --id <name> --format wav --dest <dir>`, using its macros (punch, size, distance, space, wetness, grit, speed, pitchShift) and JSON layer specs.
  - Its renders are mono, 44.1 kHz and quiet, so plan your gain staging. Don't modify the Lumina checkout.
- **What Lumina covers:** use it for the wind bed and gusts, cloth flapping, lightning, the power-up and flames, stone and debris, whooshes, the fist contact, both impacts, the shockwave, the glass break-through and the aftermath. Sync every cue to the picture.
- **Score:** synthesize it in code under the effects: pads, choir, brass, taiko, string tremolo, risers and a heartbeat. Add synthesized sub-bass under both impacts. Before contact, drop everything to near-silence for the slow-motion wind-up.
- **Mastering:** master to about −14 LUFS integrated, with true peak at −1 dBTP or lower. Measure the final MP4, after AAC encoding, with ffmpeg's ebur128 filter (peak=true). If your AAC encoder pushes the true peak over −1 dBTP, change the encoder or the master.
- **Cue sheet:** write a cue sheet that lists every Lumina sound ID with its time, frame, gain and purpose.

## Checks

- Look at real rendered frames and contact sheets of the whole cut, not just your plan.
- Render with a per-frame watchdog that kills and restarts a stuck worker. Path boolean operations on tiny shapes can hang forever. Run the final render to completion, and don't end your turn while waiting on it.
- Measure the peak flashes per second (ITU-R BT.1702 style, on the full frame and the worst quarter of the screen, plus red flashes) and report it.

## Deliver

- The final MP4 in {{FOLDER}}, with a contact sheet and the cue sheet.
- A final reply with:
  - the video's path
  - its length
  - the loudness and true peak
  - the peak flashes per second
  - your own three weakest moments
  - which Lumina sound IDs you used and where
