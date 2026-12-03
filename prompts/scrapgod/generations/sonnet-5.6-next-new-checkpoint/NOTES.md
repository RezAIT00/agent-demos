Tests and screenshots are finished; writing up the report now.

SCRAPGOD is built and runs from a double-click, with zero console errors in every scripted run: [scrapgod.html](scrapgod.html) (551 KB; it needs internet to load Three.js). No human has played it, so feel, difficulty and pacing are unproven.

![Title screen](stills/title.png)

**What works** (tested in headless Chrome on a GPU)
- **Movement:** 35 of 35 scripted tests pass, and a matrix of 12 movement states against 5 inputs left nothing stuck or inside geometry.
- **Clipping:** none in 900 random trials at 45–220 m/s, at 250 m/s into thin walls, or swinging into walls.
- **Other moves:** rail jump, slingshot, yank and pull, and shield surfing across molten metal all work.
- **Real input:** pointer lock, audio start, keys, mouse look, firing, weapon switch, pause and resume.
- **Parts and debris:** damage changes how machines behave, and severed parts stay in the world.
- **The boss uses your debris:** all 1,132 floor pieces matched by shape and position, plus 268 pulled from the molten metal to make up its size.
- **Full run:** tutorial, three waves, three boss phases and the stats screen all complete, driven by scripts with god mode and some forced kills.
- **Audio:** output levels confirm sound plays, music drops for Overclock and the pre-boss silence, and the boss theme starts.

**Performance** at 1920×1080, High, on an RTX 4070 Ti

| Scene | Median frame | 95th percentile |
|---|---|---|
| 1,500 settled pieces on screen | 2.7 ms | 3.2 ms |
| 1,500 falling pieces on screen | 4.7 ms | 5.5 ms |

Draw calls peaked at 137, and no shaders compile during play.

**The three weakest things I improved**
1. **Enemies were hard to see beyond about 40 m.** Live machines now get a magenta outline that strengthens with distance.
2. **Enemies froze.** Bulwarks treadmilled on conveyor belts, walkers locked up at river corners, a heavy stopped attacking after jetting out of lava, and Lancers camped for 28 s. In 216 soak runs, one Mender still paused for 10 s.
3. **The broken ring looked like a vertical tower.** It now arches across the sky around the black hole.

I also fixed speed lost on zip, fling and rail jump, surfing stopping dead at bridges, inputs swallowed during a mantle, the tutorial's kick step, and a mostly dark opening title shot.

**What doesn't work well**
- The colossus's legs pass through arena walls.
- Arena structures can partly hide the boss while it assembles.

**What I could not test**
- **How movement feels in human hands.** The numbers follow your starting values: 14 m/s sprint, 30 m/s dash, 120 Hz simulation, 120 ms input buffer, 100 ms coyote time, unsmoothed mouse. Whether it's a joy for ten minutes, I don't know. Press `` ` `` for the live tuning panel.
- **Difficulty:** whether a first-time player can beat it is unverified.
- **Length:** the 12–15 minute target is unmeasured, since scripted runs skip most of the fighting.
- **How it sounds:** I measured levels but never listened.
- **Mid-range GPUs:** the timings suggest headroom, but I only measured the 4070 Ti.
- **Other browsers:** only Chrome was tested.

**Where to look first when you play:** grapple release timing, how fast you take damage in wave 3, and whether the distance outline is too pink for your taste.

Screenshots are in [screenshots](stills), and the source is in [src](src), rebuilt with `python build.py`.
