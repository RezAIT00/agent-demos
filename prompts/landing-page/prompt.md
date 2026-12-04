Design and build a mind-blowing, X-showcase-worthy landing page inside `{{FOLDER}}` (work ONLY inside this folder; apart from tool installs and caches, touch nothing outside it; if you need a local HTTP server, use a random high port 4xxxx and stop it before finishing).

## Environment Notes
- Windows environment notes: Node 24, `ffmpeg`, and Microsoft Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`, usable via `playwright-core` with `channel: 'msedge'` + `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`) are installed; use `npm.cmd` if installing `playwright-core` locally.

## Creative Direction & Quality Bar
- **Extraordinary design craft above all else:** Invent a cohesive, original concept/product/studio that feels tangible, iconic, and museum-grade (for example: a precision optical instrument, architectural timepiece, acoustic hardware, kinetic design atelier, or solar/lunar observatory instrument — avoid generic "AI SaaS" copy, purple-blue neon slop, or cliché 3-card feature grids).
- **Compact & punchy — NOT a long page:** Build a tight, arresting experience designed to pop immediately above the fold (1 viewport hero showcase, or at most ~1.5–2 tightly composed viewports total). Every pixel on screen should earn its place: razor-sharp typographic hierarchy, generous intentional whitespace, refined grid alignment, hairline borders, subtle texture/grain, and unmistakable taste.
- **Alive and animated for an X showcase:** The page must feel immediately captivating in motion — refined entrance choreography, a rich living centerpiece (e.g., interactive custom Canvas 2D / WebGL / SVG kinetic art or precision mechanical/optical visual running smoothly at 60 fps with cursor reactivity), crisp magnetic/tactile micro-interactions, and tasteful motion curves. Nothing janky, chaotic, or gimmicky.
- **Signature Light ↔ Dark Mode Transition (Hero Feature):** Make switching between Light and Dark mode an unforgettable, jaw-dropping moment:
  - Place a prominent, tactile, beautifully designed Light/Dark mode toggle right in the main composition (and support keyboard shortcut `T` or clicking it).
  - Trigger a choreographed, silky transition radiating directly from the toggle button (e.g., an expanding circular clip-path / View Transitions API wave with a smooth custom fallback so it works reliably in Chromium/Edge and captures cleanly frame-by-frame) — NOT a plain instant color swap or flat CSS fade.
  - Design **two genuinely distinct, curated palettes** — a luminous, warm editorial daylight palette (warm alabaster/stone/paper, deep ink, warm shadows, sunlit accents) and a rich, atmospheric dark palette (deep obsidian/charcoal, crisp ivory type, controlled specular highlights/glow) — where the animated centerpiece itself morphs its lighting, atmosphere, and details seamlessly between day and night.

## Deliverables
1. `index.html` — self-contained, zero-build-step interactive landing page (works opened directly or served locally; pinned Google Fonts with clean fallbacks are fine).
2. `stills/` — high-resolution PNG screenshots captured in real headless Edge (GPU-accelerated, not SwiftShader) showing:
   - `light.png` (Light mode, 1280×720 or 1440×900)
   - `dark.png` (Dark mode)
   - `transition.png` (caught mid-transition showing the Light ↔ Dark wave/morph!)
3. `showcase.mp4` — a crisp, X-ready 10–14 second showcase video (1280×720 or 1920×1080, 30 or 60 fps, H.264 High, `yuv420p`, CRF ≤ 18, `-movflags +faststart`, no audio) captured cleanly through `playwright-core` + `ffmpeg` demonstrating the live animations, subtle interaction/cursor response, and at least one full Light → Dark → Light transition so it pops on X.
4. `NOTES.md` — concise notes on the design concept, typography/color choices, transition mechanics, and capture verification.

## Visual Self-Critique Loop
- Render and inspect your own screenshots (`light.png`, `dark.png`, `transition.png`, and frames extracted from `showcase.mp4`) using your image-reading tool.
- Critique them harshly like a design director: check contrast, spacing, alignment, font rendering, visual focal point, animation clarity, and whether the light/dark transition actually looks extraordinary mid-frame. Fix any flaw and re-verify before finishing.
- Make all creative decisions autonomously without pausing to ask mid-run questions.

Final reply: absolute paths to `index.html`, `showcase.mp4`, and `stills/`, ffprobe stats for `showcase.mp4`, and a concise 3–5 line summary of the design and transition.
