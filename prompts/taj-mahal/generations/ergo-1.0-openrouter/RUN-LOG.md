# How this Ergo 1.0 run was done (harness log, written by the operator, not the model)

Model: `amazon/ergo-1.0` on OpenRouter, `reasoning.effort = "xhigh"`, `max_tokens = 131072`.

**Why it isn't an agent run like the others:** OpenRouter's only Ergo endpoint (Amazon Bedrock) does not
support tool use (`supported_parameters`: reasoning, include_reasoning, max_tokens, top_k, stop,
reasoning_effort) and takes text input only. OpenCode refused to start (`No endpoints found that support tool
use`). So Ergo could not create files, run code, or look at its renders. Opus 5.5, Astra 6.2 and Sol 6.2 could.

## Steps
1. **Attempt 1 (declined)**: identical `prompt.md` text plus a system note saying it had no tools and should
   output each file in a code block. Ergo answered in 6 s that it couldn't produce the MP4 or ffprobe stats
   without tools, and built nothing: `transcript/0-attempt1-declined-response.md`.
2. **Attempt 2 (the build)**: same prompt, sent by `harness/oneshot.py`. The system note now also said the
   operator would save its files and render the MP4 and stills with the capture method from the task. 292.7 s,
   52,185 completion tokens (24,180 reasoning), $0.158. Reply: `transcript/1-build-response.md`. It wrote
   `taj.html`, `capture.cjs`, `package.json` and `NOTES.md`, which were saved without edits. The original HTML is
   kept as `taj.v1-oneshot.html`.
3. Ran `npm install` and its `capture.cjs` unchanged. The page failed to load because of a syntax error in its
   own code: `let seed = 0x1653a6ra >>> 0;` (`r` is not a hex digit).
4. **Repair round (1 round, errors only)**: sent back only the error text a terminal would show
   (`transcript/2-repair-feedback.txt`), in the same conversation (`harness/repair1-request.json` is the exact
   request). No visual feedback or art direction. 25,162 completion tokens, $0.111, about 60 s. Ergo returned a
   full corrected `taj.html` (`transcript/2-repair-response.md`: the hex fix plus a few small safety changes it
   chose itself). This call used a second OpenRouter key, because the first had reached its spending cap
   (HTTP 402).
5. Rendered with **Ergo's own `capture.cjs`, unchanged**: Edge, RTX 5090 (D3D11), 2560x1440 to 1280x720
   Lanczos, 420 frames in 102 s. The MP4 and `stills/` were produced. Its script then crashed while writing
   `render-report.json` (`ReferenceError: gpu is not defined`, a scope bug), so the "Measured delivery render"
   section it meant to append to `NOTES.md` is missing.

## Result (ffprobe)
`taj.mp4`: H.264 High, yuv420p, 1280x720, 30 fps, 420 frames, 14.000 s, 5,844,567 bytes.

Total model time about 6 min of generation over 2 calls; total API cost about $0.27 including the declined
first attempt.
