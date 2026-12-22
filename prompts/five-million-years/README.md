# Five Million Years (Agent Team)

The whole life of one tropical island in a single 24-second helicopter shot, made in Blender. It explodes out of the sea as a volcano, rain carves it into green mountains, a coral reef grows around it, and it sinks until only a ring of coral and palms is left. On the horizon, the next one is already erupting.

**▶ [Watch the film](generations/opus-5.6-claude-code-team/five-million-years.mp4)** (24 seconds, with sound)

The land runs in geological time. Waves, birds, waterfalls and steam run in real time.

- [`prompt.md`](prompt.md) is the brief. Replace `{{FOLDER}}` with an empty folder.
- [`TEAM.md`](generations/opus-5.6-claude-code-team/TEAM.md) is the contract the three agents worked to. It has to be in that folder before they start.

**Where the prompt came from.** The repo owner asked for something mind-blowing in Blender: photorealistic, nature, an island, with at most three subagents. An orchestrating agent came up with the film and wrote `prompt.md` and `TEAM.md`. It then started three builders at once in one shared folder and checked their work.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 (agent team)](generations/opus-5.6-claude-code-team/) | <img src="generations/opus-5.6-claude-code-team/stills/3-breath-12.5s.jpg" width="260" alt="Claude Opus 5.6: a green volcanic island with a cloud on its peak, inside a turquoise lagoon"> | Claude Code (T3 Code), 3 builders | xhigh | **9 h 1 min** | [video](generations/opus-5.6-claude-code-team/five-million-years.mp4) · [notes](generations/opus-5.6-claude-code-team/NOTES.md) · [contact sheet](generations/opus-5.6-claude-code-team/stills/00-contact-sheet.jpg) · [team notes](generations/opus-5.6-claude-code-team/REQUESTS.md) · [scripts](generations/opus-5.6-claude-code-team/source/) |

**Build time** is wall-clock time from the builders' start to the final video. About four hours of it is the final render, on an RTX 5090 shared with other jobs. The three builders used 233 million tokens, which is $100.29 at API prices ([details](generations/opus-5.6-claude-code-team/generation.json)).

## Claude Opus 5.6 (agent team)

<img src="generations/opus-5.6-claude-code-team/stills/1-birth-00.0s.jpg" width="24%" alt="The volcano breaking out of the sea before dawn, with lightning in the ash"> <img src="generations/opus-5.6-claude-code-team/stills/2-lava-05.5s.jpg" width="24%" alt="Lava streams running down black slopes into the sea"> <img src="generations/opus-5.6-claude-code-team/stills/4-sinking-16.5s.jpg" width="24%" alt="The island sinking inside its reef"> <img src="generations/opus-5.6-claude-code-team/stills/5-next-island-23.1s.jpg" width="24%" alt="Only the ring of coral is left, and a new volcano erupts on the horizon">

**What is simulated.** Lava, rivers, erosion, landslides, surf and coral growth shape the land, and the smoke comes from a fluid solver. The forest has 686,363 plants, each with a fixed place. The only downloads are three rock height maps from Poly Haven and the sound recordings. The [notes](generations/opus-5.6-claude-code-team/NOTES.md) compare the film's numbers with real islands and list where it cheats on purpose.

**What still falls short:**
- Nobody had listened to the soundtrack when this was published. It was checked by loudness and spectrograms only.
- The waterfalls are thin threads, and the steam where lava meets the sea is small and slightly grainy.
- The lower slopes are dark and smooth at 4–6 s.
- The reef islets stay bare until about 17 s, and cloud shadows race over the lagoon from 17 to 21 s.

**Sound credit.** Surf recording: "Oceanwavescrushing" by Luftrum, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Oceanwavescrushing.ogg), cut, filtered and mixed. All recordings are listed in the [sound credits](generations/opus-5.6-claude-code-team/source/sound/CREDITS.md).
