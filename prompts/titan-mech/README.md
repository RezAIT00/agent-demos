# Titan Mech Walk

[`prompt.md`](prompt.md) asks a coding agent for a 15-second film, all in code, of a 50-metre walking war machine. It assembles itself in a floodlit dry dock, steps out onto a volcanic plain where every footfall craters the ground and throws rock, is seen from inside its own cockpit with live instruments, and stops on a ridge against a copper dusk sun. The walk has to be real: inverse kinematics that read the terrain, on a heightfield that deforms under each foot. The rules are strict. The page is one self-contained HTML file on raw WebGL2 with no libraries (not even three.js), no assets, no network requests and no AI generation of any kind. Every sound must come from a [Lumina SFX](https://github.com/LuminaBench/lumina-sfx) render, synced to the picture frame by frame.

Each generation delivers:

- `titan-mech.html`: the self-contained page. Opened normally, it is playable: WASD walks the mech and C switches to the cockpit. `titan-mech.html?render=1` is a deterministic film mode, and `window.renderFrame(t)` renders any moment exactly.
- `titan-mech.mp4`: 1920×1080 at 60 fps, exactly 900 frames (15 s), H.264 with an AAC soundtrack mixed from Lumina SFX renders.
- `stills/`: 5–8 frames from the film.
- `audio/`: the cue sheet, with the time, Lumina id and render command for every sound, plus the design files and mix scripts.
- `capture/`: the scripts that rendered the frames and encoded the MP4.
- `NOTES.md`: the agent's notes on what it built and how.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder and `{{LUMINA_SFX}}` with the path of a local clone of Lumina SFX.

## Side by side

[`comparison.mp4`](comparison.mp4) stacks the three films for posting on X: Gemini 4 Neon on top, Opus 5.5 in the middle and GPT-6.2 Astra at the bottom (1080×1824, 60 fps, 15 s). Each label gives the run's tokens, its build time and its estimated API price. The sound follows one film at a time, 5 seconds each from top to bottom, and that film gets a yellow border and a SOUND ON tag. This is its frame at 7 s:

<img src="comparison.png" width="400" alt="The three Titan films stacked: Gemini 4 Neon, Opus 5.5 and GPT-6.2 Astra, each labelled with tokens, build time and estimated API price">

## Generations

| Generation | First still | Harness | Effort | Build time | Est. API price | Files |
|---|---|---|---|---|---|---|
| [Gemini 4 Neon (Antigravity)](generations/gemini-4-neon-antigravity/) | <img src="generations/gemini-4-neon-antigravity/stills/01_foot_slam_dock.png" width="260" alt="Gemini 4 Neon, a foot slamming onto the dock"> | Antigravity (T3 Code) | xhigh | 52 min | $10.14 | [video](generations/gemini-4-neon-antigravity/titan-mech.mp4) · [html](generations/gemini-4-neon-antigravity/titan-mech.html) · [notes](generations/gemini-4-neon-antigravity/NOTES.md) · [cue sheet](generations/gemini-4-neon-antigravity/audio/cue-sheet.md) |
| [Opus 5.5 (Claude Code)](generations/opus-5.5-claude-code/) | <img src="generations/opus-5.5-claude-code/stills/01_assembly_t02.300.png" width="260" alt="Opus 5.5, the assembly at 2.3 s"> | Claude Code (T3 Code) | xhigh | 110 min active (6 h 36 min wall-clock, see below) | $34.74 | [video](generations/opus-5.5-claude-code/titan-mech.mp4) · [html](generations/opus-5.5-claude-code/titan-mech.html) · [notes](generations/opus-5.5-claude-code/NOTES.md) · [cue sheet](generations/opus-5.5-claude-code/audio/cue-sheet.md) |
| [GPT-6.2 Astra (Codex)](generations/gpt-6.2-astra-codex/) | <img src="generations/gpt-6.2-astra-codex/stills/01-landing.png" width="260" alt="GPT-6.2 Astra, a foot landing in the dock"> | Codex (T3 Code) | xhigh | 37 min | $7.23 | [video](generations/gpt-6.2-astra-codex/titan-mech.mp4) · [html](generations/gpt-6.2-astra-codex/titan-mech.html) · [notes](generations/gpt-6.2-astra-codex/NOTES.md) · [cue sheet](generations/gpt-6.2-astra-codex/audio/cue-sheet.md) |

Build time is the span from the first to the last event in the agent's own log. Neon and Astra finished before the PC's first crash, so theirs is plain wall-clock. Opus 5.5's run was cut off by two crashes and then paused, and its build time leaves that downtime out (see below). Each generation's `generation.json` has the timeline, the tokens, the price basis, the renderer and the video stats.

| | Gemini 4 Neon | Opus 5.5 | GPT-6.2 Astra |
|---|---|---|---|
| Input tokens (cached) | 18.1M (17.1M) | 62.3M (60.9M, plus 1.34M cache writes) | 8.47M (8.38M) |
| Output tokens (of which reasoning) | 311K (70.9K) | 593K (not split out in Claude Code's log) | 77.7K (18.0K) |
| Estimated API price | $10.14 | $34.74 | $7.23 |
| Price per 1M tokens: input / cached / output | $3 / $0.15 / $15 | $4 / $0.20 / $20, cache writes $8 (1-hour) | $8 / $0.40 / $40 (Standard tier) |
| Token source | Antigravity's conversation database | Claude Code's session log | the Codex rollout log |
| Code | 5,509-line HTML (259 KB) | 3,837-line HTML (292 KB), built from 18 files in `src/` | 663-line HTML (81 KB) |
| Film samples per frame | 3840×2160, 5 motion-blur sub-frames | 3840×2160, 8 motion-blur sub-frames | 3840×2160, 3 sub-frames over a 1/120 s shutter |
| Final render (900 frames) | 189 s | 271 s | not reported |
| Sound | 47 Lumina renders, 85 cues | 30 Lumina renders, 71 cues | 20 Lumina renders, 84 layers |
| Video size | 75.5 MB | 37.4 MB | 30.5 MB |
| CRF | 16 | 16 | 17 |

**About the prices.** They are estimates: each run's tokens at the model's official list prices on 2026-12-03 ([OpenAI](https://developers.openai.com/api/docs/pricing), [Google](https://aistudio.google.com/docs/pricing), and Anthropic's API reference for Opus 5.5). The runs went through subscription plans, so nothing was billed per token. Unlike the Light Park runs, this batch ran Codex at the Standard tier, not the Fast tier. All of Opus's cache writes used the 1-hour cache, billed at twice input.

**How the runs were set up.**
- **The prompt:** an orchestrating Claude Opus 5.5 session wrote it at the repo owner's request. It is one of seven film prompts in one batch, all sharing the same rules on pure code, Lumina SFX and capture, and the owner approved the seven scene ideas.
- **Starting the agent runs:** on 2026-12-03 at 02:01 UTC, that session started all 21 runs of the batch (7 prompts × 3 models) as delegated tasks with no history from the session. Each agent's folder held this prompt as `PROMPT.md` with its paths filled in, and the task message pointed the agent to it (quoted in each `generation.json`).
- **Effort:** xhigh for all three.
- **Hardware:** all 21 agents ran at the same time on one PC with an NVIDIA GeForce RTX 5090, so they shared it. All three Titan films were rendered on the RTX 5090.

The setups differ in ways that matter for a comparison:
- **Crashes and the pause (Opus 5.5 only):** with 21 agents rendering WebGL at once, the PC crashed with a GPU driver bugcheck at 03:08 and 03:54 UTC. Neon and Astra had already finished their Titan runs, at 02:54 and 02:39. The Opus run was cut off both times, and each time T3 Code restarted it after the reboot with its own "continue where you left off" message. At 03:56 the orchestrating session paused all the Opus runs, changed the PC's GPU settings, and resumed them one at a time. This one resumed at 08:04 with a message that only explained the pause, and from then on it was the only render job on the GPU. All the messages are quoted in its `generation.json`.
- **Opus 5.5's build time:** the log spans 6 h 36 min. The 110 minutes leave out the time when every agent was down after the first crash (03:08–03:45), the second reboot (03:54–03:56), and the pause and the wait in the queue (03:56–08:04). The agent's own `NOTES.md` estimates about 2 h 31 min of active time, because it counts the time the PC was down after the crashes.
- **Context from the orchestrating session (Opus 5.5 only):** the Opus agents ran under the same Claude Code account and working folder as the orchestrating session. So Claude Code's auto-memory put that session's memory index into their context: three one-line entries, four after the resume. They name the model mapping, the batch's folders, the Lumina SFX path with "remix needs --id", and later the GPU crashes. The path and the `--id` flag are also in the prompt. After its resume, this agent read the orchestrator's memory note on the crashes. It also opened an early `AUDIT.json` that the orchestrator's audit script had written into its folder at 02:10, which listed the deliverables it had not made yet. None of this describes the scene or another model's work. The Neon and Astra logs show no access to either.
- **Independence:** none of the three logs shows an agent opening another run's files. The Opus agent saw another Opus run's browser processes in its process listings and left them alone.

**Pure-code check.** The orchestrating session's audit script checked each HTML for libraries, imports, network calls, embedded binaries and asset files. It also checked the MP4 against the spec, looked for Lumina renders and a cue sheet with Lumina commands, and flagged any sign of a self-synthesised soundtrack. All three runs pass with no violations. Its one warning, the word "sine" in Neon's mix script, is a sine pan law in the mixer, not a generated sound.

## Not in the repo

- `node_modules` folders. Each generation's `package.json` restores its capture dependency; Neon's is in `capture/`.
- The Lumina WAV renders and the mixed WAVs. The cue sheets list every render command, the audio scripts rebuild the mixes, and each MP4 carries its final mix.
- Frame pulls, contact sheets and other check images in `capture/`, the picture-only MP4s that were muxed into the final films, and Opus's scratch folder `tmp/` (browser profiles and look-dev renders).
- Local paths in the copied text are replaced with `<this folder>` and `<lumina-sfx>`.
