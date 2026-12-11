# src/instrument: the piano

`create(ctx)` builds every visible part of the grand and publishes `ctx.instrument`.
Create this area before `city` and `reveal`. All coordinates are piano units (1 unit = 1 mm),
before the harness's floating origin.

## ctx.instrument

Heights return `null` where there is nothing of that kind at (x, z).

| name | what it gives |
| --- | --- |
| `soundboardY(x, z)` | top of the spruce, crown included |
| `plateTopY(x, z)` | top of the cast plate (pin field, struts, hitch rails, side flange, web); `null` in openings |
| `bridgeTopY(x, z)` | top of the graphite cap on either bridge |
| `groundY(x, z)` | the highest of the three |
| `insideCase(x, z)` | true inside the rim |
| `bridges` | `[{name: 'long' \| 'bass', path: [[x,y,z]], width}]` |
| `plate` | `{openings, webPolygon, webHoles, hitchRails, struts, rim, bolts}`; `rim` is a walkable line `[[x,y,z]]` on the flange |
| `capo` | `{path, crestY(i)}` |
| `agraffes` | `[{note, x, z, topY, width, depth, yaw}]` |
| `tuningPins` | `[{stringId, x, z, topY, coilY, radius}]` |
| `gatehouses` | one per damper: `{note, x, z, yaw, width, length, feltBottomY, terraceY, doorY}`, **at rest** |
| `damperLift(note)` | how far that gatehouse has risen this frame; add it to the heights above (note 1..88) |
| `shiftX()` | una corda shift of keys, action and hammers this frame |

A gatehouse is the felt block itself (12 high) with a small black head (6 high) on it. The head's
top carries a 1.1 unit railing; the one gate, on a railed step, faces the keyboard (+Z).

## Strings

A string moves between its agraffe (`s = 0`) and bridge (`s = 1`) as
`u(s) = sum q_n sin(n pi s)` from `ctx.stringState` (the shader samples the same data).
Radius is `layout.strings[i].radius`. Anything standing on a string must use these, so that
nothing floats or sinks. Nothing of this area's dressing touches a speaking length.

## Files

`strings` (speaking lengths, wound helix, duplex, mutes, hitch pins), `hammers`, `action`,
`keyboard`, `dampers` (and gatehouses), `plate`, `pins` (tuning pins, agraffes, capo, bridge pins),
`wood` (soundboard, ribs, bridges, pinblock), `case` (rim, lid and mirror, keybed, legs, lyre,
pedals). `pose` packs the kinematics into one small texture; `posed` turns it into vertex motion.

## Detail levels

Chosen from the camera position only, so frames stay repeatable. Hammers use their finest mesh
within 120 units, a middle one within 430. Sounding strings use the finest tube within 130 units;
the four nearest wound strings within 190 get a geometric winding helix. Small damper dressing,
pin coils and the action's moving parts drop out at long range.
