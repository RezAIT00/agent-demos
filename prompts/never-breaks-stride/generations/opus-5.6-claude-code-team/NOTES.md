# Never Breaks Stride

A 90-second looping film of one galloping horse whose world keeps changing art style. Built on 21 December 2026 by eleven Claude Opus 5.6 agents on extra high effort: a lead, eight builders and two standby helpers.

## Watch it

Open `never-breaks-stride.html` in Chrome or Edge. It is one file and needs no internet connection. It takes about 10 seconds to start, then plays muted until you press **Play with sound**.

| Key | Action |
|---|---|
| Space | pause |
| Left, right | scrub |
| Number keys, or the labels on the timeline | jump to a style |

## How it was built

1. The lead wrote a small engine and a crude film with a stand-in horse that already played from start to finish, plus the rulebook, [`CONTRACT.md`](CONTRACT.md).
2. All ten subagents started at once ([`AGENT_PROMPTS.md`](AGENT_PROMPTS.md)). Each builder owned its own files, worked in a private copy and released it with a tool that first test-rendered the whole film.
3. They left each other notes in [`board/`](board/). The critic reviewed in rounds and handed two jobs to the helpers: a new beach camera and a fix to the horse's chest.
4. The lead fixed the leap (the half-risen horse looked like a llama), ran the checks and rendered the video.

| Agent | Files |
|---|---|
| Lead | `src/00-core.js`, `src/90-main.js`, `src/shell.html`, `tools/build.mjs`, `browser.mjs`, `shot.mjs`, `publish.mjs` |
| Horse | `src/10-horse.js` |
| Real | `src/20-beach.js` |
| Paper | `src/30-paper.js` |
| Drawn | `src/40-drawn.js` |
| Craft | `src/50-craft.js` |
| Digital | `src/60-digital.js`, `61-burst.js`, `62-voxel.js`, `63-neon.js` |
| Motion | `src/05-path.js`, `70-director.js`, `80-audio.js`, `95-player.js` |
| Critic | `tools/render.mjs`, `tools/check.mjs` |

## How it works

- **One horse, one gait clock.** The horse is a single procedural mesh of about 165,000 triangles on 76 bones, with a four-beat gallop. Every style draws that same mesh, so the stride never breaks between worlds.
- **Every frame is a pure function of time.** Nothing carries over between frames, so the video can be rendered out of order, in parallel, and with several samples per frame.
- **The 2D styles use the horse's real shape.** They read its surface direction, depth and skin position, so pencil hatching, ink and brush strokes stick to the body.
- **The neon horse is covered in the film's own source code.**
- **The sound is synthesised**, with hoofbeats placed at the exact moments the hooves land.

## Rebuild it

```
npm install
node tools/build.mjs --out never-breaks-stride.html
node tools/shot.mjs --t 1,27,50,77 --cols 2 --out shots/look.png
node tools/check.mjs
node tools/render.mjs --workers 2 --out dist/film.mp4
```

Building needs only Node. The other tools need ffmpeg, a graphics card and Playwright's Chromium, and `tools/browser.mjs` looks for that browser in its Windows folder.

## Checked on the final version

- Frames rendered out of order match exactly, and the loop closes with no visible step.
- Planted hooves drift 3 cm at most.
- Frames take 2 to 10 ms at 1920x1080 on an RTX 3090.
- Picture and sound stay within 1 ms of each other in the live player.

## Known weak spots

- The music has only been measured, not heard: -14.4 LUFS, peak -1.0 dBFS.
- The oil horse sinks into the brushwork around 57.5 to 60.5 s. The pixel horse is small and seen from behind around 64 s.
- The older poses behind the pencil horse at 19.5 to 24 s look slightly muddy.
- `board/review.md` was written before the lead's fix to the leap, so its first weak spot no longer applies.
