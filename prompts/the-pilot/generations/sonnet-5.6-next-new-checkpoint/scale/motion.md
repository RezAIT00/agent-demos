# Motion: Froude scaling and the ripple up the chain

## The law

Motion under gravity is dynamically similar between geometrically similar bodies when
their **Froude number** is equal:

```
Fr = v² / (g·L)          (v speed, g gravity, L a length such as leg length)
```

Holding `Fr` fixed gives `v ∝ √L`, and because a time is a length over a speed,

```
T ∝ L / v ∝ √L
```

So a gesture that takes the 10 m mech `T₀` seconds takes a mech `n` times bigger
`T₀·√n` seconds. Each tier is **20×** bigger than the one below it, so each tier is
`√20 = 4.472` times slower:

```
T_k = T₀ · (√20)^k            k = 0 … 4
```

| tier | height | slow-down vs the pilot | a gesture that takes the pilot 1 s takes |
|---|---|---|---|
| 0 | 10 m | 1 | 1 s |
| 1 | 200 m | 4.47 | 4.5 s |
| 2 | 4 km | 20 | 20 s |
| 3 | 80 km | 89.4 | 90 s |
| 4 | 1 600 km | 400 | 400 s |

(Froude similarity is the standard way to compare walking and running across animal sizes;
the hip-height Froude number `u²/gh` is size-independent for geometrically similar
walkers. It ignores viscosity, which is irrelevant at these sizes.)

## Each mech copies its pilot

Every mech moves as its pilot moves its controls: the same gesture, scaled up in size and
stretched in time by `(√20)^k`, **and it starts later**, because the signal has to travel
up the chain: each pilot's command has to be sensed, then the bigger machine's
hydraulics follow. In the film the lag from one tier to the next is
`0.15 · T_k` (15 % of the bigger machine's own gesture time):

```
D₀ = 0
D_k = D_{k-1} + 0.15 · (√20)^k            →  D = [0, 0.67, 3.67, 17.1, 77.1] s
```

Mech *k*'s gesture at film time `t`:

```
g_k(t) = gesture( (t − t₀ − D_k) / (√20)^k ),      t₀ = 5.35 s
gesture(τ) = smoother(0,1,τ) · (1 − smoother(2.55, 3.55, τ))
```

`smoother` is Perlin's `6x⁵ − 15x⁴ + 10x³`, so there are no jerks in velocity or
acceleration. The gesture is a raise (τ 0 → 1), a hold (τ 1 → 2.55) and a lowering
(τ 2.55 → 3.55): 3.55 pilot-seconds in total.

| tier | starts at film time | raise takes | hold | lower | whole gesture |
|---|---|---|---|---|---|
| 0 (10 m) | 5.35 s | 1.0 s | 1.55 s | 1.0 s | 3.6 s |
| 1 (200 m) | 6.0 s | 4.5 s | 6.9 s | 4.5 s | 15.9 s |
| 2 (4 km) | 9.0 s | 20 s | 31 s | 20 s | 71 s |
| 3 (80 km) | 22.4 s | 89 s | 139 s | 89 s | 317 s |
| 4 (1 600 km) | 82 s | 400 s | 620 s | 400 s | 1 420 s |

So in the 40 s film: the pilot's hand is up by 6.35 s; the 200 m mech's hand rises
through 6–10 s and is up by 10.5 s (this is the "raises a hand, and the 200 m mech raises
its hand too, 4.5× more slowly" beat); the 4 km mech's arm has only just started to
move by 11–17 s, as slowly as a cathedral crane; the 80 km mech begins to stir at 22 s.
The film shows the 1 600 km giant already part-way through a raise (it began long before
we arrive, taking 400 s to do what the pilot does in one), held at about 80 % of its
reach with its hand out over the planet. Only falling debris and turning clouds show it is
moving at all.

In the live page, `G` starts the gesture on the 10 m mech and the same formulas ripple it
up the chain; you can watch the 200 m mech follow 4.5× more slowly, and the others
barely at all.

## Falling things

Falling objects obey `s = ½ g t²` in real time, so the same drop takes `√n` times longer
at `n` times the height. Two sets of debris follow it:

* **Capsule 3 (the 80 km mech's cockpit; 400 m/unit):** fragments shed by the 4 km mech's
  raised hand fall with `g = 9.81 m/s²` over a scale of 400 m per unit,
  `y(τ) = y₀ − ½ (9.81 / 400) τ²` with τ cycling through 22 s, so a fragment takes
  about 20 s to reach the floor of the hall ("over 20 s to reach its feet").
* **The giant:** burning fragments below its raised hand, `drop = ½ · 7.3 · τ² / 160 000`
  in giant units with τ in real seconds. From the hand's height (~1 000 km) a
  fragment would take `√(2·10⁶ / 7.3)` ≈ 520 s to land. Its descent is visible only as
  a slow drift, and the fragments glow as they meet the upper atmosphere (they are
  coloured by altitude, glowing below about 100 km).

## Huge things cross the frame slowly

Camera speed is also tied to size: the log-distance spline spends longer per decade of
distance where the machine is bigger on screen, and wind, steam and sparks keep their own
(small) time scales: sparks and eye glints are quick because they are small; the
clouds in the 8 km and 160 km cockpits turn on their own (very slow) clocks; the
giant's debris crosses the frame over minutes.

## Sources

* Froude similarity and dynamic similarity: [University of Exeter, "Similarity"](https://projects.exeter.ac.uk/fluidflow/Courses/FluidDynamics3211-2/DimensionalAnalysis/dimensionalLecturese5.html); [Purdue, Dimensional analysis, modeling and similarity](https://engineering.purdue.edu/~wassgren/teaching/ME30900/NotesAndReading/DimensionalAnalysis_ModelingAndSimilarity_Reading.pdf); [Froude number](https://en.wikipedia.org/wiki/Froude_number).
* Froude scaling of walking in animals: [Nature Communications, s41467-024-46269-w](https://www.nature.com/articles/s41467-024-46269-w); [PMC4933880](https://pmc.ncbi.nlm.nih.gov/articles/PMC4933880).
* The step `T ∝ √L` follows from `Fr = const` and `T = L/v`.
