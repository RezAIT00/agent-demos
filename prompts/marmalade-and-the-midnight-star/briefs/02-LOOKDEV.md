# 02 LOOKDEV: materials, sky and grade

You decide what everything is made of and how the finished image feels. If a frame looks like "a Blender render" and not like a
film, that is yours to fix. You own `lib/mat_lib.py`, `lib/sky.py` and `lib/grade.py`.

## The look

Tactile, handmade, generous. Surfaces you want to touch: chunky wool, sugar-crusted snow, waxy candy, soft fur, old
varnished wood, frosted glass. Shapes are cartoon, materials are believable. Warm light glows *through* things: ears, paper
lanterns, window curtains, snow edges, noses. Roughness always varies across a surface. No edge is razor sharp. Nothing is a plain
single-colour Principled BSDF.

## The engine changed to Cycles

`lib/mat_lib.py` and `lib/mat_nodes.py` were written for EEVEE. Go through them first: real refraction for glass, ice, eyes and the snowflake, real
subsurface for snow, ears and noses, Principled Hair for fur, no emission standing in for bounced light. Keep names and signatures, since others import them.
Judge noise too: a material that needs 500 samples to calm down is not finished.

## Phase A

1. **`mat_lib.py` first, within your first hour**, because six agents import it. `get(name, **params)` returns a shared, cached material. Publish the
   full list of names straight away with simple versions behind them, then upgrade them in place so nobody has to change code.
   Required: `snow_ground, snow_packed, snow_cap, ice_lake, ice_crystal, fur, skin_nose, eye_iris, eye_cornea, knit_wool,
   felt_cloth, plaid, wood_painted, wood_raw, timber_beam, plaster, brick, stone_cobble, roof_shingle, window_glow, glass_clear,
   glass_frosted, metal_brass, metal_painted, metal_iron, candy_stripe, gingerbread, icing, paper_gift, ribbon_satin, ornament_glass,
   bulb_emissive, pine_needle, bark, flame, star_core, stardust, cloud, smoke, moon`.
2. `sky.py`: gradient night sky, stars that twinkle, moon, and a first aurora, all driven by `CTRL_ENV_sky`.
3. A lookdev set (soft key, cool rim, warm bounce, neutral ground), used by 01's `still.py --asset`, so all assets are judged in the same light.

## Phase B

**Fur** is the hardest material in the film and the one people judge first. We render in **Cycles** with the Principled Hair BSDF, and our
benchmark (`review/bench/cmp_fur.jpg`, lower half) shows a promising raw start with a real backlit halo. Develop it on a test head with 03 before anybody grooms a real character. Aim for: thin strands tapered to
a point; darker saturated roots to lighter tips (Hair Info > Intercept); hue and value variation per strand; clumping and slight
curl; a skin beneath in the fur's own colour so no gap shows; soft shadowing into the coat; a silky highlight across it; and a
glowing halo of backlit strands at the silhouette, which is what sells it. Fuzz shading for the crowd must match it at a distance.

**Snow**: blue subsurface in shadow, warm where lamps hit, fine displacement, compacted paths, and sparse glints that appear and vanish as the
camera moves *without flickering*. Test glints on moving frames.

**Eyes** with 03: a clear bulging cornea over a recessed iris, painted radial fibres, a dark limbal ring, light gathering on the side
opposite the key, a crisp catchlight, a wet lower lid line. They must look alive in a grey-lit test.

**Knit wool**: real stitch geometry or displacement in close-ups, with a halo of fuzz. **Ice**: depth, trapped bubbles, skate scratches, a
readable reflection of the aurora. **Hero snowflake** with 07: refraction plus thin-film colour. Prove it as a still for SH010 frame 1.

**Aurora**: tall folded curtains with vertical rays, bright lower edge, slow drift, teal to violet with rose at the tops, casting visible colour
on the snow and ice. For SH100 (`aurora` from 0 to 2 at f1825) it bursts outward from the star and fills the sky.

**Grade** (`grade.py`, applied to every shot through the compositor): bloom through the Glare node, gentle, with a threshold that catches bulbs and
flames but never snow or fur; a slight vignette; minimal lens dispersion at the edges only; contrast and saturation per act from
the colour script, eased across cuts. Blacks stay rich navy, never crushed. Highlights roll off warm. The reference to protect: the
cream of Marmalade's muzzle must stay cream under all six lighting states.

## Phase C

Tour the shots with 08. For each, ask which surface looks cheapest, and fix it. Answer requests within the phase. Check that
each act matches its colour script by placing thumbnails of all sixteen shots side by side: the emotional arc must be visible
from colour alone. Keep shader cost in check, since every material is multiplied by 3360 frames.

## Done means

- A swatch sheet of every material in the list, each recognisable without its label.
- Fur, eyes, snow, ice, knit and ornament glass hold up in a full-frame close-up.
- A strip of all sixteen shots reads as one film by one art director.
- No flicker, fireflies or banding on any material over 48 moving frames.
