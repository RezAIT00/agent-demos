# Jar (Agent Team)

One rule: if something looks small, it is small. Somebody films a snowy street at dusk on a phone and holds up an empty glass jar. A parked car across the road looks as if it sat inside, so they pull the jar away, and the car really is in it. Then a street lamp, a house and the moon, until a much bigger jar comes down over the street. 40 seconds, one take, photorealistic, made in Blender.

[`prompt.md`](prompt.md) is one message for one orchestrating agent, which then starts a team of eight: DIRECTOR, STREET, HAND, CATCH, EYE, SOUND, CRITIC and FINALE. It holds the film second by second, the exact trick behind each capture, the roles, the gates and a list of mistakes to avoid. This version is written for Grok. To use another model, change the name.

Each generation delivers:

- the film: 1080×1350 (4:5), 30 fps, 40 seconds, with sound, in full quality and in a smaller version for X
- a contact sheet, an 8-second clip from grey boxes to the finished picture, and a text file with the caption and credits

## To run it

Replace the placeholders in `prompt.md` before you send it:

| Placeholder | What goes there |
|---|---|
| `{{FOLDER}}` | an empty project folder |
| `{{DELIVERY}}` | the folder for the finished files |
| `{{BLENDER}}` | the Blender 5.2 program |
| `{{FFMPEG}}` | the folder with ffmpeg and ffprobe |
| `{{GPU_QUEUE}}` | a script that lets several agents share one graphics card in turns, with its rules in a README next to it. Without one, delete that line |

The memory and time limits are for a PC with one RTX 3090.

## Generations

None yet.
