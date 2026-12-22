# Review of the final build (CRITIC, 21 Dec 19:17)

Verdict: ready to render. Nothing below blocks it.

## Excellent
- 0-7 and 87-90, beach: hero light, water, spray, coat and mane. The loop closes without a visible step.
- The gallop: correct footfall order, a real suspension phase, hooves that stay planted. It carries every style.
- 7-16.5: the new beach camera (low rear, side, sun behind the head, front quarter).
- 17-18: the beach becomes a pencil drawing.
- 24-41.5: ink, comic and anime are three clearly different hands, and the page turns bend printed sheets.
- 42.3-46: the engraved horse leaves the page, with a shadow on the desk.
- 47-53 origami, 53.5-54.5 paint splash.
- 62-63.5: dive through the monitor. 66-80: pixel, voxel, wire and neon grow out of each other.
- 81-88: glass burst, then a horse of particles that turns back into the real one. Best sequence after the opening.

## Still weak, most important first
1. 42.0-42.2: while the front half rises and the back is still flat, the horse reads as a llama with a tail for about 0.2 s. Fix: raise the hips earlier, or lean the neck forward.
2. 57.5-60.5: legs and head of the oil horse partly sink into the busy brushwork.
3. 63.8-64.4: the pixel horse is small and seen from behind before the camera swings to the side.
4. 19.5-24: the older sketched poses behind the pencil horse are dense, slightly muddy. At 21 the horse is small.
5. 31.5-33: comic sound words are cut by the frame edge.
6. 1.5-3: the push to the hooves crops the forehead on the way.
7. 70-74: the voxel horse looks a little woolly.
8. First load: about 6 s of boot, 15 s of shader compile in total.

## Checks
- tools/check.mjs, default checks: all passed on the final sources (run ~19:11). Determinism 0 of 48 frames differ. Loop at 90 is no larger than an ordinary hoof landing. Planted hooves drift 2.7-3.0 cm. Slowest sampled frame 13.4 ms at 1920x1080 (t=17.6), one sample. Slowest module compile 3.6 s (digital). No engine or GL errors.
- `--only jumps`, 19:15: no unexplained cuts found. It lists peaks and only fails on errors, so its "passed" says little; I read the list. The largest is the single white flash at 81.05 (intended, fades in about 0.15 s). The 135 entries in 18-42.3 are drawing on twos and page turns.
- Player at 1600x900, 1024x600 and 414x820: no errors, labels and title no longer collide.
- tools/render.mjs, 80-82 s with sound, on the final sources: 120 frames, h264 1920x1080 yuv420p bt709, AAC 48 kHz, peak -1.0 dBFS after an automatic -2.4 dB.

## Not verified
- Nobody has listened to the score. It was only measured: -11.9 LUFS, true peak +1.4 dBTP before the renderer lowers it. A person should play it once.
- The full 90 s have not been rendered in one go.
- Only this machine, only Chrome.
