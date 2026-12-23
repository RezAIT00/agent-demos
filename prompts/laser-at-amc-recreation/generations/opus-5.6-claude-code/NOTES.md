# How the film was made

## Shots

| Time | Shot | Made with |
|---|---|---|
| 2.3–5.8 s | Projector lens, LIGHT | Cycles projector and glass; light fan in the HDR renderer |
| 5.2–8.0 s | Xenon arc | HDR renderer |
| 8.5–11.5 s | Spark and explosion | HDR renderer: ink body, about 25,000 combed fibres and shed grains |
| 11.5–14.2 s | Green, rainbow and magenta strands | HDR renderer |
| 14.3–19.5 s | Light world | HDR renderer, with meshes for the castle, car, gondola, rider, dragon and graves, placed on measured tracks |
| 19.6–23.8 s | Wave, garden, ignition | Up to 1.4 million simulated grains; Cycles flower and stained-glass butterfly |
| 23.8–26.4 s | Crystal flower | Cycles petals; rays and dust in the HDR renderer |
| 26.4–28.3 s | Crystal shards | Cycles glass bars with refraction and dispersion; lasers, dust and bokeh added |
| 28.3–30.3 s | Prism storm | Cycles prisms, with the caption refracted through them |
| 30.3–35.4 s | Leaf, drop, lens pull-back | Cycles leaf, water drops and blossom bed |
| 35.2–44.0 s | Sunrise, beams, title | HDR renderer for Earth and beams; Cycles glass letters |

- **Light:** everything stays in linear HDR until one shared finishing chain: bloom, halation, colour fringing, vignette, grain and tone curve.
- **Motion:** sub-frame motion blur throughout.
- **Sound:** an original score in D with its tempo pinned to the cuts, synthesized effects, and Kokoro's stock `af_heart` voice as the narrator.

## What was measured from the recordings

No pixels or sound from the recordings are in the film. The agent measured shot timing, object positions, camera moves, brightness and colour. For the crystal shards it also measured one average colour per glass facet and used it as a target when tilting that facet.

## Checks on the final file

- 1068 frames, 24 fps, 2560×1072, 44.5 s, and it decodes without errors.
- −14.0 LUFS, true peak −1.3 dBTP.
- Checked as stills and consecutive frames at the transitions. It was not watched in real-time playback, and nobody has listened to the mix.
