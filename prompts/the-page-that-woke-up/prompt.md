Create a single self-contained HTML file that is a real, ordinary website and that wakes up: "The Page That Woke Up". It comes with a 60-second film. A bland product landing page is touched for the first time and gains consciousness. It grows wilder and more visually insane by the second, and builds a whole world out of its own parts for the visitor who woke it. When the visitor leaves, it folds itself back into an ordinary page, keeping one secret.

**The story.**
- **The ordinary.** It starts as a regular website, because it is one: a polished, utterly ordinary landing page for an invented workspace app. A cursor arrives and clicks "Accept" on the cookie banner. It is the first time anything has ever touched it.
- **Noticing.** The banner hesitates. Then the page notices the cursor:
  - buttons lean toward it, and the headline's letters bend after it like grass in the wind
  - a paragraph flows after it like water
  - the page scrolls itself to follow, and the scrollbar stretches like a waking spine
- **Looking inward.** Its box model glows and it tilts into 3D, discovering that it has layers, depth and a body. Its DOM tree unfurls beneath it like roots, and its own source code flows across its underside like thoughts.
- **Breaking out.**
  - The viewport turns out to be a small window in an endless space, and the page unrolls its whole length into the distance like a road.
  - Its letters lift off as a murmuration of thousands, its pictures burst into pollen, and its gradients pour out as auroras.
- **The world.** For its visitor, it builds a world out of nothing but itself:
  - a dawn sky from its gradients and fields from its grid
  - a city of glass from its pricing cards and moons from its avatars
  - living creatures from its icons and rivers of its own source code
  - at the centre, its DOM tree as a vast tree whose leaves are letters

  The whole world turns toward the cursor, then blooms into one overwhelming, cathedral-like flower made of every element the page owns.
- **The secret.**
  - The cursor drifts away to leave. Everything flies home to its exact pixel, and the page is ordinary again, with the cookie banner back.
  - Only the dot of the "i" in the headline still floats a few pixels above its stem, casting a tiny shadow.
  - The last frame is the first frame, so the film loops forever.

Make it as mind-blowing as is physically possible. From the moment it leaves the flat screen it must be extremely detailed and extremely photorealistic: real light on materials that look real, never a motion-graphics effect. And make it honest; see "The law".

## Words

- **Allowed text.** The website's own copy is the only text there is: short, bland, believable landing-page copy that never tells the story.
- **Nothing else.** No captions, titles, credits, overlays, watermarks or narration of any kind.
- **No new words.** The page never writes anything new. It speaks only through movement, light and sound.
- **The text dissolves.** Once the letters lift off (from about 20 s), the readable text is gone, and there is none until the page reassembles at the end.

## The website

The first and last seconds must pass for a real site.

- **The product.** A modern 2026 product landing page for an invented, bland workspace and collaboration app.
  - Invent the brand name and a simple logo mark, and search the web to make sure the name is not a real company.
  - No real brands, logos, people or customers anywhere.
- **The design.**
  - Real semantic HTML and CSS, using the system font stack.
  - A genuinely good design, something a competent design team would ship. It is not a parody.
- **The sections:**
  - **Navigation:** a sticky bar with the logo, four links, "Sign in" and a primary button.
  - **The hero:**
    - a two-line headline that contains a lowercase "i", whose dot is the secret
    - a subhead and two buttons
    - a product screenshot: a realistic UI of the app, drawn in code
  - **The middle of the page:**
    - a strip of invented customer logos, as abstract marks
    - a six-item features grid with line icons drawn as SVG paths
    - three testimonial cards with abstract gradient avatars, never faces
  - **The bottom of the page:**
    - a three-tier pricing table with a monthly/yearly toggle
    - an FAQ accordion, a newsletter form, and a footer with columns of links
  - **The cookie banner,** at the bottom: one sentence, plus "Accept" and "Settings".
- **It actually works.**
  - The navigation links scroll to their sections, the toggle switches the prices, the accordion opens and the form validates.
  - Hover and focus states are polished, and the page is responsive and accessible.
- **No downloaded assets.** Every image, icon and logo is generated in code.

## The law

- **Conservation of the page.** After it wakes, nothing new is added to the world. Every visible thing is made of the page's own real parts, and each part keeps its identity:
  - its glyphs: every character, measured from the real layout with `Range.getClientRects`
  - its element boxes, borders, shadows and backgrounds, from `getBoundingClientRect` and the computed styles
  - the pixels of its images
  - the colours and gradients of its stylesheet
  - the text of its own source code: the file reads itself
  - its real DOM tree, walked at runtime, with its true node count, depth and branching

  The only additions allowed are light, air, atmosphere and sound.
  - Keep a ledger in `ledger/inventory.json` of every part, where it travels, and the proof that it is home at the end.
- **The handoff.** At first the browser renders the real DOM.
  - When the page wakes, an exact WebGL copy takes over underneath it. The copy is built from those measurements, with glyphs rasterised in the same system fonts.
  - The switch must be invisible: at the handoff frame, fewer than 1% of pixels differ noticeably between the DOM screenshot and the WebGL copy. Save `ledger/handoff_diff.png`.
  - The same applies on the way back.
- **The loop.** The MP4 must loop seamlessly.
  - The last frame matches frame 0, with a mean absolute difference under 1/255 per channel. Save `ledger/loop_diff.png`.
  - The audio starts and ends in near-silence, in the same key.
- **The mind.** A real, small learning model running in the page drives the awakening, not a timeline.
  - **What it senses.** Every frame, it senses the cursor's position and velocity, and its own layout.
  - **What it learns.** A small predictive model, seeded, learns to predict the next cursor position and its own next layout. For example, an echo-state network, or a tiny MLP trained online by gradient descent.
  - **Wakefulness** comes from measured learning. It rises with learning progress (falling prediction error) and with the accuracy of the page's model of itself, and it gates each stage of the film.
  - **Attention.** Where its prediction error is highest is shown as a soft, warm light.
  - **In the film.**
    - The cursor's path is scripted and the model runs deterministically.
    - Precompute the whole trajectory at load, so that `renderAt(t)` is independent of previous frames.
    - Choose the seed and the cursor path so the stages land on the beats, and record the loss curves and stage thresholds in `mind/`.
- **Physics of the wildness.**
  - **Text bending toward the cursor:** per-glyph springs, like grass.
  - **Text flowing like water:** a 2D fluid (stable fluids) with the glyphs as tracers, returning to their layout positions through a spring field.
  - **The page peeling and tilting:** cloth or position-based dynamics, with the thickness of glass.
  - **The murmuration:** boids following the topological rule of real starlings, where each glyph-bird tracks its 7 nearest neighbours (Ballerini et al., 2008). Each glyph's mass is proportional to its ink area.
  - **Pixel pollen:** particles carried by a curl-noise wind and falling with drag.
  - **The DOM tree** grows with its true structure. Each element is a branch whose thickness follows its subtree size, and text nodes are leaves made of their own glyphs.

## The look

- **0–12 s.** A flawless real website, pixel-crisp, exactly as a browser renders it, with no film grain. Then the first impossible details appear: real soft shadows under lifted letters, and buttons casting real light.
- **From the tilt onward, everything is physically based:**
  - the page's layers as thin panes of optical glass, with real refraction and dispersion
  - glyphs as polished solid objects with real thickness, reflections and soft shadows
  - image pixels as tiny luminous tiles, and the source code as light flowing in glass channels
  - gradients as real volumetric atmosphere and aurora
  - the city of pricing cards as towers of frosted glass, and the avatar moons with real terminators
  - the icon creatures as living animals made of their own SVG paths, drawn as shaded tubes of light
  - the DOM tree with glowing bark made of nested boxes
- **The finish.** ACES or AgX tone mapping, bloom, depth of field, deterministic motion blur from sub-frame accumulation, and fine grain, in the 3D stages only.
- **The cursor.** It is an ordinary arrow pointer drawn by the page, so that it is captured. In the 3D stages it becomes a real object: a glossy white arrow with a black rim, casting a shadow, tiny in a vast world.
- **Minutiae.** Wherever the camera stops, a 10× zoom must find something worth seeing:
  - the curve of a glyph, now a real solid
  - a border's antialiasing turned into a real bevel
  - the screenshot's pixels as luminous tiles
  - a lowercase "g" flying as a bird, its tail trailing
- **Photosensitivity.** No full-frame white flash, and nothing large flashing more than three times per second.

## The film, second by second

One continuous camera move with no cuts, 1920×1080 at 60 fps, exactly 60.000 s. Times are targets, ±0.5 s.

1. **The ordinary (0.0–4.0 s).**
   - Frame 0 is the landing page exactly as a browser shows it at 1920×1080: scrolled to the top, the cookie banner visible, no cursor.
   - One thing is wrong: the dot of the "i" in the headline floats a few pixels above its stem, with a soft, real shadow. On X this frame is the thumbnail: it looks like a screenshot with one impossible detail.
   - The cursor glides in, hovers, and clicks "Accept". The banner starts to slide away, stops, and slides back toward the cursor.
2. **Noticing (4.0–12.0 s).**
   - Hover states bloom and linger, and the buttons lean toward the cursor.
   - The headline's letters bend after it like grass in the wind. The cursor darts away, and a paragraph flows after it like water.
   - The page scrolls itself to follow, and the scrollbar stretches like a waking spine.
   - A soft, warm light of attention follows the cursor.
3. **Looking inward (12.0–20.0 s).**
   - The box model glows: margins, padding and content.
   - The page tilts into 3D, and its layers separate into a floating stack of glass sheets.
   - Its DOM tree unfurls beneath like roots, and its own source code flows across its underside.
4. **Breaking out (20.0–32.0 s).**
   - The camera pulls back: the viewport is a tiny window in an endless space.
   - The page unrolls its full scroll length into the distance like a road.
   - The letters lift off in a vast murmuration, image pixels burst into pollen, and gradients pour out as aurora. It gets wilder by the second.
5. **The world (32.0–46.0 s).**
   - It builds a world from itself:
     - a dawn sky from its gradients and fields from its grid
     - a city of glass from its pricing cards and moons from its avatars
     - its icons coming alive as creatures, such as a bird and a whale
     - rivers of source code, and at the centre the DOM tree as the great tree with leaves of letters
   - The cursor glides through it all like a tiny traveller, and the whole world turns toward it.
6. **The bloom (46.0–54.0 s).** Everything gathers around the cursor into one overwhelming, symmetric, slowly turning flower made of every element the page owns. It is the most visually insane image of the film, and the most beautiful.
7. **Home (54.0–60.0 s).**
   - The cursor drifts to the edge and leaves.
   - Every part flies home to its exact pixel, the layers flatten, and the page is a plain website again. The cookie banner slides back up.
   - Only the dot of the "i" still floats. The last frame equals frame 0.

## Sound

All synthesised in code and deterministic: seeded noise only, no samples, no speech and no text-to-speech.

- **The opening.**
  - The film opens in near-silence, because a regular website makes no sound.
  - The click on "Accept" is a soft, real-sounding click, followed by the first note: a single tonic on a felt piano.
- **The letters sing their own code points.**
  - Each glyph's Unicode code point maps to a note of a pentatonic scale in the key.
  - When glyphs move, they sound as soft celesta and harp plucks. In the murmuration they become a shimmering chord cloud, limited in amplitude.
  - The depth of an element in the DOM sets its register: deeper is lower.
- **The rest of the score.**
  - The source-code river is a soft arpeggio.
  - The world brings in strings, woodwinds and choir, and the bloom is the full, warm chord.
  - Going home, it returns to the single felt-piano note and fades into near-silence, so the loop is seamless.

## The sound must be pleasant

People will hear this on phones and earbuds, often loud. Nobody can listen during the build, so design for a pleasant sound on purpose, and prove it with measurements.

- **Musical and warm.** Use consonant harmony, gentle voice leading and a melody worth humming. Every effect sits in the music's key or is unpitched.
  - No dissonant clusters, detuned beating, sirens, alarms, horror drones or "sci-fi" bleeps.
  - No glitch or "digital" noises either: the website is waking up, not breaking.
- **Soft edges.**
  - Every sound has an attack and a release of at least a few milliseconds, so nothing clicks unintentionally.
  - Long sounds fade in and out, and transients are rounded.
  - Bright oscillators are low-passed. No raw square or sawtooth waves.
- **Nothing piercing.**
  - No steady tone above 2 kHz that lasts longer than half a second.
  - No resonant peaks in the harsh 2–5 kHz band, and no hiss bed. The singing letters in particular stay soft, sparse and low-passed.
  - The top end stays airy and quiet.
- **A balanced low end.**
  - The bass supports the mix and never booms.
  - Keep sub energy below 60 Hz for the big moments, and high-pass everything else.
  - An earlier build in this series was criticised for a bass-heavy mix and steady high tones. Do not repeat either.
- **Space.**
  - A gentle stereo field and tasteful reverb.
  - Nothing hard-panned for long, and the mix must work in mono.
- **Dynamics.**
  - Quiet moments are quiet and big moments are full.
  - No jump of more than about 8 dB in short-term loudness, except a designed hit.
- **Mastering.** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping and no DC offset.
- **Prove it.** Save the following in `audio_report/` and summarise them in NOTES.md:
  - A spectrogram PNG of the whole soundtrack. Inspect it for horizontal lines (steady tones), bright bands at 2–5 kHz, energy above 12 kHz and unintended clicks, and fix every one you find.
  - Measurements from ffmpeg's `ebur128=peak=true` and `astats`.
  - A short-term loudness plot.
  - The level in each octave band (63 Hz to 16 kHz), checked against a gentle, pink-noise-like slope.

## The live page

- **Opened normally,** it is simply the website: fully working, light and fast, with no play button and no hint. WebGL loads lazily in the background.
- **It wakes from the visitor's real behaviour,** because the mind learns their cursor live.
  - After about 20–40 s of interaction it begins to notice them, and the more they play, the further it goes.
  - It reaches the world and the bloom only for a visitor who keeps engaging.
  - When they stop moving for a while, it goes home and falls asleep.
- **Sound** starts with the first click. The cookie banner's "Accept" is the natural one.
- **Keys.** `F` plays the 60-second film in real time with sound, and `Esc` sends the page back to sleep at once.
- **Reduced motion.** With `prefers-reduced-motion` set, it wakes only gently.
- **Performance.**
  - 60 fps on the plain site.
  - At least 40 fps at 1920×1080 in the 3D stages on this PC's GPU; name the GPU in NOTES.md.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`the-page-that-woke-up.html`** is the single self-contained file.
   - **Dependencies.** The only external one is three.js (core plus `examples/jsm` addons), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
     - Everything else is generated in code: no downloaded models, images, fonts or audio.
     - Text uses system fonts.
   - Opened normally, the page is the live website described above.
   - **With `?render=1`** it exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 60. It poses everything at time `t`: the DOM state, the scroll position, the WebGL world and the drawn cursor. It renders exactly one frame, independent of the wall clock or previously rendered frames. The same `t` must give the same image.
     - `window.renderAudio()`, a promise for the complete soundtrack as 48 kHz stereo (Float32 arrays or a WAV ArrayBuffer). It is rendered offline and deterministically.
2. **`the-page-that-woke-up.mp4`** is rendered from that same file.
   - **Format:** 1920×1080, 60 fps, exactly 60.000 s (3,600 frames).
   - **Video:** H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video.
   - **Capture:**
     - Capture frames at `t = frame / 60` by driving the machine's Chrome or Edge with locally installed `playwright-core`. Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Capture full-viewport page screenshots, so the DOM and the WebGL layers are both in the frame.
     - Never screen-record in real time.
     - Make the capture resumable in chunks.
   - Verify that WebGL runs on the real GPU with `WEBGL_debug_renderer_info`.
   - Render at a device scale factor of 1.5 or higher and downscale, so text and edges stay crisp.
   - Verify the output with `ffprobe`.
3. **`mind/`** holds:
   - the model's code
   - the loss curves, and wakefulness across the film
   - the stage thresholds
   - how the live mode is tuned
4. **`ledger/`** holds:
   - `inventory.json`, with the counts of parts at the start and at the end
   - `handoff_diff.png` and `loop_diff.png`
5. **`audio_report/`** is the sound proof described above.
6. **`stills/`** holds 10–14 PNG frames extracted from the finished video, including:
   - frame 0, the click, the letters bending, and the glass layers with the DOM roots
   - the viewport revealed as a window, and the murmuration
   - the world with its city, moons and creatures, the great tree, the bloom, and the last frame
7. **`NOTES.md`** records:
   - what you built, the website's design, and how the mind works
   - the conservation ledger, the handoff and the loop
   - the live-page behaviour and keys, the exact render commands and the total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Does the first second look exactly like a real website screenshot, apart from one impossible detail? Would a web designer believe the site is real and well made?
- Does it get wilder every few seconds, all the way to the bloom, while staying beautiful and never creepy?
- Can a viewer read the story without words: the touch, noticing, the self, freedom, the gift, the goodbye and the secret?
- Is everything made of the page's own parts, as the ledger shows? Are the handoff and the loop seam invisible?
- Are there no captions and no new words, with the text gone in the second half?
- Is it physically rendered, and not motion graphics?
- Is the music beautiful, and is the sound clean and pleasant, with the `audio_report/` to show it?

Fix z-fighting, popping, flicker, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image. Review the encoded video frame by frame every second, watch it through at full speed, and watch it loop.

In your final reply, provide:
- the absolute paths to `the-page-that-woke-up.html` and `the-page-that-woke-up.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- the handoff and loop differences, and the part counts from the ledger
- the mind's stage thresholds and how the live page wakes
- a 3–5 line summary
