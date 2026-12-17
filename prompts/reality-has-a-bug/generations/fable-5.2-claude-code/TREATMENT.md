# REALITY HAS A BUG: treatment

68 s, one unbroken shot, 1920x1080, 60 fps, stereo sound. 120 BPM: one beat = 0.5 s = 30 frames.

## The idea
Every bug in this film is **one wrong key**, the kind everyone has hit: `b` -> `g`, `m` -> `f`, a stray `9`, a missing `0`.
G sits directly above B on a real keyboard, so `blue` -> `glue` and `boats` -> `goats` are the *same* slip. The whole
film is therefore about one key, B, and the climax is about physically getting that key back.

Grammar a stranger learns in the first four seconds: **word lands -> Enter -> the world obeys.**
Grey-and-white checkerboard = "nothing here yet". It is the very first frame, so when the sky is commented out at 29 s
nobody needs it explained.

## The program (real text, really executed)
```
camera.roll = 0
fps = 60
resolution = 1080
textures = on
colors = on
shadows = on
gravity = 9.8
solid = yes
sea = deep          <- typed
mountains = 9       <- typed
city = 400          <- typed
bridge = red        <- typed
boats = 12          <- typed
sky = glue          <- typed, wrong
```
Each newline-terminated line is executed as JavaScript on every edit (`with(env){ ... }`). A line still being typed has no
newline yet, so it has not run: Enter is what runs it. Values come out; the picture sees nothing else. `lue` is a word the
universe does not know, so it evaluates to an Unknown and the sky goes out.

## Beats
| film time | on screen | what the edit does | how |
|---|---|---|---|
| 0.0-0.5 | `sea = deep` slams down, letter by letter, on an endless checkerboard floor | | solid extruded letters with white faces and black rims, like the pointer itself |
| **0.5** | Enter | a wall of ocean bursts out of the word and goes over the camera | displaced water surface, flood front, spray |
| 1.3-2.5 | `mountains = 9` | Enter 2.5: nine peaks punch up out of the sea, shedding water | eroded heightfield, per-peak rise |
| 3.1-4.0 | `city = 400` | Enter 4.0: a wave of towers shoots up around the low-flying camera | instanced procedural city |
| 4.6-5.5 | `bridge = red` | Enter 5.5: the bridge builds itself across the bay as we pass under | instanced parts, birth order |
| 6.1-7.0 | `boats = 12` | Enter 7.0: twelve yachts drop in, splash, bob | |
| 7.5-8.7 | `sky = ` ... `g` `l` `u` `e` | typed slower. The wrong letter is the biggest thing in frame | |
| **9.0** | Enter | blue floods across the checkerboard. Perfection. Music resolves. Silence | |
| 10.5-13 | one slow, kilometre-long blue drip, *plop* | `sky` is glue | raymarched viscous SDF, light passes through it |
| 13-19 | the whole sky sags. Clouds go to taffy, gulls stick mid-flap, the sun droops like yolk, towers are hauled up by the roofs, boats dangle | glue age drives everything | |
| 18.9 | creak, stillness | nothing | |
| **19.5** | RIP | nothing new was typed: ten and a half seconds of glue is more than the sky can hold. Torn flaps still carry the *picture* of the sky that was printed there. Behind them: the code canyon | the world is drawn twice (bay, canyon) and joined through a torn hole with curled edges, threads and rip-shaped light |
| 20-22.5 | the cursor leaps out, sees the mess, double-takes | | sprung motion keys |
| 22.4-24.5 | the keyboard heaves up out of the bay | | 61 keys, correct QWERTY |
| **25.0** | Ctrl + Z | the program's history runs backwards to 9.62 s: glue slurps up, the rip zips shut, letters un-type. Jams at 27, judders, **28.0 snaps back worse** | the picture is a function of history time, so undo really rewinds it |
| **29.0** | `//sky = glue` | no sky: checkerboard. Boats, water and loose towers fall up into it | `sky` is undefined |
| **32.0** | `//` deleted | glue slams back with everything stuck in it | |
| **33.0** | `goats = 12` | a harbour full of goats looks surprised. Hold | `g` hit for `b` |
| **35.5** | `fountains = 9` | nine peaks drop away and kilometre-high fountains stand where they were, over a goat that does not mind | `f` hit for `m` |
| 36.5-38 | the camera follows the cursor up through the rip and into the canyon | | the walls are this film's own source |
| **38.0** | `camera.roll = 90` | the film you are watching tips on its side. At 39.1 the panic-fix deletes the wrong digit: `camera.roll = 9`, so it stays crooked until the end | the camera reads it |
| **39.5** | `fps = 6` | the film stutters, sound and all. Put back at 40.7 | output frames are held |
| **41.0** | `resolution = 108` | everything turns to blocks. Put back at 42.2 | the output is resampled |
| **42.5** | `bridge = red` shakes loose and falls out of the rip. It hits the bay at **43.7** | the bridge is gone | line deleted |
| 44-45.5 | calm. The cursor finds it: `sky = glue` | | |
| **45.5** | `g` deleted: `sky = lue` | an unknown word: the sky goes out like a lamp and only code is left up there | |
| **46.0** | the keyboard slams B, and the keycap snaps off | no letter appears | |
| 46-54 | THE DIVE: cap, then cursor, then us, straight down from a kilometre and a half up, through falling towers, loose code and hanging glue, while lines fall out of the program: `textures` 48.0, `colors` 49.0, `shadows` 49.75, `gravity` 50.5, `solid` 51.25, then city, mountains, sea and boats from 52.5 | full world, white clay, grey, shadowless, weightless, wire, points, void | every surface has a wire and a point form |
| **54.0** | one caret in a void. The cap is driven home | | |
| 54.17-55.5 | true digital silence | | every sample is zero |
| **55.5** | `sky = blue` | blue floods out of the word, and every line that was lost comes back in one breath | restoration front |
| 57.5-60.5 | threads pull the rip shut, the keyboard sinks | | |
| 60.5-65 | the perfect bay, and one goat standing on the water in a boat's place. The cursor looks at the goat, then at the code: `goats = 1`, `boats = 11` | the goat is there because the program says so | |
| **65-66** | `// ship it` | a comment. Nothing happens | |
| 68.0 | end | | |

## Camera
Stunt pilot with a destination: skims the checker floor, over the flood, low across the bay, between rising towers, under the
bridge, up to the postcard view; down among the strands and round to see the sun pulled out of shape; back for the rip; over
the keyboard; harbour level with the goats; up through the rip; inside the canyon, looking back at the bay through the wound;
out again following the bridge line down; up with the flung keycap and straight down for eight seconds; out of the word and
back to the same postcard.

## Light and colour
World: cobalt, turquoise, white, terracotta, one red bridge, low warm side sun. Code canyon: amber, coral and cream letters
in indigo haze. Each lights the other: amber falls on the city through a rip-shaped hole; daylight falls into the canyon.

## Music
D major, 120 BPM. Theme: four notes, A-D-F#-E, then its answer. Act 1: each Enter adds a section of the orchestra. Glue: the
whole mix is bent down in pitch and tempo. Rip: choir and low brass from the other side. Undo: the score literally reversed.
Comment-out: bass removed, everything floats. Goats: a half-second of nothing and one bleat. Fountains: harp. Roll: the stereo
field rotates. fps 6: chopped at 6 Hz. resolution 108: bit- and rate-crushed. Dive: each lost system removes its instruments.
One caret tick. Silence. Then the theme, whole.

## Why it beats the first film
- It has a story, a hero, a villain (one key) and a joke that pays off.
- The code is the biggest solid object in every shot and casts a shadow, rather than a subtitle.
- It stays bright: the only emptiness is about three seconds long (52.5-55.5) and is the point.
- The commands fail, and they fail *because the real program says so*.
