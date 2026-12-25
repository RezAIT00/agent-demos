# Afterburn · Production notes

[Watch the film](https://rezait00.github.io/agent-demos/prompts/afterburn/generations/opus-5.6-gpt-6.3-astra-team/) · [Production prompt](../../prompt.md) · [Original MP4](https://github.com/RezAIT00/agent-demos/releases/download/afterburn-film/Afterburn.mp4)

## One track for fifteen cameras

The route in [course.py](../../shared/course.py) drives both planes, the road markings and the height of the gates. The pilots fly at different offsets from the same curved path. The cockpit speed comes from the plane's change in position. The race clock, fan temperatures and energy readings are fictional.

Ten Claude Opus 5.6 agents built the visual modules. A GPT-6.3 Astra orchestrator created the route, set the cuts, assembled the scene, reviewed the renders and finished the film. A second GPT-6.3 Astra agent handled sound. All ran at extra-high reasoning effort in T3 Code.

## Picture

The 40-second edit has 960 frames at 24 fps. Blender 5.2.3 LTS rendered the 1920 × 804 images in Cycles on an RTX 4070 Ti using OptiX, adaptive sampling up to 48 samples, a 0.35-frame shutter and Open Image Denoise. A separate cleanup pass aligned neighboring frames within each shot. A hard cut resets the filter.

One close-up showed speckles on the canopy even at the final sample count. A second render without haze isolated the cause. Smoothing the depth mask and keeping it off nearby glass cleared the cockpit while retaining distance between the towers.

The aircraft, pilots, stadiums and city were modeled with Blender Python. The lighting uses an adapted [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) HDRI from Poly Haven (CC0). The crowd and fireworks have a stylized look, especially in the wide stadium shots.

## Sound

The sound designer used OpenAI Sound for the original score and effects, then layered, processed and mixed them in Python. The [score directions](../../briefs/score.json) call for 180 BPM. The mix follows the racers as they swap sides of the frame, with the blue flyby at 8.2 seconds, the train at 19.5 and the finish at 39.

The stereo mix measures −15.5 LUFS integrated and −1.9 dBTP. The [repository copy](afterburn.mp4) has a lower video bitrate to fit GitHub's file limit. It preserves the master's 48 kHz AAC audio stream, frame count and resolution.

[Generation metadata and checksums](generation.json) · [Review instructions](../../review-notes.md) · [Contact sheet](contact-sheet.png)
