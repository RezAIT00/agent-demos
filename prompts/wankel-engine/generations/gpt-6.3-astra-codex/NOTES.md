# Single-rotor Wankel cutaway

Open **index.html** directly in Brave. Space pauses or resumes. While paused, Right or Up advances 1/60 second and Left or Down reverses it. Both directions wrap. **ignition.png** is a 2400 × 1500 capture from the same page at 5.967 seconds.

## Follow the charge

The two copper strips bracket one rotor face. It starts at the bottom and travels clockwise up the left side, across the plugs and down the right side. All three chambers run the same cycle, four seconds apart.

| Time in the loop | What happens at the marked face |
| --- | --- |
| 0.12 s | The left window starts to open. Blue mixture enters the widening pocket. |
| 3.64 s | The rotor covers the inlet. The shrinking pocket keeps swirling and brightens. |
| 5.85 s | The twin plugs fire just before minimum volume. Two flame fronts spread through the charge. |
| 6.00–8.36 s | The hot gas expands along the right wall. |
| 8.36 s | The first exposed sliver of the outlet releases a short bright jet. A broader, cooler stream follows. |
| 11.88 s | The outlet closes. A small residual volume rolls through the changeover. |

## How it works

- The rotor makes one revolution in 12 seconds. The shaft makes three in the same direction. The small end of the gold arm sits at the rotor center, 51 drawing units from the fixed shaft axis. The rotor has a 36-tooth internal gear around a fixed 24-tooth pinion.
- Each tip sits 300 units from the moving center. Adding the shaft orbit to the tip motion generates the two-lobed housing. The rotor flanks come from the inner envelope of the housing in rotor coordinates, with relief for clearance and combustion. The seal shoes turn with the local wall normal.
- Each side window is sampled against the moving flank at quarter-degree intervals. Its uncovered area and center drive the port flow. Gas and tracers use a strip between adjacent seals, distributed by approximate cross-sectional area. The flow continues between port closure and ignition.
- Canvas 2D draws the casting, rotor, gears, tracers and sparks. An inline WebGL 2 shader draws the gas from seeded noise. The same loop time determines every frame, including the particles. No external assets, libraries, fonts, network connections or server are required.

## Checks

- Ran locally in headless Brave with network access disabled. The only request was the local HTML file. Playback crossed the loop boundary once in 12.2 seconds with no page errors.
- Compared rendered pixels at 0 and 12 seconds. They matched exactly. Frame-to-frame changes immediately before, across and after the seam were comparable.
- Exercised Space and all four arrows. A forward step followed by a reverse step restored the paused screenshot exactly.
- Sampled 720 rotor positions. All three calculated apex locations matched the wall within 0.000000001 drawing unit. Sampled flank clearances stayed nonnegative. Checked pinion vertices against the internal gear over 240 mesh positions and found no penetration.
- Inspected frames around intake, port closure, ignition, expansion and the first exhaust pulse. The still comes directly from the browser.

## Known shortcuts

The geometry illustrates a generic side-ported engine. It has no production dimensions or calibrated timing. Several depths share one cutaway plane to expose the eccentric, gearing and rear ports. The gold arm shows the eccentric offset. Seal springs, bearings and fasteners are simplified. Gas color, flame speed, tracer paths and the exhaust pulse are visual approximations. No pressure, chemistry, leakage or heat-transfer solver runs. Without WebGL 2 the page uses simpler gradients and moving tracers.
