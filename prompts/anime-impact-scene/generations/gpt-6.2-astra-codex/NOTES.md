# Porcelain Thunder

A 13.4-second anime short set in a flooded mountain shrine. A swordswoman strikes a hovering fox mask. Its glazed surface fractures before the pressure wave reaches the water.

## Watch

Open **Porcelain Thunder.mp4** for the 1920 × 1080 film at 30 fps with stereo sound. **index.html** is a self-contained offline edition that draws the scene live. Open it in a browser and press Play. Space toggles playback, M toggles sound, and the slider scrubs the film.

## Make changes

The seven JavaScript files in **src** paint the film with Canvas 2D. **film.js** contains the camera setups, cut times and pose keys. **swordswoman.js** holds the character rig and portrait. **guardian.js** paints the ceramic mask and cuts its surface into 29 fracture cells. **valley.js**, **impact.js** and **accents.js** draw the environment and effects. **ink.js** supplies the shared brush and cel functions.

**tools/sound.py** synthesizes the plucked-string score, bells, ceramic, water and low-frequency impact using NumPy. All sound is generated from oscillators and seeded noise.

| Time | Shot |
| --- | --- |
| 0.00–2.53 s | Standoff at the shrine |
| 2.53–4.53 s | Eye close-up |
| 4.53–5.35 s | Hand on the sword |
| 5.35–8.00 s | Backswing, cut and pressure wave. Contact at 6.10 s |
| 8.00–9.80 s | Porcelain breaking in slow motion |
| 9.80–13.40 s | The last shard settles into the lake |

## Rebuild

Use Node.js, Python with NumPy installed and FFmpeg on PATH. Run the following from this directory.

~~~sh
npm ci
python tools/sound.py
node tools/player.cjs
node tools/composition.cjs
node tools/render.cjs movie
~~~

The player bundle embeds its drawings and AAC soundtrack. The **composition** directory contains a separately seekable HyperFrames edition, with local assets and a paused GSAP timeline. The MP4 renderer draws each of the 402 frames from the same source and pipes raw pixels directly to FFmpeg.