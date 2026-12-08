# Rolling-sphere attachment check

- Peak current of the first return stroke: **I = 30 kA**
- Striking distance: **r = 10 · I^0.65 = 91.2 m** (the IEEE / IEC electro-geometric relation)
- Rule: the first grounded point (or the ground itself) that a leader tip comes within r of wins.
- Decision time: 12415.7 µs after the first step (film 28.0 s). Attachment at 12715.6 µs (film 36.5 s).
- Deciding tip: (-10.3, 118.0, -70.2) m

| Candidate | Tip height | Distance from the deciding tip | Closest any leader tip had come | Within r? |
|---|---|---|---|---|
| clock tower lightning rod | 46.4 m | 87.2 m | 87.2 m | **yes** |
| copper rooster weathervane (turret) | 35.0 m | 99.9 m | 99.9 m | no |
| TV antenna | 17.9 m | 122.6 m | 122.6 m | no |
| oak, highest twig | 17.6 m | 127.3 m | 127.3 m | no |
| chimney cap | 16.3 m | 113.2 m | 113.2 m | no |
| ground below the deciding tip | 0 m | 118.0 m | 118.0 m | no |

**Winner: clock tower lightning rod.** It is the highest grounded point in the town and was the only one the
leader's 91.2 m sphere touched at the decisive step. The junction forms at
(-4.1, 71.8, -39.3) m, 31.4 m from the rod tip, after the winning upward leader has climbed 32.5 m.

## The streamers that lost

| From | Started (before attachment) | Reached |
|---|---|---|
| copper rooster weathervane (turret) | 1672 µs | 35.2 m |
| TV antenna | 1586 µs | 35.7 m |
| chimney cap | 1586 µs | 26.6 m |
| oak, highest twig | 1015 µs | 23.9 m |

Streamer inception is allowed earlier than the striking distance (sharper points start
sooner, a factor of 2.05 to 2.30 on r). That factor only decides when a streamer becomes visible;
it has no say in which point is struck.
