# Reality Has a Bug

[`prompt.md`](prompt.md) asks a coding agent for a 60–70 second film in one unbroken shot, made entirely in code. Someone unseen types a beautiful coastal city into existence. Then one finger slips, `sky = blue` becomes `sky = glue`, and the universe breaks. It's the sequel to [Creates Everything](../creates-everything/).

**The story.**
- **Creation:** typed lines slam a sea, mountains, a city, a bridge and boats into being.
- **Glue:** the whole sky sags, drips and hauls towers up by their roofs, until it rips open. Behind the rip is a canyon of glowing code.
- **The panic:** a giant cursor and a keyboard with keys the size of city blocks try to fix it live, and every fix makes it worse. Undo jams, boats become goats, and a stray edit tips the camera over.
- **The B key:** the repair needs one letter, and its keycap has just snapped off. The cursor dives after it while the world is deleted behind it.
- **The fix:** silence, then blue floods back and everything returns, except for one goat standing where a boat should be.

**The rules that matter.**
- **The code is real:** the text on screen is the program that drives the picture, and the checks must fail if the two ever differ. The canyon is the film's own source.
- **Physical, not digital:** the code, cursor and keys are solid objects with weight, shadows and reflections.
- **Readable on mute, on a phone:** someone who has never coded must be able to follow every beat.
- **All code:** the agent writes its own WebGPU or WebGL2 renderer with no libraries. No image, video, audio, font or 3D model files, no generative models and no network requests.

**It delivers:** a 1920×1080, 60 fps film with a score synthesized in code, a smaller copy for X, and one self-contained HTML page. The page also has a live mode, where you edit the program and watch the world obey.

It's a one-shot prompt: one message, no follow-ups and no other files needed. It tells the agent to do every part of the work itself, with no subagents, background agents or other models.

Before sending the prompt, replace `{{FOLDER}}` with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Fable 5.2 (routed Fable Next?)](generations/fable-5.2-claude-code/) | <img src="generations/fable-5.2-claude-code/stills/04_the_keyboard_23.9s.png" width="260" alt="Fable 5.2 (routed Fable Next?), 23.9 s: a giant keyboard rises out of the bay while glue drips from the sky and a cursor points at the line sky = glue inside a rip full of code"> | Claude Code (T3 Code) | xhigh | 178 min | [video](generations/fable-5.2-claude-code/reality_bug_x.mp4) · [live page](https://rezait00.github.io/agent-demos/prompts/reality-has-a-bug/generations/fable-5.2-claude-code/) · [html](generations/fable-5.2-claude-code/index.html) · [notes](generations/fable-5.2-claude-code/NOTES.md) · [what it was given](generations/fable-5.2-claude-code/brief.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

- **Fable 5.2 (routed Fable Next?)** built the film in one session from [`brief.md`](generations/fable-5.2-claude-code/brief.md), an earlier version of this prompt. That version pointed to the Creates Everything film as the one to beat, named this PC's GPU (an RTX 5090), and warned about another render on the same PC. `prompt.md` replaces those parts so that it works on its own, and hasn't been run in that form yet. The label is the repo owner's guess that requests were being routed to a newer model. The session itself reported `claude-fable-5-2`.
- The film is 68 seconds long. The renderer is hand-written WebGPU, and the soundtrack comes from a Python script using numpy and scipy.
- **The code law held:** the agent read the text back on all 4,080 frames, ran it again and compared it with the picture. It found no mismatches, and the check caught all 5 errors planted to test it.
- In its own words, these are the weak spots:
  - The flight into the canyon (36.6–38 s) is a blur of letters.
  - In the dive (48–52 s), each lost line is on screen for well under a second.
  - The goats are stylised and simple up close.
  - The sound was judged from measurements, not by ear.
- **The live page** needs a browser with WebGPU and a decent graphics card. Type in the program or use the buttons: `glue`, `goats` and `fountains` all work, and a word reality doesn't know cracks the sky.
- The video here is the 84.5 MB copy for X. The full-quality master (crf 16, 266.8 MB) is too large for GitHub.
