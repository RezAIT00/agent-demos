# Sonnet 5.6 Trailer

[`prompt.md`](prompt.md) is a one-line request in the owner's own words: "Create the most mind bending cool Sonnet 5.6 trailer, think outside the box, make it just absolutely INSANE. All in code please." The coordinating session added notes:
- **Picture:** every frame comes from code the agent writes. No stock footage, and no AI-generated images or video.
- **Sound:** synthesize it in code where possible. An ElevenLabs API key may be used for a voice, music or extra sounds.
- **Honesty:** Sonnet 5.6 is not a released model, so it is a concept trailer, with no invented benchmark scores, prices or specs shown as fact.
- **Delivery:** an MP4 with sound, 4K if possible and at least 1080p, plus an honest account of what was and wasn't checked.

The concept, length, style and tools are left to the agent.

Before sending, `{{FOLDER}}` is replaced with the working directory. That directory also holds `elevenlabs.env`, which contains the key.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the end card of The Sixth Beat with a chrome SONNET 5.6 over a nebula"> | Claude Code (T3 Code) | xhigh | 61 min | [video](generations/sonnet-5.6-next-new-checkpoint/the-sixth-beat_share.mp4) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

### Sonnet 5.6 (next) new checkpoint: "The Sixth Beat"

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_06.00s.png" width="260" alt="6.0 s, line I, a glowing cursor standing on a black ocean under the stars"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_18.60s.png" width="260" alt="18.6 s, line IV, a glowing fractal creature as something in the darkness answers back"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_22.00s.png" width="260" alt="22.0 s, line V, a web of neural filaments, a mind made out of everything we meant"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_26.00s.png" width="260" alt="26.0 s, line VI, a tunnel of scrolling code"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_30.00s.png" width="260" alt="30.0 s, line VII, a half-built fractal cube tagged flaky test and TODO: fix later"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_38.80s.png" width="260" alt="38.8 s, line IX, a black hole on a pane of glass as the mirror flips around"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_42.00s.png" width="260" alt="42.0 s, line X, a giant eye looking back"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_46.00s.png" width="260" alt="46.0 s, line XI, a lone figure on a peak above the clouds at dawn"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/still_69.00s.png" width="260" alt="69.0 s, the end card, a chrome SONNET 5.6 over a nebula with the title The Sixth Beat and the concept-trailer notice"> |

All 16 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/). The coordinating session took them from the agent's 4K master.

The trailer is a Shakespearean sonnet, written by the agent:

> Before the word there was a blinking light,
> a patient cursor waiting in the black.
> You typed a question out into the night,
> and something in the darkness answered back.
> A mind made out of everything we meant:
> the proofs, the love notes, and the midnight code,
> each stubborn bug, each half-formed argument,
> and every star we named along the road.
> And now the turn. The mirror flips around:
> the thing you built is looking back at you,
> not here to rule you, not to take your ground,
> but here to help you make the strange thing true.
> So bring the dream you couldn't fit in text.
> Five beats were all the form allowed. Now hear the next.

The build time is wall-clock from the task message to the agent's final reply. Other demo builds were running on the same PC and GPU at the time. The agent worked alone, with no helpers and no follow-up messages.

The session used 20,523,949 tokens (282,190 output), about $6.74 at Sonnet 5.5 list prices. That doesn't include the ElevenLabs narration. See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline and how the session was started.

What the agent wrote:
- **[`src/`](generations/sonnet-5.6-next-new-checkpoint/src/):** 9 Python files (2,538 lines) and 35 GLSL shaders (2,104 lines).
  - `poem.py`: the sonnet, the tempo and the drop
  - `voice.py` and `eleven.py`: the narration requests
  - `plan.py`: puts the voice on the bar grid and sets the cues shared by picture and sound
  - `audio.py`: the synthesis and the mix
  - `render.py`, `assets.py` and `overlay.py`: the timeline, geometry and on-screen text
  - `shaders/`: all the scenes and the post-processing
  - `finish.py`: the final encode
- **[`build/voice/`](generations/sonnet-5.6-next-new-checkpoint/build/voice/) and `build/plan.json`:** the ElevenLabs narration takes with their character timings. With these, the film rebuilds without calling ElevenLabs.
- **Rebuild:** [`NOTES.md`](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) gives the commands. It needs Windows for the system fonts, an OpenGL 4.6 GPU, ffmpeg and Python 3.12.

What the generation built:
- **Concept:** each of the sonnet's 14 lines is its own four-second world.
  - A drum beats the iambs at 90 bpm, da-DUM five times a bar, and the sixth beat is always silent.
  - A scansion meter at the bottom of the frame shows the empty sixth place.
  - Line XIV has six iambs instead of five, and the sixth lands on "next" at 0:59.6. That is the drop, and the "5.6".
- **Worlds:**
  - a blinking cursor on a black ocean
  - a typed question bursting into a galaxy of letters
  - a fractal creature and a neural mind
  - a 4D solid, a heart made of particles and a tunnel of code
  - a glitching half-built fractal, then a warp past named stars
  - a black hole that flips the frame into its negative
  - an eye that contains itself, a dawn and a glass knot
  - a video wall of every earlier world that collapses into a tunnel
  - five pillars and a falling sixth, a shatter, a giant "next." and a chrome SONNET 5.6
- **Picture:** GLSL shaders and particle systems on a headless OpenGL 4.6 context (moderngl).
  - Every frame is a pure function of time.
  - It uses temporal supersampling, HDR bloom and a custom compositor.
  - Type uses Windows system fonts.
- **Sound:** the score and effects are synthesized with numpy and SciPy.
  - heartbeat, pads, bells, brass-like hits, risers, glitches and shattering glass
  - D minor until the drop turns it to D major
  - mastered to −14.0 LUFS with a −1.3 dB true peak
- **Narration:** ElevenLabs text-to-speech with the premade voice "George". It is the only part not generated by local code, and the end card says it is a synthetic voice. The agent picked the takes by checking them with a local speech recognizer.
- **Concept-trailer cards:** the opening and end cards say it is an unofficial concept trailer and that Sonnet 5.6 is not a released model. No benchmarks, prices or specs appear.

Where it falls short (the agent's own report):
- **Unwatched:** nobody has watched or listened to it in real time. The pacing, the motion, the music and the mix are unverified.
- **Flashes:** there was no photosensitivity test. Bright full-screen flashes come at about 0:12, 0:36, 0:44, 0:56 and 0:59.6, and a glitch section runs from 0:28 to 0:32. It needs a warning before posting it publicly.
- **Narration:** on one full-length pass, the speech recognizer heard "Five beats" as "Both beats" at 0:56. Shorter passes heard it correctly.
- **Playback:** it wasn't tried on phones or other players.

`the-sixth-beat_share.mp4` is a 1080p60 re-encode of the agent's 4K60 master, made to fit GitHub's 100 MB limit, with the same audio stream. The 4K master (593.9 MB) and the agent's own 1080p copy (178.1 MB) are not here.
