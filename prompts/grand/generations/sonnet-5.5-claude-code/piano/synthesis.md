# Hammer, string, coupling

One physical model drives both the picture and the sound (src/physics). The audio area appends its own section below: radiation, hall, action noises.

## Hammer and felt (src/physics/hammer.js)

Felt force on compression delta (string pushed relative to the hammer crown):

    F = K ( delta^p + tauH d(delta^p)/dt ),  F >= 0

The power law is Hall's (1992); the added rate term is the dissipative form used by Chabassier, Chaigne and Joly (2013, eq. 13), standing in for the felt history that Stulov (1995) describes. tauH = 2e-5 s (chosen, not measured here). With the soft pedal the felt that meets the string is less packed: K x 0.55 (chosen).

K, p and hammer mass are Chabassier's Steinway D values at D#1, C2, F3, C#5 and G6, interpolated between (see scaling.md for the two ends). The felt spreads the force over 16 mm in the bass narrowing to 4 mm at the top. The hammer and the string modes are integrated together at 500 kHz until the head has fallen clear.

| note | head g | K (SI) | p | contact ms at 3 / 1 m/s | peak force N at 3 m/s |
|---|---|---|---|---|---|
| A0 | 12.3 | 3.2e8 | 2.40 | 2.42 / 3.32 | 51 |
| D#1 | 12.0 | 4.0e8 | 2.40 | 5.52 / 5.57 | 42 |
| C2 | 10.2 | 2.0e9 | 2.27 | 2.88 / 3.13 | 42 |
| F3 | 9.0 | 1.0e9 | 2.40 | 2.19 / 2.58 | 36 |
| C4 | 8.6 | 2.1e9 | 2.46 | 1.91 / 2.21 | 41 |
| E5 | 7.7 | 4.1e10 | 2.65 | 1.18 / 1.38 | 58 |
| C6 | 7.3 | 1.0e11 | 2.86 | 1.11 / 1.33 | 66 |
| G6 | 6.8 | 2.3e11 | 3.00 | 0.89 / 1.18 | 76 |
| C8 | 3.5 | 1.8e12 | 3.10 | 0.37 / 0.62 | 99 |

Contact falls from the bass to under 1 ms at the top and shortens with a harder blow, as Askenfelt and Jansson measured. In the treble it lasts longer than a period of the string, so the hammer takes most of its energy back: the string keeps 88% of the blow at D#1, 48% at C#5, 5% at G6. The top octave is therefore quiet at the bridge (about 12 dB under the middle).

## Strings (src/physics/strings.js)

Each string is a stiff string with pinned ends, partials f_n = n f0 sqrt(1 + B n^2) (Fletcher 1964), up to 11 kHz (4 to 128 modes). Displacement u(s,t) = sum q_n(t) sin(n pi s), s from agraffe or capo to bridge. After contact each mode is a damped sinusoid, so any instant is evaluated directly.

String loss (aftersound), amplitude per second: alpha = a0(note) + 0.06 f + 0.12 f^2 + 3.0 max(0, f - 1.5), f in kHz (the last term damps partials above 1.5 kHz so none rings on as a steady high tone). a0 runs 0.2 (A0), 0.1 (F1), 0.14 (C4), 0.4 (C6), 3.8 (C8). These are tuned so the middle register decays like Weinreich's measured grand E-flat 4 (about 8 dB/s prompt, 1.5 to 2.5 dB/s aftersound); the other registers are chosen for plausible concert-grand decay, not fitted to measurements.

## Unisons: coupled strings and the double decay

The strings of a unison share the bridge (Weinreich 1977). For partial n, the complex envelopes obey

    dz_j/dt = (i dw_j - alpha) z_j - gamma (1 + 0.25 i) sum_k z_k

dw_j is the mistuning (trichords -0.42, +0.04, +0.50 cents; bichords -0.34, +0.38; each +- 0.08 seeded). gamma = c(note)/(1 + f_n/6000), c from 0.08 (F1) through 0.15 (C4) to 2.0 (C8), chosen to match the same measurement. The system is solved by eigen-decomposition. The in-phase motion decays at about alpha + k gamma (prompt sound); what remains is out of phase, hardly moves the bridge, and lingers (aftersound), beating through the mistuning.

With the una corda the hammer misses one string of each unison. That string starts at rest and is driven through the same coupling, so it swells in sympathy.

## Dampers, sustain pedal, undamped top

A resting damper adds amplitude decay: rate(note) x (0.35 + 1.3 sin^2(n pi s_d)), rate 13 to 40 per second, s_d the damper's place on the string (modes with a node under the felt are damped less). The damper leaves 12 ms before the strike and returns 45 ms after the key is released. The sustain pedal lifts all 71. Notes 72 to 88 have none.

## Sympathetic resonance

A partial of any other note (up to its 16th) that lies within 0.22% (at least 1.4 Hz) of one of the first ten partials of a sounding note receives a drive proportional to that note's motion at the bridge, 0.045 per second / sqrt(n_source n_target) (chosen), integrated at 100 Hz in its own rotating frame. A resting damper lets in 4%. In the film 365 partials take part; the largest reaches 0.22 mm.

## Amplitudes: honest, about a millimetre

Nothing is scaled for the picture. Largest string motion in the film 3.45 mm (a bass string at fortissimo); the hero E5 rises 1.04 mm under a hammer that travels 1.37 mm (felt compression takes the rest). At 3 m/s, against the maxima in Chabassier Table IV (their amplitude/diameter x core diameter):

| note | here mm | published simulation mm |
|---|---|---|
| D#1 | 2.2 | 5.3 |
| C2 | 1.9 | 3.9 |
| F3 | 1.4 | 2.2 |
| C#5 | 0.9 | 1.6 |
| G6 | 0.5 | 0.8 |

This model sits at 40 to 65% of theirs. Its size is set by the hammer's momentum and energy (at D#1, 88% of the blow ends up in the string), with a linear string and no soundboard motion.

## Force at the bridge (what the sound is made from)

    F(t) = -(T / L) sum_n q_n(t) n pi (-1)^n     newtons

summed over all strings into 8 groups by bridge position, at 48 kHz in piano real time (`physics.bridgeSignal`). The film plays it through the time map: sample i of the soundtrack is read at tau(i / 48000). The bridge starts to move one wave transit after the hammer touches.

## Action (src/physics/kinematics.js)

Key from rest to the bed with dip proportional to progress^1.7; hammer accelerates as u^2.5 to let-off (1.8 mm below the string), flies free at the strike velocity, follows the simulated contact, falls at the exit velocity, is caught by the backcheck 14 mm down, and goes home when the key is released; a repeated note starts from where the head was.

## Sources

- D. E. Hall, "Piano string excitation VI", J. Acoust. Soc. Am. 92, 95 (1992).
- A. Stulov, "Hysteretic model of the grand piano hammer felt", J. Acoust. Soc. Am. 97, 2577 (1995).
- H. Fletcher, J. Acoust. Soc. Am. 36, 203 (1964).
- G. Weinreich, "Coupled piano strings", J. Acoust. Soc. Am. 62, 1474 (1977).
- J. Chabassier, A. Chaigne, P. Joly, J. Acoust. Soc. Am. 134, 648 (2013): https://perso.ensta.fr/~touze/PDF/Batwoman/chabassier-jasa.pdf
- A. Askenfelt, E. Jansson, contact duration: https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html

## Audio: radiation, room, action noises, mastering (src/audio, owner: audio)

`renderAudio(ctx)` returns 48 kHz stereo, 2,400,000 samples, deterministic. Everything that belongs to the world is made in piano real time (tau) and read at tau(t) with a 16-tap windowed-sinc interpolator, so slow motion lowers pitch exactly and nothing else changes pitch or timing. Camera perspective and the mastering fader are gains in film time.

### Soundboard

Each of the 8 bridge-force groups is convolved with its own stereo impulse response: damped modes about 18 Hz apart below 200 Hz, 22 Hz to 1.1 kHz, 40 Hz to 2.5 kHz and 90 Hz to 9.5 kHz (decay 24 + 0.048 f per second), plus a direct term. Radiation falls 12 dB per octave below 105 Hz and rolls off gently above 3.6 kHz. Modal spacing and loss follow Ege, Boutillon and Rebillat (2013); low-frequency radiation follows Giordano (1998) and Suzuki (1986). The IR shapes are designed to those figures, not fitted to a measured board. Bass sits slightly left and treble slightly right.

### Case and hall

Inside the case: seven early reflections (0.8 to 15 ms) and a short tail (RT about 0.5 s). Hall: seven early reflections (19 to 81 ms) and a tail in four bands (RT60 2.25, 2.0, 1.6, 1.0 s from low to high). The two ears share part of each tail, so the mix survives mono. The blend follows the camera's distance from the piano (`cameraAt`): dry, wide and bright inside; more hall, narrower and softer on top from the front rows. No propagation delay is added.

### Duplex shimmer and action noises

Treble strikes (note 53 up) add partials at 2, 3 and 4 times f1 between 1.5 and 7.6 kHz, a few cents off, gone in 0.4 s. From `kinematics.events`: a soundboard knock at each strike, keybed and key-return thumps, backcheck ticks, damper felts (one sound for the whole set on the pedal), pedal thunks, and the una corda slide (a 0.24 s wooden rumble below 400 Hz, then a soft stop).

### People

Citizens: 38 synthetic voices (short pitched syllables through two formants, no words) over filtered breath noise. Audience: low room air and sparse rustles. Applause: 170 listeners, each with a hand resonance, distance, rate and joining and leaving time (after Peltola et al. 2007), from about t = 41 to 46 s.

### Slow motion

1. The hall's air: noise with structure from 40 Hz to 160 kHz in tau. Only what lands between 36 and 520 Hz at the current rate is kept, so a warm rumble glides with time.
2. A tuned bed of "ultrasonic partials": sinusoids that land on E2, B2, E3 at 1000x (first strike and encore) and on C2, G2, C3, E3, G3, C4 at 300x (the held chord, breathing once with the C2 fundamental). They fade out above 450 Hz. These two layers are a sound-design choice added to the string model; a real recording slowed 1000x would be almost silent.

### Mastering

Loop-aware filters (40 Hz high-pass, small low cut, gentle top lift, 13 kHz low-pass), a slow fader ridden to a loudness script (`SCRIPT` in index.js), a short lift of the first note's body as it lands at pitch, gain to -14 LUFS and a 4x oversampled look-ahead limiter at -1.4 dBTP. The last 0.3 s past 50 s are folded onto the start, so the loop is continuous.
