# China at Night

[`prompt.md`](prompt.md) asks a coding agent for a cinematic voxel diorama of China at night on a floating island, as colourful as China really is after dark, with every light true to the real place.

The Shanghai skyline across the Huangpu is the hero: the Oriental Pearl Tower in magenta and violet, Shanghai Tower in cool white and blue, the World Financial Center's lit "bottle opener" and Jin Mao in gold, in their real height order, facing the gold-floodlit Bund. Around it are:
- the Great Wall, lit as at Simatai on a night tour
- the floodlit Forbidden City, with a lantern street, a night market and a dragon lantern carried through the plaza
- the Li River, with Guilin's gold and silver Sun and Moon Pagodas and cormorant fishermen
- three islets: Chongqing's Hongyadong, a Harbin ice castle and Xi'an's Big Wild Goose Pagoda

Every lit place has to light its own surroundings, and any Chinese characters on signs must be real ones. It is the night counterpart of the [China](../china/) prompt, with the same island, camera and delivery.

Each generation delivers:

- `china-night.html`: one self-contained three.js page. It plays the loop live, and with `?render=1` it exposes `window.renderAt(t)` to render any moment deterministically.
- `china-night.mp4`: a seamless loop, 1080×1080 at 30 fps and exactly 12 seconds, silent.
- `stills/`: 3–4 PNG frames from the finished video.
- `NOTES.md`: the agent's notes on what it built, the reference facts it used for each landmark, how it rendered the video, and how long it took.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Side by side

[`comparison.mp4`](comparison.mp4) plays the two loops side by side (1920×960, 30 fps, 12 s). The labels give each run's build time, tokens and estimated API price. This is its frame at 6 s:

<img src="comparison.png" width="800" alt="The two China at Night dioramas side by side: Claude Fable 5.2 on the left, GPT-6.3 Astra on the right">

## December 12, 2026 generations

| Generation | First frame | Harness | Effort | Build time | Tokens | Est. API price | Files |
|---|---|---|---|---|---|---|---|
| [Fable 5.2 (Claude Code)](generations/fable-5.2-claude-code/) | <img src="generations/fable-5.2-claude-code/stills/china-night-t00.0s.png" width="260" alt="Fable 5.2 (Claude Code), first frame"> | Claude Code 2.1.337 (T3 Code) | xhigh, fast mode off | 1h 28m 53s | 17.2M in (16.7M cached) · 453K out | ~$29.37 | [video](generations/fable-5.2-claude-code/china-night.mp4) · [html](generations/fable-5.2-claude-code/china-night.html) · [notes](generations/fable-5.2-claude-code/NOTES.md) |
| [GPT-6.3 Astra (Codex)](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/stills/china-night-01.png" width="260" alt="GPT-6.3 Astra (Codex), first frame"> | Codex CLI 0.177.4 (T3 Code) | xhigh, Standard tier | 23m 14s | 6.46M in (6.37M cached) · 50K out | ~$5.26 | [video](generations/gpt-6.3-astra-codex/china-night.mp4) · [html](generations/gpt-6.3-astra-codex/china-night.html) · [notes](generations/gpt-6.3-astra-codex/NOTES.md) |

**How the runs were set up:**
- Both got `prompt.md` word for word as delegated tasks with no history, started 23 seconds apart.
- They ran on the same PC (NVIDIA GeForce RTX 3090) and shared its GPU for the first 23 minutes. Neither needed a follow-up message.

**How the numbers are measured:**
- **Build time:** wall-clock time from the prompt to the agent's final reply.
- **Tokens:** from each session's own log, matching T3 Code's turn records. Input includes cached tokens, and output includes reasoning.
- **Prices:** estimates at each model's list prices for the tier it used, per 1M tokens:
  - Fable 5.2: $8 input, $0.20 cache read, $16 one-hour cache write, $40 output.
  - GPT-6.3 Astra, Standard tier: $8 input, $0.40 cached input, $40 output.
  - Both runs went through subscriptions, so nothing was billed per token.

**Fable 5.2:**
- **Build:** about 46,200 static and 2,700 animated voxel boxes, with about 780 coloured lights baked into a 3D light volume, planar reflections on every water level and a 330-drone show.
- **Code and checks:** the page is 1,511 lines of HTML on three.js 0.170.0, built from 16 source files. The 3240×3240 capture took 108 s, and repeated renders and the loop seam are bit-identical by its own checks.
- **Look:** softer and warmer, with searchlight beams, and the palace and the Bund large and detailed. The forest inside the Great Wall's curve stays dark, and the Shanghai skyline reads smaller than a hero.
- **Outside its folder:** about 31 minutes in, it read the first 80 lines of an earlier run's capture script for browser flags.

**GPT-6.3 Astra:**
- **Build:** 50,286 instanced parts, 1,554 animated groups and a 288-drone show, lit by a baked coloured-light volume.
- **Code and checks:** the page is 1,051 lines of HTML on three.js 0.180.0. Its 0 s and 12 s frames share one hash by its own check.
- **Look:** brighter and more saturated. The Shanghai skyline dominates the back right, and the Great Wall draws a clear golden S-curve.
- **Outside its folder:** before starting, it read the installed daytime China skill.
- **Reference links:** its notes cite web pages, but the session had no web access, so the links are unverified.
