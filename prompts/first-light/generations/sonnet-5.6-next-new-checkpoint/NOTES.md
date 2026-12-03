# FIRST LIGHT

Written at publishing time from the three agents' final reports. Their own working notes are in [TEAM.md](TEAM.md).

## Who built what

- **World** (`src/world/`): a roughly 600 m starship with layered hull plating, 278 incoming plates and an exposed skeleton; the shipyard with gantries, cranes, clamps and fly-through gates; drones, tugs, shuttles and astronauts; a planet with atmosphere, clouds and city lights. About 87,000 instances.
- **Film** (`src/film/`): camera and shot timing, lighting, sky and sun, welding sparks, engine plumes, motion blur, depth of field, bloom, grade and the sound cue list.
- **Producer** (`index.html`, `src/main.js`, `tools/`): harness, deterministic frame renderer, synthesized soundtrack, encode and integration. While integrating it also fixed two hull plates flying past the lens, a clipped engine exhaust, a bubble-like ignition ring and a heavily blurred whip pan.

## Rebuild

Needs Node (built with 24), Python with numpy and scipy, ffmpeg, and Chrome or Edge on Windows with a GPU.

    npm ci
    node tools/cues.mjs out/cues.json
    python tools/audio.py --ceiling -2.0
    node tools/render.mjs --workers 4
    python tools/encode.py

Single frames: `node tools/still.mjs 12 out/frame.png`.

A clean copy of this source was checked before publishing. The 59 cues were regenerated and the soundtrack matched the original byte for byte. Five stills (1, 12, 27, 34.5 and 38 s) matched the delivered master by eye and measured 29.8 to 38.9 dB PSNR against its H.264 frames, with the difference along fine edges. The whole film was not re-rendered.

## Weak points the agents named

- **Wide reveal, 8.6-9.6 s:** the ship gets lost in the busy yard and the camera nearly stops.
- **Power-up, 23.0-25.8 s:** subtle and very dark, especially on a phone.
- **Fly-past, 34.3-34.7 s:** the nearest exhaust is a bright block with a hard edge.
- **Fly-through, 18.5-19.1 s:** mostly empty sky.
- **Models:** clamp heads, shuttles and distant drones are boxy, drones and workers move simply, and heavy tugs have no visible grippers.
- **Planet from above:** looks swirly and marbled around 29-30 s.

The agents checked stills and measurements. They did not watch the film in motion or listen to it.
