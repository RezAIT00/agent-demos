# Simulated leader against published figures

Seed 431. Every number below is computed by `node tools/record.mjs` from the same
`strike/lightning.js` that the film and the live page run.

| Quantity | Simulated | Published / target | Verdict |
|---|---|---|---|
| Step length | mean 46.3 m, median 43.2 m, 10th to 90th percentile 22.9 to 75.6 m, max 124.4 m | 3 to 200 m, typically about 50 m [1]; "tens of metres" [2] | matches |
| Interval between step events (whole leader) | mean 35.8 µs, 20.1 to 49.9 µs | 20 to 50 µs [2]; 5 to 100 µs [1] | matches |
| Interval along one channel path | mean 199 µs, median 125 µs | same sources | **longer than published**, see below |
| Downward (vertical) speed, whole descent | 1.44 × 10⁵ m/s | 1 to 2.5 × 10⁵ m/s (brief); about 2 × 10⁵ m/s typical [1] | matches |
| Vertical speed below cloud base | 1.25 × 10⁵ m/s | same | matches |
| Speed measured along the 3-D path | 2.46 × 10⁵ m/s | same | upper end |
| Duration, first step to attachment | 12.7 ms | 10 to 20 ms (brief); tens of ms [1] | matches |
| Mean direction change between steps | 16.0° (median 15.1°) | about 16° (Hill 1968) [3] | matches |
| Tortuosity, path length over straight line, at step scale | 1.08 | roughly 1.1 to 1.3 depending on the measuring scale [3] | at the low end |
| Tortuosity including sub-step zig-zags (what is drawn and heard) | 1.24 | same | matches |
| Branches | 64 in all, 45 longer than 150 m | many; downward negative leaders are heavily branched [1] | plausible, no single published count |
| Total channel length, all branches | 19.3 km (main channel 3.13 km) | several km [1] | plausible |
| Upward connecting leader (winner) | 32.5 m at 1.08 × 10⁵ m/s | about 10⁵ m/s [1] | matches |
| Return stroke front near the ground | 1.15 × 10⁸ m/s (c/3 = 1.00 × 10⁸), slowing with height | one third to one half of c [4] | matches |

## The one figure that cannot be matched all at once

A single tip that took 50 m every 20 to 50 µs would descend at 1 to 2.5 × 10⁶ m/s, ten
times the measured average speed. Published step length, step interval and average speed
can only all hold if the observed step events are shared between the many competing tips
of a branched leader, so that is what the simulation does: the leader as a whole emits one
step every 20 to 50 µs, and each step advances one tip, chosen by how far it leads and how
vigorous it is. The film's rhythm (one flicker and one chime per step) therefore has the
published cadence, the descent has the published speed, and the price is that any one path
waits 199 µs on average between its own steps.

The smallest step (6.8 m) is the final half-gap where the two leaders meet.

## Sources
1. V. A. Rakov and M. A. Uman, *Lightning: Physics and Effects*, Cambridge University Press, 2003, chapters 1 and 4. The 2 × 10⁵ m/s average speed is quoted from memory of the book's table and was not re-checked online.
2. Textbook excerpt, Cambridge University Press: https://assets.cambridge.org/97811070/72237/excerpt/9781107072237_excerpt.pdf
3. Tortuosity after R. D. Hill (1968), as discussed in https://www.glassner.com/wp-content/uploads/2014/04/CG-CGA-PDF-00-03-The-Digital-Ceraunoscope-1-Mar00.pdf and https://arxiv.org/pdf/1004.3203
4. National Research Council, *The Earth's Electrical Environment*: https://books.nap.edu/read/898/chapter/21
