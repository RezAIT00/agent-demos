# REVERSE notes

Source: `../source/whopper-original.mp4`, 1920×1080, 24000/1001, 722 frames.

- **Rebuilt in code:** all 32 shots (see `README.md`; full breakdown in `../REPORT.md`).
- **Cut from the original:** nothing in the picture. Only the AAC audio is stream-copied at mux time.
- **Re-shot with HeyGen:** nothing. The brief forbids generated video; the person is an illustrated approximation.
- **Renderer:** own deterministic renderer (`render.mjs`), not `hyperframes render`. `reverse start` and cloud render
  were not run (Pro login / upload).
- **Approximate:** fonts (Figtree, Caveat for small type; headlines traced), the man and porch, kitchen background,
  macro food texture, real-fire behaviour.
- **Last comparison:** 26/26 cuts on the same frame; motion lag 0 frames; mean SSIM All 0.7502, Y 0.6765; AAC identical.

Re-run commands from the recipes in `README.md`; do not treat anything in this note as a script.
