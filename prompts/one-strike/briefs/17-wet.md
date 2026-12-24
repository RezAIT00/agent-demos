# WET: water on every surface

Model: Claude Opus 5.6, high. Sent 09:18 local time.

---

Project root: {{FOLDER}} . Read CONTRACT.md there first and follow it exactly. You are WET: you make everything look soaked. This is the single biggest realism trick in the film.

`core/wet.py`, first version in ~25 minutes, one-line use for shot owners: `wet.apply(objects, density=..., bead_mm=(0.6,3), film=..., rivulets=..., seed=..., camera=...)`:
1. Wet film shading: a node group that can be inserted into any Principled material automatically: darkens and saturates porous materials (cloth, leather, lacing, straw), adds a thin clear water coat with its own fine normal (streaky vertical flow, micro ripples), patchy so parts are beaded and parts are sheeted, more on up-facing surfaces and lower edges.
2. Beads: real droplet geometry scattered on the surface: contact-angle correct domes (hemispherical on lacquer ~70-90 degrees, flatter on steel), irregular outlines where drops have merged, size distribution with many tiny and few big ones, big ones pulled down by gravity into pears with receding tails, clustering, clean tracks where a drop has run; clear water material that refracts what is below and holds a tiny bright highlight and a dark edge. Only within view and range of the camera, sized to what is visible, instanced from ~20 prototypes, hidden or merged when tiny on screen.
3. Rivulets and hanging drops: water threads finding their way down grooves, wrinkles, blade and plate edges (trace paths down the surface gradient with BVH in numpy, build thin lens-shaped meshes with rounded advancing head, slight wandering), animated: the head creeps down and stops and runs on; drops swelling and hanging at the lowest edges, then letting go. Must follow the slow-motion factor and be keyframed/baked, not simulated live. Must work on posed characters that may move a little (parent or sample on the evaluated surface).
4. Special versions: steel blade (long streaks, beads crawling along the blade, needed for S04, S06, S07, S08), iron mask wrinkles (S02), gold tusk (S03).
Test on proxies first, then on every armour part as it is published. Compare with macro photos of rain on car paint, lacquer and steel. Keep it cheap: under 1.5 s and 1 GB per shot. Then go round all shots with their owners and make each one drip. First end-of-turn report at about 10:10.
