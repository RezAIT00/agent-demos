# Rebuilding the film

This is the agent's source. Run everything from this folder. It was not re-rendered at publishing.

## What you need

- An NVIDIA GPU, Python 3.14, ffmpeg and Blender 5.2.1. The build ran on Windows with an RTX 5090.
- Python packages: `pip install moderngl numpy scipy opencv-python skia-python OpenEXR soundfile kokoro-onnx`
- These downloads, which are not in the repo:

| Asset | Put it at | Source | Licence |
|---|---|---|---|
| Red Hat Display | `assets/fonts/RedHat.ttf` | github.com/google/fonts, `ofl/redhatdisplay` | SIL Open Font License 1.1 |
| Earth at night, SVS 3615 | `assets/dl/earth/svs3615.jpg` | svs.gsfc.nasa.gov/3615 (NASA/Goddard Scientific Visualization Studio) | public domain |
| MakeHuman base mesh and skeleton | `assets/dl/human/` (`base.obj`, `default.mhskel`, `default_weights.mhw`) | github.com/makehumancommunity/makehuman | CC0 |
| VSCO 2 Community Edition | `assets/dl/vsco/`, the files in [`assets/vsco-samples.txt`](assets/vsco-samples.txt), with `/` in each path written as `__` | github.com/sgossner/VSCO-2-CE | CC0 |
| Kokoro v1.0 | `assets/dl/voice/kokoro.onnx` and `voices.bin` | github.com/thewh1teagle/kokoro-onnx | Apache 2.0 |

Everything else is made by the code: title lettering, butterfly, flower, crystals, leaf, projector, light world, clouds, music and effects.

## Render the whole film

```bash
BL="blender -b --factory-startup -P"

# 1. drawn assets (CPU)
python src/glyphs.py                 # title outlines
python src/bake_wings.py             # butterfly wing art
python src/shard_geo.py -env         # shards: solved camera, glass pieces, facet tilts, light room
python src/leaf_geo.py               # leaf: outline, painted blade, drops, blossom bed

# 2. Blender plates -> work/bl/<name>/NNNN.exr    (frames, scale %, samples)
python src/plate.py                  # sunrise picture that the glass letters refract
$BL src/bl/lens.py    -- 56-138  100 128
$BL src/bl/garden.py  -- 487-572 100 112
$BL src/bl/crystal.py -- 572-634 100 128
$BL src/bl/prism.py   -- 680-728 100 100
$BL src/bl/shards.py  -- 635-690 100 300
$BL src/bl/leaf.py    -- 706-849 100 128
$BL src/bl/letters.py -- 922-1055 100 128

# 3. picture -> lossless one-second chunks in work/seg
python src/wave.py                   # particle wave grains, 0.7 GB in work/grains
python src/film.py render

# 4. sound -> work/au
python src/voice.py
python src/score.py music
python src/score.py fx
python src/score.py mix

# 5. files in out/v2/  (OUT=name in front picks another folder)
python src/encode.py film novoice
python src/encode.py check           # size, fps, frames, loudness, peak, decode errors
```

Steps 2 and 3 stop by themselves after a few minutes so that renders can share a GPU. Run the same line again until it prints `ALL DONE`; finished frames are kept. The Blender frames take about 40 minutes on an RTX 5090 and 1.2 GB of disk.

`encode.py compare` also makes a side-by-side. It needs the main recording at `reference/X0QgqzJuhMo.mkv`, which is not in the repo.

## Render one shot again

`film.py render FIRST LAST` renders every one-second chunk that holds those frames. Then run step 5. If the shot has a Blender plate, put `FORCE=1` in front of its line from step 2 and run that first.

| Shot | Frames | Source | Blender plate |
|---|---|---|---|
| Projector lens, LIGHT | 56-138 | `src/shots/s01_lens.py` | `lens` |
| Xenon arc | 125-192 | `src/shots/s02_xenon.py` | |
| Spark and explosion | 203-275 | `src/shots/s04_burst.py` | |
| Green strands, rainbow ribbon | 276-312 | `src/shots/s05_green.py` | |
| Magenta curves, blue bokeh | 313-342 | `src/shots/s06_magenta.py` | |
| Light world | 343-469 | `src/shots/s07_world.py`, `src/models.py`, `src/wingpose.py` | |
| Wave, garden, ignition | 470-571 | `src/shots/s08_garden.py`, `src/wave.py` | `garden` |
| Crystal flower | 572-634 | `src/shots/s09_crystal.py` | `crystal` |
| Shards on black | 635-679 | `src/shots/s10_shards.py`, `src/shard_geo.py` | `shards` |
| Prism storm | 680-727 | `src/shots/s11_storm.py` | `prism`, `leaf` |
| Leaf, drop, lens pull-back | 728-849 | `src/shots/s12_leaf.py`, `src/leaf_geo.py` | `leaf` |
| Sunrise, beams, title | 846-1055 | `src/shots/s15_earth.py` | `letters` |

`src/engine.py` is the HDR renderer, `src/film.py` holds the cuts, `src/captions.py` the titles and `src/score.py` the music, effects and mix.
