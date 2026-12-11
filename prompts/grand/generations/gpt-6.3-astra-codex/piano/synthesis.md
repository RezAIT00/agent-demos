# Grand · From key motion to pressure

The audio engine is in the HTML. It runs a seeded, offline physical model on two Float32 channels at 48 kHz. The one score selects the hammers and the strings. Each unison member has its own oscillator frequencies, including the slightly detuned outer strings.

## Contact and action

The fits in [Chabassier and Duruflé, Appendix A](https://www.researchgate.net/publication/265569903_Physical_parameters_for_piano_modeling) supply the core data and the hammer mass M, contact exponent p, stiffness K and strike distance H. The contact time envelope is an interpolation based on [Askenfelt and Jansson's measurements](https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html). For zero-based key i and normalized velocity v the model duration is (0.66+3.35(1−i/87)^1.55)(1.18−0.36v) ms. Harder blows shorten contact.

Felt compresses with force Kxᵖ. The impact speed proxy is 0.45+3.86v² m/s. Equating kinetic energy to compression work sets peak x. A half-sine compression excursion, 48 midpoint samples and a loading/unloading asymmetry of 1+0.26 cos(πu) give the pulse. Its normalized Fourier magnitude shapes the individual partials. Normalization removes absolute force scale. The velocity curve supplies the final strike strength. This is a reduced contact model. It prescribes compression over the measured duration instead of numerically integrating a coupled hammer and string at every sample.

The animated shank follows the score with a velocity-dependent throw, a jack that moves near let-off, a short contact interval, a checked rebound and a small repetition lift on return. Release and pedal position set damper lift. An una corda event moves the hammer line and keyboard 3.2 mm. Two members of a triple receive direct energy under shift. The third builds more slowly.

## Two representations of a stiff string

In the image, normalized distance u runs along each real span. Signed images of the excitation propagate with normalized speed 2 f1 and invert at the endpoints. An initial localized displacement makes the two travelling fronts legible. The solution blends to nine dispersed standing modes after the first returns. The graphics use a displacement scale proportional to velocity raised to 1.25 and pitch raised to −0.63, capped at 5.4 mm before the velocity multiplier. The visual sympathy term is a small pitch-specific vibration driven by total recent strike energy.

The sound uses up to 42 partials per wire and omits frequencies beyond 6350 Hz. A damped sinusoid is evaluated with the second-order recursive oscillator whose coefficients are 2r cos(2πf/fs) and −r². H/L determines the modal weights through sin(nπH/L). Pitch includes bending stiffness as described in [Fletcher, Normal Vibration Frequencies of a Stiff Piano String](https://howtotunepianos.com/wp-content/uploads/2019/07/Harvey_Fletcher_Inharmonicity_JASA_V36_N1_Jan_1964.pdf). See scaling.md for the exact fundamental convention.

Inspired by [Weinreich, Coupled piano strings (1977)](https://doi.org/10.1121/1.381677), a 71/29 mixture of short and long modes models a radiating attack and slowly radiating aftersound. Their base amplitude-loss rates are 1.61 and 0.49 times (0.49 + 0.00082f + 0.043n), with extra high-partial loss above 1900 Hz. Separate phases and 0.29-cent unison steps create beating. There is a quiet upper duplex mode close to 5 f1. A near-coincidence projection sends energy from the struck unison to each eligible open wire at the instant of strike. The projection uses the nearest ratio of harmonics and rolls off with squared frequency mismatch. Very weak responses receive shorter computation windows. Release damps the voice unless the pedal holds it.

The bridge and board use a smooth radiation envelope and a bank of finite-Q biquads at 67, 114, 192, 296, 433, 789, 1017, 1730 and 2970 Hz. Those frequencies are voicing choices. The model approximates bridge admittance, board modes and coupling. It does not solve a measured 243-by-243 mobility matrix or a finite-element spruce plate. Graphics and audio share the scale, dispersion, event schedule and clock, with different modal truncations and response functions.

## Perspective, transport and master

Eight damped combs and three all-pass stages per channel form the hall. The wet return grows as the camera clears the case. The source buffer includes seeded, filtered noise for the crowd, the action, damper release, pedal motion and 940 short claps. A short high-frequency air-noise contribution around the held chord is exposed by the very slow playback rate. It enters the mechanical-time buffer before resampling.

A 24-tap windowed-sinc interpolator with 1025 fractional phases reads mechanical time at τ(t). The room and mechanical sounds follow the same read head. High-pass filtering at 56 and 42 Hz, low-mid shaping, stereo-linked gain, smooth saturation and a final 13 Hz DC filter protect the mix. The first and last samples of the source master are zero. The AAC encoder's extra 256 samples are excluded by the final packet duration. The published sound report measures the decoded MP4.

The playable view uses the same contact and mode functions to construct a short voice per key and shift state, then Web Audio controls speed and note-off. Its immediate feedback path omits the complete offline hall, audience and all-to-all sympathetic bank. The visual mechanism still responds to key and pedal input.
