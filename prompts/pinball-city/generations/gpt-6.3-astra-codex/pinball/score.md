# Glass Harbour

An original collision score. Its opening figure is D4, A4, C4. The three toll gates answer in B minor. The inline bars make a D major sixth arpeggio. A sustained A chord carries the harbour catch. E major replaces D as the tonal centre when the saucer receives the ball. The final dominant leads into D at the splice.

The bars follow the game clock. The table and player inputs were iterated for the sequence of events and the clock was fitted to those results. This score transcribes and arranges a successful game. There was no independent frozen target score. Pad tones crossfade at bar boundaries and notes already ringing decay at their original pitch. The key light is mixed into each street insert.

| Film onset | Chord | Root, MIDI |
|--:|--|--:|
| 0.000 | D major | 50 |
| 3.761 | A minor | 45 |
| 6.397 | B minor | 47 |
| 9.026 | G major | 43 |
| 11.345 | D major | 50 |
| 16.525 | G major | 43 |
| 18.252 | A major | 45 |
| 21.900 | B minor | 47 |
| 25.556 | E major | 52 |
| 28.207 | B major | 47 |
| 29.863 | C# minor | 49 |
| 31.191 | A major | 45 |
| 32.600 | E major | 52 |
| 34.348 | B major | 47 |
| 36.104 | A major | 45 |
| 38.904 | A major | 45 |

Voicing uses the bar root R and third M (3 minor or 4 major). Tower modes are R + 12, 19, 12 + M. Toll gates use 12, 12 + M, 19. Spires use 12, 12 + M, 19, 21, 24. Bats use R plus a kick an octave below. Sides and sling use the fifth or third, with a filtered noise snare on the sling. The spinner starts at R + 19 with decelerating amplitude modulation. The wireform plays an octave sweep from R + 12. The saucer sounds R + 24. The hangar and rail releases stack 7 and 12 over the root.

The 49 scored contacts include five bumper strikes timed at release, the spinner, ball-to-ball impacts, landings and catches. The three arch switches, ramp entry and two drains add six cues. Four more cues come from releases. See [contact audit](contact-audit.json) for the independent replay, including all suppressed rail and bat solver steps. All 49 contact voices fall within one frame of their scoring trigger. Against the earlier skirt touch, 44 of 49 do. The largest difference is the intentional 0.400 s opening dwell.

Each row launches one synthesized voice. Multiple coincident switches share a sample. Times below refer to the source contact or switch. Sound onset is rounded to the nearest frame, 800 samples per frame. The 18 ms skirt dwell leads to a note at ring release. The hit list combines audible impacts, lane crossings and actuator events. Resting contacts, rebounds below the threshold and retriggers within 16 ms are suppressed.

| Frame | Seconds | Part | Pitch | Error, ms |
|--:|--:|--|--|--:|
| 24 | 0.3989 | crown0 | D4 | 1.137 |
| 118 | 1.9718 | crown1 | A4 | -5.163 |
| 226 | 3.7607 | crown2 | C4 | 5.928 |
| 300 | 5.0017 | catapult | C4 | -1.732 |
| 338 | 5.6295 | orbit | E3 | 3.876 |
| 386 | 6.4279 | orbit | F#3 | 5.448 |
| 388 | 6.4633 | arch0 | B3 | 3.380 |
| 425 | 7.0800 | arch1 | D4 | 3.333 |
| 435 | 7.2426 | gallery | D4 | 7.391 |
| 465 | 7.7462 | arch2 | F#4 | 3.839 |
| 493 | 8.2116 | orbit | F#3 | 5.106 |
| 516 | 8.5950 | orbit | F#3 | 4.971 |
| 529 | 8.8172 | orbit | F#3 | -0.559 |
| 540 | 8.9954 | orbit | F#3 | 4.634 |
| 547 | 9.1223 | orbit | D3 | -5.585 |
| 628 | 10.4584 | turbine | D4 | 8.238 |
| 681 | 11.3517 | spire0 | D4 | -1.708 |
| 735 | 12.2558 | spire1 | F#4 | -5.770 |
| 791 | 13.1783 | spire2 | A4 | 5.036 |
| 846 | 14.0988 | spire3 | B4 | 1.216 |
| 900 | 14.9971 | spire4 | D5 | 2.949 |
| 1033 | 17.2236 | feed | B3 | -6.911 |
| 1097 | 18.2821 | gate1 | A2 | 1.226 |
| 1138 | 18.9714 | gate1 | A2 | -4.691 |
| 1315 | 21.9084 | gate1 | B2 | 8.229 |
| 1322 | 22.0372 | gate1 | B2 | -3.849 |
| 1357 | 22.6215 | highway | B3 | -4.810 |
| 1535 | 25.5866 | stadium | E5 | -3.314 |
| 1620 | 26.9950 | eject | G#4 | 4.980 |
| 1620 | 26.9950 | hangar | B3 | 4.980 |
| 1620 | 26.9950 | launch | E4 | 4.980 |
| 1659 | 27.6532 | shooter | G#4 | -3.226 |
| 1669 | 27.8195 | landing | G#4 | -2.835 |
| 1701 | 28.3458 | crown1 | F#4 | 4.250 |
| 1738 | 28.9727 | west | D#4 | -6.040 |
| 1777 | 29.6229 | catapult | D#4 | -6.269 |
| 1791 | 29.8426 | feed | D#4 | 7.405 |
| 1812 | 30.1927 | jetty | E4 | 7.343 |
| 1863 | 31.0542 | gate0 | C#3 | -4.196 |
| 1875 | 31.2511 | crown2 | C#4 | -1.086 |
| 1903 | 31.7117 | gate1 | A2 | 4.948 |
| 1915 | 31.9180 | canal | C#4 | -1.302 |
| 1932 | 32.1945 | west | C#4 | 5.469 |
| 1990 | 33.1652 | feed | G#4 | 1.464 |
| 2001 | 33.3426 | gate1 | E3 | 7.432 |
| 2033 | 33.8865 | gate1 | E3 | -3.153 |
| 2046 | 34.0946 | feed | G#4 | 5.405 |
| 2061 | 34.3500 | duet | F#4 | 0.049 |
| 2061 | 34.3522 | feed | D#4 | -2.219 |
| 2099 | 34.9784 | duet | F#4 | 4.954 |
| 2105 | 35.0791 | duet | F#4 | 4.239 |
| 2105 | 35.0813 | gate1 | B2 | 2.049 |
| 2124 | 35.3956 | drain | D#4 | 4.387 |
| 2169 | 36.1550 | drain | C#4 | -5.005 |
| 2265 | 37.7537 | gate1 | A2 | -3.684 |
| 2312 | 38.5358 | gate1 | A2 | -2.466 |
| 2323 | 38.7158 | sling | E3 | 0.909 |
| 2336 | 38.9319 | socket | C#4 | 1.414 |
| 2346 | 39.0956 | relay | C#4 | 4.444 |