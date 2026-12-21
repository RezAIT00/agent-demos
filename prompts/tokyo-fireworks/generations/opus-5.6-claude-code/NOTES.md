# Tokyo on fireworks night: build notes

## What was built

| File | What it is |
|---|---|
| `tokyo-fireworks.html` | The whole piece in one 221 KB file. The only external dependency is three.js 0.187.0 from jsDelivr, through an import map. |
| `tokyo-fireworks.mp4` | 1080×1350, 60 fps, 960 frames, 16.000 s, H.264 High yuv420p (CRF 15, about 30 Mbps), AAC 48 kHz stereo (about 271 kbps), faststart, 60,961,570 bytes. |
| `stills/` | Frames 0, 238, 588 and 806 (the Niagara), taken from the finished MP4. |
| `work/` | Source and tools. Not needed to play or post the piece. |

**The island.** The Sumida runs through the middle and falls off both ends. Mount Fuji stands at the back against the last sunset. Around the river are the Skytree, Asahi Beer Hall and its flame, Sensō-ji (gate, stalls, pagoda, main hall), Azumabashi, Tokyo Tower, Shibuya Crossing, Rainbow Bridge, the palace keep and moat, and a Shinkansen on a loop track. Five small islets float around it.

**The show (16 s loop)**

| Time | What happens |
|---|---|
| 0 s | A giant gold kiku, already open. It burst at 15.2 s and carries on across the seam. |
| 1.5–2 s | Red botan, lemon kiku |
| 3 s | Senrin, with a comet fan from a barge |
| 4.5–5 s | A quick pair of botan, then a short breath |
| 6.5 s | Gold yanagi hanging over the river |
| 7.8–8.4 s | Three botan |
| 9.3 s | Aqua kiku under the falling willow |
| 10–14.3 s | The Niagara pours from Rainbow Bridge while four gold kamuro fill the sky |
| 14.2 s | One red botan while the next big shell climbs |

**Live mode.** Drag to orbit, scroll or pinch to zoom, click the sky to launch a shell there. Sound starts on the first click or key press. The only interface is small icons.

## Key techniques

- **The fireworks are the lights.** Up to eight bursts at a time are real coloured lights, each with its own 2048² soft shadow map. They light the city, people, water, smoke and cloud. When many crowns are open at once, total brightness is compressed but colour is kept, so nothing clips to white.
- **Voxels.** Everything is modelled in code, then greedy-meshed with ambient occlusion per vertex (about 684,000 static quads). A custom deferred renderer runs on three.js.
- **City light.** 5,168 lanterns, windows and signs are baked at load into a coloured 3D light volume, with walls blocking light. Cone tracing through an occupancy volume adds soft ambient shading.
- **River.** A true mirror render, broken by small waves that are snapped to the voxel grid, plus glitter from each burst.
- **Sparks.** Every spark is a small cube whose position is an exact formula of its age (air drag, gravity, wind). No simulation state is kept, so any frame can be drawn on its own.
- **Smoke.** It stays, drifts downwind and is relit by every later burst.
- **Seamless loop.** Every motion completes a whole number of cycles in 16 s.
- **Sound.** Synthesised in the page from the same shell list: launch thump, whistle, boom, crackle, senrin pops, Niagara roar, crowd, taiko and water. Each boom arrives after its light, later for bigger shells. The mix is circular, so tails wrap across the seam.
- **Finish.** Seven-level bloom, a tone map that preserves hue, 2× supersampling.

## Real-world facts used

- The Sumida River festival fires about 20,000 shells from two sites on the last Saturday of July. That is why the shells climb from several barges and it is a summer night. [Tobu Railway](https://www.tobu.co.jp/en/sightseeing/news/1705.html), [Tokyo Weekender](https://www.tokyoweekender.com/event/sumidagawa-fireworks-festival-2025/)
- Tokyo Skytree is 634 m, with decks at 350 m and 450 m. It has a triangular base that turns round as it rises. Its two classic lighting schemes are Iki (pale blue) and Miyabi (violet). The model blends between the two. [Japan Guide](https://www.japan-guide.com/e/e3064.html), [Government of Japan](https://gov-online.go.jp/eng/publicity/book/hlj/html/201210/201210_04.html), [Wikipedia](https://wikipedia.com/wiki/Sky_Tree)
  - Sources differ on where it becomes fully round: about 300 m or about 350 m. The model uses 300 m.
- Tokyo Tower is 333 m. On the island it is 80 units tall against the Skytree's 156, close to the true ratio. [Skyscraper Center](https://www.skyscrapercenter.com/building/id/9405)
- Rainbow Bridge is 798 m long, with spans of 114, 570 and 114 m. Its white towers are about 126 m tall and its cables are lit white, green and red-pink. [Structurae](https://structurae.net/en/structures/rainbow-bridge-1993), [Wikipedia](https://en.wikipedia.org/wiki/Rainbow_Bridge_(Tokyo))
- Asahi Beer Hall is by Philippe Starck, 1989. The golden flame is 44 m long and 360 tonnes. [Asahi Group](https://www.asahigroup-holdings.com/en/company/headquarters/), [Atlas Obscura](https://atlasobscura.com/places/the-asahi-flame)
- Sensō-ji's five-storey pagoda is 53 m tall. [Lonely Planet](https://www.lonelyplanet.com/japan/tokyo/asakusa-and-around/attractions/five-storey-pagoda/a/poi-sig/1314671/1323663)
- Shell types: kiku has trails and botan does not. Yanagi droops like a willow, and senrin breaks into many small flowers. [GaijinPot](https://blog.gaijinpot.com/four-types-of-japanese-fireworks/), [JNTO](https://www.japan.travel/en/japan-magazine/2008_an-artistic-display-of-lights-in-the-night-sky-a-history-of-japans-spherical-fireworks/)
- A fire waterfall is a long line of separate burning sticks hung from a support, so the Niagara here is 48 separate strands. [Pyro Innovations](https://pyroinnovations.com/fireworkstraining_fireworkswaterfalls.html)

Shapes and night lighting were also checked against reference photos, mostly from Wikimedia Commons. None of them are used in the piece, and they are not in this repo.

**Artistic licence.** The landmarks are gathered on one island and are not to a common scale: the temple, keep and bridge towers are enlarged, and Rainbow Bridge's spans are shortened. In reality no Niagara hangs from Rainbow Bridge.

**Japanese lettering.** The signs are ordinary words, for example 雷門 (Kaminarimon), 金魚すくい (goldfish scooping), 居酒屋 (izakaya), 寿司 (sushi) and 本 (books). Their 16×16 dot patterns were traced from the Windows system font MS Gothic and stored as numbers in the code, so no font file is shipped or loaded. This is the one shape source that was not drawn from scratch.

## Exact render command

Run from `work/tool`. It needs Node, ffmpeg and Microsoft Edge; run `npm install` first if `node_modules` is missing.

```
node ../src/build.mjs
node render.mjs 2 ../frames ../../tokyo-fireworks.mp4 15
```

The arguments are supersampling, chunk folder, output file and CRF. It opens the HTML with `?render=1` in Edge on the real GPU, calls `renderAt(frame / 60)` for each of the 960 frames, and writes 16 lossless 60-frame chunks before the final encode. Chunks are tagged with the build, so after a crash the same command skips the finished ones. It refuses to run on a software renderer.

## Checks on the final build

- GPU: NVIDIA GeForce RTX 5090 through Direct3D 11, not SwiftShader.
- `renderAt(16)` and `renderAt(0)` are identical, pixel for pixel. Frames at 0, 5.1 and 12.7 s are identical whatever was rendered before them.
- Stepping across the seam changes fewer pixels than the same 0.1 ms step at any of eight other moments in the loop.
- Sound: −13.7 LUFS, peak −0.6 dBFS. An earlier render with the same sound code had no clipped samples and no click at the seam.
- Opening the HTML straight from disk works, with sound playing. Clicking, orbiting and zooming were tested in headless Edge at desktop and phone sizes on slightly earlier builds, at about 55 fps on this PC.
- **Not checked:** the sound was judged by measurement and spectrogram, not by ear. Live speed was not tested on a real phone or a weaker graphics card.

## Time taken

About 64 minutes from reading the brief to finished files (21 December 2026, 13:31 to 14:39), all by one agent with no subagents. The final film render took 145 seconds of that.
