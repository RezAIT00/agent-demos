# Laser at AMC Recreation

[`prompt.md`](prompt.md) asks a coding agent to rebuild a real cinema trailer shot for shot, picture and sound. The trailer is "Laser at AMC", the 42-second film that plays before the movie at AMC theaters to show off laser projection.

The only full copies found online were filmed off a cinema screen, with grey blacks and shifted colours. So the job is not to copy the recording. It is to make what the **clean master** would look like.

**▶ [Watch the film](generations/opus-5.6-claude-code/laser-at-amc.mp4)** (44.5 seconds, 2560×1072, 24 fps, with sound)

It asks for:
- **The same film:** the same shots, order, framing, timing, on-screen text and narration, within about 3 frames.
- **Everything rebuilt:** no pixels or sound from the recordings, and no AI image or video generators.
- **Hard materials done properly:** path-traced glass, clear water drops, a particle wave with real body, and the title in bevelled glass.
- **Its own sound:** original music and effects with the trailer's shape but not its melody, and a stock text-to-speech narrator that doesn't imitate the original one.
- **Honest checking:** every shot compared with the reference at full size, then the finished file checked again.

> **Source and rights.** Unofficial, non-commercial fan recreation. Not affiliated with or endorsed by AMC Theatres. The AMC and Laser at AMC names and logos, and the trailer's design and narration text, belong to their owners.
>
> The two reference recordings are other people's uploads and are not in this repo: [main reference](https://www.youtube.com/watch?v=X0QgqzJuhMo) and [cross-check](https://www.youtube.com/watch?v=idFWdynsl90). To run the prompt, put them in `{{FOLDER}}/reference/`.
>
> For the real thing, watch [*AMC ~ Laser*](https://www.youtube.com/watch?v=mTl_SJMyGWE), a clean 28-second 4K excerpt from Panoply, one of the studios behind the original. This run did not use it.

## Generations

| Generation | Still | Harness | Effort | Generation time | API cost | Files |
|---|---|---|---|---|---|---|
| [Claude Opus 5.6](generations/opus-5.6-claude-code/) | <img src="generations/opus-5.6-claude-code/stills/05-garden-22.4s.jpg" width="260" alt="Claude Opus 5.6: a pink and aqua stained-glass butterfly on a glowing red flower among golden fairy lights, with the words Brilliant Brightness"> | Claude Code (T3 Code) | xhigh | 4 h 26 min | $71.52 | [film](generations/opus-5.6-claude-code/laser-at-amc.mp4) · [stills](generations/opus-5.6-claude-code/stills/) · [contact sheet](generations/opus-5.6-claude-code/contact_sheet.jpg) · [notes](generations/opus-5.6-claude-code/NOTES.md) · [source](generations/opus-5.6-claude-code/source/) |

Generation time leaves out 3 h 40 min spent waiting in a shared GPU queue. API cost is the run's tokens at list prices. The run used a subscription, so nothing was billed per token. [`generation.json`](generations/opus-5.6-claude-code/generation.json) has the details.

## Claude Opus 5.6

| | |
|---|---|
| ![The projector lens and the word LIGHT](generations/opus-5.6-claude-code/stills/01-light-04.0s.jpg) | ![The detonation of colour](generations/opus-5.6-claude-code/stills/02-burst-10.2s.jpg) |
| ![The world drawn in light](generations/opus-5.6-claude-code/stills/03-light-world-17.6s.jpg) | ![The particle wave](generations/opus-5.6-claude-code/stills/04-wave-20.8s.jpg) |
| ![Crystal shards and lasers](generations/opus-5.6-claude-code/stills/07-shards-27.4s.jpg) | ![The leaf and water drops](generations/opus-5.6-claude-code/stills/08-leaf-31.5s.jpg) |
| ![Sunrise from orbit](generations/opus-5.6-claude-code/stills/09-sunrise-37.5s.jpg) | ![The title](generations/opus-5.6-claude-code/stills/10-title-41.6s.jpg) |

- **Two renderers:** Blender Cycles path traces the lens, flower, butterfly, crystals, leaf and title letters. The agent's own HDR renderer in Python and OpenGL draws the strands, light world, particles, lasers and sunrise, and joins everything together.
- **The wave** has up to 1.4 million grains.
- **The music** is an original score played with public-domain orchestra samples.

**Where it still falls short of the original:**
- The crystal shards break into more small facets.
- The leaf looks slightly leathery.
- The wave is lumpy for its first half second, and its splash lacks fine streaks.
- The butterfly goes pale for a moment at about 20.7 s.
- The sound was measured but never checked by ear.
