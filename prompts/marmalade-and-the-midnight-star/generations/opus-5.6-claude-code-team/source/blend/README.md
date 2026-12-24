# Marmalade and the Midnight Star: the Blender files

**Blender 5.2.1 LTS**, engine Cycles. No add-ons and no scripts are needed to open the files. Nothing is linked, all pictures are packed.
Keep the folder together: `textures/cloud.vdb` (the clouds of SH010) must stay beside the files, because Blender does not read a packed volume.

## Which file is what

| File | Film pictures | Shot |
|---|---|---|
| `WONDERLAND_master.blend` | 1-3360 | The whole world in one file, see below |
| `SH010.blend` | 1-480 | The Snowflake |
| `SH020.blend` | 481-624 | Meet Marmalade |
| `SH030.blend` | 625-816 | Lamplighter |
| `SH040.blend` | 817-1008 | The Frozen Lake |
| `SH050.blend` | 1009-1152 | The Great Tree |
| `SH060.blend` | 1153-1296 | The Star Goes Out |
| `SH070.blend` | 1297-1440 | The Last Flame |
| `SH080.blend` | 1441-1680 | The Climb |
| `SH090.blend` | 1681-1824 | The Top |
| `SH100.blend` | 1825-2016 | Ignition |
| `SH110.blend` | 2017-2208 | The Slide |
| `SH120.blend` | 2209-2496 | The Great Waltz |
| `SH130.blend` | 2497-2688 | The Sleigh |
| `SH140.blend` | 2689-2976 | The Rooftop |
| `SH150.blend` | 2977-3072 | The Globe, in the valley |
| `SH150B.blend` | 3073-3216 | The Globe, on the windowsill |
| `SH160.blend` | 3217-3360 | Merry Christmas |

The timeline of each file counts in pictures of the film. Each file opens on a picture from its shot, seen through the camera of the film.

## Render one picture

    blender -b SH050.blend -P render_one.py -- 1130        full size, to pictures/SH050_1130.png
    blender -b SH050.blend -P render_one.py -- 1130 25     the same at 25 percent size

The settings of the film are in the files: 1920 x 804, 192 samples, motion blur, denoiser, 16 bit PNG. `render_one.py` only chooses the graphics card, the picture and the size.
In the Blender window, F12 works too, once a graphics card is chosen under Preferences > System. In a few pictures (seen in SH140 and SH150) F12 differs very slightly from the film.
SH010 and the master need about 10 GB of memory. Small sizes show bright lights a little brighter than the film.

## The master file

The film's SH010 file, opened on picture 150, the reveal of the valley. Added are Pip, Bramble, Hoot, Juniper and the sleigh on their marks from SH050 and SH150, and the cameras of the other shots, each bound to a marker on its first picture.
Outside pictures 1-480 it is a world to look around in, not the film:
- The light stays that of the first act: no dark act, no ignition of the star.
- The cast holds its pose. The action, the effects and the lamps of the other shots are in the shot files.
- SH150B has a marker but no camera. It plays on a windowsill at natural size, which has no place in the village: see `SH150B.blend`.

## What differs from the film

| Film pictures | In the film | In the file |
|---|---|---|
| 2209-2453 (SH120) | made from an older version of the file | the newer version, in which only Marmalade's arms and paws at the end of the waltz were changed |
| 2497 and 2688 (SH130) | exposed only on their own side of the cut: motion blur position "Start on Frame" (2497) or "End on Frame" (2688), shutter 0.25 | exposed across the cut, so the sleigh looks partly transparent |
| 3085-3092 (SH150B) | village and miniature blended into each other from two special versions of the file | a direct change from 3088 to 3089 |

The film itself also has the sound and a very fine grain, added when it was encoded.
