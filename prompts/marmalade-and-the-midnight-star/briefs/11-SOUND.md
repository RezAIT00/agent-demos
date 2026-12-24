# 11 SOUND: score, effects and mix

There is no dialogue, so you are the film's voice. You write and produce an original orchestral score from sampled instruments, build every sound effect and mix a
finished stereo track. You own `audio/`.

## Sources

Use CC0 sound or good online sound banks. These are checked and reachable from this machine:

- **VSCO 2 Community Edition**, `github.com/sgossner/VSCO-2-CE`, **CC0**: strings, woodwinds, brass including tuba, harp, glockenspiel, percussion, bell tree.
- **VCSL**, `github.com/sgossner/VCSL`, **CC0**: glockenspiel, sleigh bells, hand chimes, tubular bells, bell tree, triangles, concert harp, timpani, vibraphone and
  a toy train whistle.
- `freesound.org` (filter for CC0; the high-quality previews need no login), `opengameart.org` (filter for CC0), `bigsoundbank.com` (read the licence on each
  sound's page).

The two libraries are 2.3 and 4 GB. **Do not clone them.** List the files through the GitHub API and download just the samples you need from
`raw.githubusercontent.com`. Record every file in `audio/LICENSES.csv` as you download it. Anything without a clear licence stays out. Do not use an existing recording
of a carol, however old the tune.

Run your scripts with the Python named in contract section 9; it has numba and librosa. Install nothing. Disk is tight: keep downloads under 1.5 GB.

There is no FluidSynth here. Write a sampler in Python (numpy, scipy, soundfile): multi-samples mapped across the keyboard with small pitch shifts (never more than 3
semitones), velocity layers, round-robins, attack and release envelopes, legato overlaps, and stereo placement like a real orchestra seating plan. Then a convolution
reverb with a hall impulse response that you generate or that is CC0.

## Making samples sound like players

This is where such scores usually fail. Vary timing by 5-20 ms and dynamics on every note. Shape each phrase with a swell and a release. Section players are layered
with slight detune and offset. The waltz lilts: beat 2 arrives a shade early. Tails ring out over the cuts. Strings breathe between phrases. Listen for clicks, loops,
machine-gun repeats and wrong notes by checking spectrograms, onset plots and level curves, because you cannot rely on your ears alone.

## The score

90 BPM, 3/4, one bar = 2 s = 48 frames, 70 bars. D major. **Marmalade's Waltz**, eight bars, is the tune the whole film is built from:

| Bar | Melody (beats) | Chord |
|---|---|---|
| 1 | A4 (1) D5 (1) F#5 (1) | D |
| 2 | A5 (2) G5 (1) | D |
| 3 | F#5 (1) E5 (1) D5 (1) | Bm |
| 4 | E5 (3) | A7 |
| 5 | B4 (1) E5 (1) G5 (1) | Em |
| 6 | B5 (2) A5 (1) | G |
| 7 | F#5 (1) G5 (1) E5 (1) | A7 |
| 8 | D5 (3) | D |

| Bars | Shot | Music |
|---|---|---|
| 1-2 | 010 | Sound from the very first frame: a glass-like celesta figure (build it from glockenspiel and vibraphone), harp harmonics, high strings trembling, air. Magic, not silence |
| 3-4 | 010 | **f97**: full orchestra opens. Timpani, brass, soaring strings with the theme, cymbal bloom, sleigh bells. The biggest "ahh" you can make |
| 5-8 | 010 | Theme races on with the flight, woodwind runs, train rhythm in low strings |
| 9-10 | 010 | Thins to celesta. One single clear "ting" on **f449** |
| 11-13 | 020 | Pizzicato and bassoon comedy, rising with the tickle; total stop just before the sneeze on f561 |
| 14-17 | 030 | Theme as a jaunty skip. Each lamp adds a bell note of a rising chord: f641 D, f689 F#, f737 A, f785 D |
| 18-21 | 040 | A gliding skaters' waltz, harp and clarinet |
| 22-24 | 050 | Broad choir-like strings. One note goes sour at f1137 |
| 25-27 | 060 | Tremor, falling line, **everything cuts on f1201**. Wind only |
| 28-30 | 070 | Theme in D minor on a lonely music-box celesta, one note at a time. A warm cello enters at the idea, f1409 |
| 31-35 | 080 | Climbing strings that step up in key with him. Stab at f1585, gasp, one harp glissando at f1601 |
| 36-38 | 090 | A thin high violin. On f1777 the flame goes in and there is almost nothing: a heartbeat pulse at f1801, stronger at f1817 |
| 39-42 | 100 | **f1825**: the theme at full power in E major. Tubular bells, brass, full strings. The emotional peak. It must be louder and wider than f97, so leave room for it |
| 43-46 | 110 | Breakneck woodwinds and xylophone. Slide-whistle humour allowed. Stop at f2161, one beat of silence, triangle |
| 47-52 | 120 | The great waltz: full theme with tuba on beat 1, solo violin on top, a phrase of "We Wish You a Merry Christmas" (traditional) woven in |
| 53-56 | 130 | Theme galloping, horns, sleigh bells, fireworks |
| 57-62 | 140 | "Silent Night" (Gruber, 1818) as a lullaby for harp and solo cello, meeting Marmalade's theme |
| 63-67 | 150 | The celesta figure from bar 1 returns, slower. A cheeky "ting" with the wink on f3169 |
| 68-70 | 160 | A last warm chord with bells. Fades completely by f3360 |

Both quoted tunes are in the public domain. Make your own arrangement and recording.

## Effects

Build from `build/cues.json`, so that when timing changes one command rebuilds the track. Layer each important sound from several sources: a lamp is a match, a
whoosh, a glass ring and a hum. You need: winds at several heights, cloud rush, train (chuff tied to wheel speed, whistle, rails), skates and ice creaks, footsteps in snow by size of
character, crowd murmur, gasps and cheers without words, cloth and scarf, pole taps, sneeze, landings, sparkles, the star's hum, crackle, death and ignition, fireworks with a delay for
distance, fire, purring, a room tone with a ticking clock for SH150.

**Voices** are wordless: small cat chirps, trills, sighs and that sneeze, from CC0 cat recordings mixed with synthesis. Sparse, characterful, never irritating.

Pan and fade by position relative to the camera, which you read from the assembled shot. Backgrounds run across cuts so that edits feel seamless.

## Mix

Music leads, effects tell the truth, silence is an instrument. Duck the music gently for key sounds. The dark act is genuinely quiet, so that f1825 hits. Deliver -14 LUFS integrated, true peak at or
below -1 dBTP, no clipping, sensible in mono and on phone speakers. Exactly 140.000 s at 48 kHz, 24-bit.

## Phases

- **A**: tempo map and a full-length scratch score with the real tune and structure, so that the animatic can be judged with music. Collect and license your sources.
- **B**: sampler and final music for bars 1-13, then the complete score. Final sound for SH010 and SH020.
- **C**: all effects, voices and ambience, then the full mix. Measure sync at f97, f449, f561, f1201, f1777, f1825, f2161 and f3169 by detecting onsets: within one frame.
- **D and E**: final mix `audio/final/mix.wav`, stems for music, effects and ambience, and `deliver/CREDITS.md`.

## Done means

- The score alone, with no picture, tells the story, and the tune is stuck in your head.
- It sounds like an orchestra in a hall and not like a keyboard.
- Every visible action that should make a sound does, in sync. Loudness, peaks and length are measured and correct.
- Every single file used has a line in the licence list.
