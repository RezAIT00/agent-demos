# Relay loop

The start condition is a ball ejected at 1.710 m/s from (−26, 617) at −0.204 rad relative to the uphill direction. The shot starts 0.142 seconds into that simulation. Two balls are held in reserve. No player nudge or manual launch is required for this play.

The first right button hold catches the return from the target lane, then releases it onto the bat. A second press at step 5,355 sends the ball up the ramp. The stadium switch releases the other two. Balls 0 and 1 drain at game times 4.7075 and 4.846. The final press begins on step 10,120 at game time 5.060. Ball 2 hits the right bat, deflects off the opposite sling and lands in the directional relay at 5.157 s. Its lateral miss from the socket axis is 0.4131 mm. The return seat damps its motion before the fixed impulse. The mechanism reinitializes spin and surface velocity to the same values as its first launch. These are idealized actuator rules.

The timing sweep in [search.json](search.json) found nine stadium entries among 94 tested second-press steps and 68 relay entries among 528 tested final steps. The chosen stadium shot has no wire impacts. Run the supplied search script for the candidate lists. It replays the selected table design and automatic launch parameters.

| Quantity | First contact | Return contact |
|---|---:|---:|
| Game sample | 284 | 10,679 |
| X (mm) | −72.888692949 | −72.888692949 |
| Z (mm) | 400.684953662 | 400.684953662 |
| X speed (mm/s) | 647.961961 | 647.961961 |
| Z speed (mm/s) | −533.378936 | −533.378936 |
| Fired bank switches | 0 | 0 |

Both snapshots are at the onset of the skirt dwell. No terminal correction to the simulated trajectory is applied. The renderer uses the start pose at the last sample for all cyclic details, including glints, lamp state, crowd, grain and shutter. Just before the splice the speaker pad resolves by a circular crossfade. Audio runs at 48,000 Hz with 1,920,000 samples per channel. Filter histories are pre-rolled through the end of the signal. First and last audio samples are adjacent instants, so a continuous waveform need not have equal values at both.


## Encoded endpoints

The [comparison](../stills/14-loop.png) places frame 2399 on the left and frame 0 on the right. After BT.709 expansion the mean absolute channel difference was 0.000000 on an 8-bit scale. The maximum difference was 0 over 1,458,000 RGB pixels. Both raw RGBA endpoints also hashed to 33c9a01a0b674741d6acf5aadcbf4011966a6d45169c3e6c46655142e7042b7e before scaling and encoding. See the [frame metrics](../work/metrics.json) and [repeat test](../work/determinism.json).

The game marks a ball inactive for scoring at the drain switch. It then advances the ball under gravity with its departing lateral velocity until it is below the visible surface. These exit states never interact with the survivor.

