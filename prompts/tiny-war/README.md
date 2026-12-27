# Tiny War (Agent Team)

Two stickmen fight the biggest battle ever filmed. A pumpkin bursts like a mountain, a tornado lifts them to the ceiling, they fall out of the sky on fire. Then the camera pulls back: it's a quiet living room, and two finger-sized bits of wire are feebly slapping each other on the coffee table. Then it dives back in. Eighty seconds, and the end leads back into the first frame. Made in Blender.

**▶ [Watch the film](https://rezait00.github.io/agent-demos/prompts/tiny-war/generations/opus-5.6-gpt-6.3-astra-team/)** (80 seconds, 1080 × 1350, 24 fps, with sound) · [full-quality version](https://github.com/RezAIT00/agent-demos/releases/download/tiny-war-film/tiny-war-full-quality.mp4) (300 MB)

> ⚠️ **Flashing lights.** The film has fire, lightning and very fast cuts, most of all at 0:42 and from 0:58 to 1:02.

No AI video or image model was used. The room was rebuilt in 3D from one photo of a real living room. The photo is private and isn't in this repo.

## The prompt

[**prompt.md**](prompt.md) is everything the team was given before the start: the contract with the film shot by shot, the common rules, one role per agent and the six launch messages. The wording is the original, with small edits: local paths are placeholders, private setup details are removed and one list of standing rules is shortened.

[**follow-ups.md**](follow-ups.md) has the three changes that came later, as clean prompts:

1. **Remove the cat.** The first prompt ends with a giant cat. She didn't look real enough, so a robot vacuum took her place.
2. **Fix the sound, the fall and the can.** Steady music, a slam with real weight, and a metal can that stays the same from shot to shot.
3. **Turn the music down.**

| Agent | Model | Job |
|---|---|---|
| Prompter | Claude Opus 5.6 | The contract and all prompts, the final render of version 2, the music level in version 3 |
| ORCH | Claude Opus 5.6 | Director: cameras, transitions, reviews, final render |
| SET | Claude Opus 5.6 | The room and the light |
| FIGHT | Claude Opus 5.6 | The two stickmen and the fight |
| BEAST | Claude Opus 5.6 | The robot vacuum and everything soft |
| MAYHEM | Claude Opus 5.6 | Everything that breaks, burns or flies |
| SOUND | GPT-6.3 Astra | Music, sound effects and mix |
| FALL, PILLOW, CAN | Claude Opus 5.6 | Version 2: the fall and the slam, the pillow and the steel arena, the can |
| ECHO | GPT-6.3 Astra | Version 2: the new mix |

### To run it again

1. Take a photo of a room. Make an empty folder and replace the placeholders in [`prompt.md`](prompt.md). Its first lines explain them and list the files the orchestrator has to make first.
2. Change sections 7, 8 and 9 to fit your room and your props, or let the orchestrator do it.
3. Save parts 1, 2, 3 and 4 as `CONTRACT.md`, `briefs/COMMON.md`, `briefs/ROLES.md` and `briefs/LAUNCH.md`.
4. Start the orchestrator with its launch message from part 4. It starts the other five. This run used T3 Code's `delegate_task`.
5. To get the film as it is here, work in the changes from [`follow-ups.md`](follow-ups.md) before you start.

The memory and time limits in the prompt are for a PC with one RTX 5090.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Claude Opus 5.6 + GPT-6.3 Astra (agent team)](generations/opus-5.6-gpt-6.3-astra-team/) | <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-the-fist-00.0s.jpg" width="260" alt="Claude Opus 5.6 and GPT-6.3 Astra: two wire stickmen with red and blue scarves punch fist against fist in golden light, a white ring of force around their knuckles"> | Claude Code and Codex (T3 Code), 11 agents | xhigh (Opus), medium (Astra) | **8 h 44 min**, plus 3 h 20 min for the changes | [film](generations/opus-5.6-gpt-6.3-astra-team/tiny-war.mp4) · [notes](generations/opus-5.6-gpt-6.3-astra-team/NOTES.md) · [contact sheet](generations/opus-5.6-gpt-6.3-astra-team/contact_sheet.jpg) · [credits](generations/opus-5.6-gpt-6.3-astra-team/CREDITS.md) |

**Build time** is wall-clock time with all rendering on one RTX 5090: from the start of the agents to version 1, then from each change request to the new film. Writing the prompt took another 21 minutes. All eleven agents together used 617 million tokens, which is $344.58 at list prices ([details](generations/opus-5.6-gpt-6.3-astra-team/generation.json)).

## Claude Opus 5.6 + GPT-6.3 Astra (agent team)

<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/01-the-fist-00.0s.jpg" width="32%" alt="Two wire stickmen with red and blue scarves punch fist against fist in golden light, a white ring of force around their knuckles"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/02-the-truth-05.0s.jpg" width="32%" alt="The same two stickmen, finger-sized, slapping each other on a coffee table in a bright living room"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/03-the-room-06.2s.jpg" width="32%" alt="The whole living room in daylight, with a grey sofa, a round table and a striped rug">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/04-bullet-time-10.7s.jpg" width="32%" alt="The blue stickman bends backward under a huge wooden disc and scratches sparks out of it"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/05-the-black-mountain-12.5s.jpg" width="32%" alt="A black pumpkin as big as a mountain bursts into pieces"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/06-the-tornado-23.8s.jpg" width="32%" alt="The two fight inside a tornado of golden dust">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/07-the-ceiling-fan-30.0s.jpg" width="32%" alt="Two tiny wire men on a blade of a ceiling fan, high above the living room"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/08-the-slam-32.5s.jpg" width="32%" alt="The two hit the sofa cushion, wrapped in fire"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/09-the-ghost-pillow-35.0s.jpg" width="32%" alt="The two lie on a sofa cushion while a white ghost pillow stands behind them">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/10-the-spark-40.1s.jpg" width="32%" alt="Two fingers almost touch on blue corduroy at night, a spark between them"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/11-the-steel-arena-51.7s.jpg" width="32%" alt="The two collide inside a colosseum of steel mesh, their shadows all around on the wall"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/12-the-burning-sword-60.0s.jpg" width="32%" alt="A burning match as long as a street swings at the blue stickman on a rug that looks like a ploughed field">
<img src="generations/opus-5.6-gpt-6.3-astra-team/stills/13-the-match-61.2s.jpg" width="32%" alt="The same duel in daylight: two wire men poke a match and a toothpick at each other"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/14-the-eye-65.0s.jpg" width="32%" alt="A giant black glass eye with a ring of light, both stickmen mirrored in it"> <img src="generations/opus-5.6-gpt-6.3-astra-team/stills/15-the-button-75.0s.jpg" width="32%" alt="Two wire men with their arms up in front of a small white robot vacuum">

**What still falls short:**
- The black pumpkin explodes at 0:12 and is whole again in the next shot. That is the joke, but it can look like a mistake.
- The run around the inside of the can (0:50 to 0:52) is very busy.
- The can looks darker in the epic shots than in the real ones.
- The close-ups between 0:07 and 0:27 are all rather brown.
- The agents checked the picture in stills, frame sequences and measurements, and the sound only by measuring it.

**Credits.** Textures: Poly Haven (CC0). Sound: free recordings from Freesound, Kenney, Soundza and the Versilian Studios orchestra libraries. Everything with links is in the [credits](generations/opus-5.6-gpt-6.3-astra-team/CREDITS.md).
