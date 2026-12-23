# World Slices XL in Blender: notes

## What it is
One unbroken flight, 1920 x 1080, 60 fps, 6,756 pictures, 112.6 s, and it loops. Blender 5.2.0 LTS, Cycles on one RTX 3090, built and rendered by Python scripts in background mode. Six agents each owned a part of the world and published it as one file. A shared assembler links the files into the scene.

## The world
- A round disc, 2.4 km across, floating above a sea of clouds. The original prompt asks for 4.5 km. The smaller disc keeps the landmarks readable from far away and the ground full. Everything alive or built has its real size. Mountains and canyons are compressed.
- Eight slices, one per country. Each has its landmark, at least ten more places, moving people, traffic and animals, and cut faces with real rock layers.
- Every slice hides something in the cut face the camera flies at: a hot spring in Japan, a painted tomb in Egypt, a Viking ship in Iceland, the sea from the side in Brazil, fossils in the United States, a stepwell in India, jellyfish and a wreck in Australia, a fossil skeleton in Kenya.
- Real elevation data shapes Fuji, the Grand Canyon, Rio, the Icelandic glacier and Uluru.

| | Per country, limits the agents worked to |
|---|---|
| Always there | 8 million unique triangles, 50,000 objects |
| Extra detail near the camera | 10 million unique triangles, 80,000 objects |
| Life | at least 1,000 people and 100 vehicles or boats in the populated countries, at least 300 animals and birds everywhere |

Egypt, for example, ended up with 3,986 people, 258 vehicles and boats and 467 animals; Japan with 2,611, 262 and 492.

## The fold
Every slice hinges at its rim until eight countries hang on the walls of a well, land facing inward. The sun sets, the towns switch their lights on, and the core becomes a small sun in a hollow world. The camera flies through it, past an eclipse, into the core and out above the clouds, and the slices slam shut. Because the slices move and turn over, no material may use world coordinates (`tools/spacecheck.py` checks that).

## Rendering
- 48 samples per pixel with denoising, half-float EXR, about 18 to 21 seconds per frame. The first film has 2,221 frames at 30 fps: 22 December, 08:24 to 19:53.
- The clouds are rendered as their own layer with 12 samples. `world/grade.py` puts the layers together and does the glow, haze and colours, outside Blender.
- Each stretch of the film loads full detail only for the countries nearby and light copies of the rest, otherwise it would not fit into the graphics card.

## The slower version
The first film ran 74 seconds and was too fast for comfort. The final one plays the same flight slower and at 60 fps, without rendering everything again:
- Its pictures sit between those of the first film. About 1,300 of them were rendered in Blender at exactly the right moment, at the places where movement is hardest. The others are in-between pictures from RIFE v4.25, a small network that works out a picture between two rendered ones.
- `slow/` measures how evenly every picture moves on from the one before. Uneven steps went from 198 to 47, and 24 of those 47 are the white flash or false alarms.
- The sound was mixed again for the new length, not stretched.

## Sound
`audio/` mixes real recordings and one piece of music to the flight. Loudness is -15.3 LUFS, peak -1.2 dB. No AI clips and no synthesised effects.

## Known weak spots
- About 23 pictures still move a little unevenly.
- A dark block in Australia's cut face and a small blue wedge at the edge of Brazil.
- The Taj Mahal's garden is brown while the world folds up.
- A few people walk on the spot at a viewpoint in Rio.
- The agents checked the soundtrack by measurements only.

## About these files
- `world-slices-xl.mp4` is a smaller copy, because the 381 MB master is too large for the repo. The sound is identical. The master is in the [release](https://github.com/RezAIT00/agent-demos/releases/tag/world-slices-xl-scene).
- The Blender scene is a separate [download](https://github.com/RezAIT00/agent-demos/releases/tag/world-slices-xl-scene). It holds the flight at its original speed: 1,800 frames at 30 fps, 60 s. The film shows the same flight slower.
- The scripts in `source/` are the agents' working files. They need the downloaded models, textures and recordings, which are not in the repo, so they do not run from a fresh clone.
- Local paths are replaced with `{{FOLDER}}`, `{{BLENDER}}`, `{{FFMPEG}}`, `{{PYTHON}}`, `{{HOME}}` and `{{OTHER_PROJECT}}`, and thread numbers with `{{AGENT_THREAD}}`.
- For publishing, a few lines in the contract, `fill.md` and the messages were cut or reworded, and two messages were left out. They were about the PC, accounts and other projects on it. The rest is as the agents got it.
- The original model downloads and the rendered frames are not in the repo.
