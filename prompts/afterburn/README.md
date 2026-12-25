# Afterburn (Agent Team)

Orange 07 and blue 21 enter the final lap wing to wing. They dive off a rooftop, skim a rain-soaked market and slip under a moving train. With eight seconds left, the pilot of 07 hits boost for the climb back to the stadium.

[**▶ Watch Afterburn**](https://rezait00.github.io/agent-demos/prompts/afterburn/generations/opus-5.6-gpt-6.3-astra-team/) · [**Read the full production prompt**](prompt.md) · [Download the master](https://github.com/RezAIT00/agent-demos/releases/download/afterburn-film/Afterburn.mp4) (193 MB)

[![Two ducted-fan racers fly past the grandstand with fireworks above the city](generations/opus-5.6-gpt-6.3-astra-team/poster.jpg)](https://rezait00.github.io/agent-demos/prompts/afterburn/generations/opus-5.6-gpt-6.3-astra-team/)

## How the agents were prompted

[**prompt.md**](prompt.md) collects the shared world specification, the 15 timed shots and the eleven individual assignments. The ten visual agents read the same brief and flight path. The sound designer received a separate timeline. The creative instructions retain their original wording, with the formatting cleaned up, local paths replaced by placeholders and private setup details removed.

| Assignment | Agent | Deliverable |
|---|---|---|
| [01 · Aircraft](briefs/01-racer.md) | Claude Opus 5.6 | `modules/racer.py` |
| [02 · Cockpits and pilots](briefs/02-cockpit.md) | Claude Opus 5.6 | `modules/cockpit.py` |
| [03 · Skyline](briefs/03-skyline.md) | Claude Opus 5.6 | `modules/skyline.py` |
| [04 · Street canyons](briefs/04-canyon.md) | Claude Opus 5.6 | `modules/canyon.py` |
| [05 · Raceway](briefs/05-deck.md) | Claude Opus 5.6 | `modules/deck.py` |
| [06 · Bridges, maglev and tunnel](briefs/06-transit.md) | Claude Opus 5.6 | `modules/transit.py` |
| [07 · Stadiums and crowds](briefs/07-arena.md) | Claude Opus 5.6 | `modules/arena.py` |
| [08 · Track gates and effects](briefs/08-effects.md) | Claude Opus 5.6 | `modules/effects.py` |
| [09 · Lighting and color](briefs/09-light.md) | Claude Opus 5.6 | `modules/light.py` |
| [10 · Camera and edit](briefs/10-camera.md) | Claude Opus 5.6 | `modules/camera.py` |
| [11 · Sound and score](briefs/11-sound.md) | GPT-6.3 Astra | `Sound/Afterburn.wav` |

The [eight follow-up messages](review-notes.md) cover the livery, cockpit speed, skyline, exhaust, fireworks, spray and stereo placement. The [score prompt](briefs/score.json) includes the musical direction for each section.

## Running the prompt again

1. Copy the contents of [shared/](shared/) into an empty project folder. It contains the [world specification](shared/PRODUCTION.md), [flight paths](shared/course.py), [Blender test script](shared/check.py) and the [camera data](shared/reviews/Rig-movement.json) used in the sound revision.
2. Replace `{{FOLDER}}` with that directory, `{{BLENDER}}` with the Blender executable and `{{CC0_LIBRARY}}` with a local asset library. The test script targets Windows and an NVIDIA OptiX GPU.
3. Give each artist their own linked assignment above. Keep the shared motion and cut times fixed. Have the orchestrator assemble and review all ten visual modules, then align the stereo mix to frame 1.

## Generation

| Team | Build time | Film | Preview |
|---|---|---|---|
| [Claude Opus 5.6 + GPT-6.3 Astra](generations/opus-5.6-gpt-6.3-astra-team/) | 2 h 22 min | [40 s · 1920 × 804 · 24 fps · stereo](generations/opus-5.6-gpt-6.3-astra-team/afterburn.mp4) | <img src="generations/opus-5.6-gpt-6.3-astra-team/poster.jpg" width="280" alt="Side-by-side overtake on the final lap"> |

<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01.jpg" width="32%" alt="Orange pilot approaching the launch gate"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/02.jpg" width="32%" alt="Orange 07 and blue 21 above the neon market"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/03.jpg" width="32%" alt="Light ribbons around the racers inside the tunnel">

[12-frame contact sheet](generations/opus-5.6-gpt-6.3-astra-team/contact-sheet.png) · [Production notes and credits](generations/opus-5.6-gpt-6.3-astra-team/NOTES.md) · [Generation metadata](generations/opus-5.6-gpt-6.3-astra-team/generation.json)
