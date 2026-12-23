# Ninth Toll (Agent Team)

The prompts behind *Ninth Toll*, a 70-second action anime made entirely in code: 1920×1080, 24 fps, 35 shots, with synthesized music and sound effects. No image, video or music models, no downloaded assets and no samples.

**The story.** When the bell tolls nine, the city dies. The Warden, a five-metre iron giant, rings it with every blow. Haku has to end it before the ninth.

## The prompts

An orchestrating agent directed the film and wrote every prompt here. It worked in two rounds, with a new team each time.

### Round 2: the refined prompts

Five agents took the finished 47-second first version and rebuilt it as the 70-second film.

- [`prompt.md`](prompt.md) is the studio brief every agent read first: what was wrong with version 1, the targets, who owns what, the tools and the clock.
- [`briefs/`](briefs/) holds one brief per agent.

| Agent | Job |
|---|---|
| [LOOK](briefs/01-look.md) | Ink lines, compositing, colour script, every impact frame, the title |
| [CHAR](briefs/02-char.md) | Both characters, the motion kit, the acting close-ups |
| [FIGHT1](briefs/03-fight1.md) | The first fight: eleven shots, including an 80-frame shot without a cut |
| [FIGHT2](briefs/04-fight2.md) | The fall, the awakening and the ninth toll |
| [WORLD](briefs/05-world.md) | Painted backgrounds, drawn effects, the quiet shots |

### Round 1: the first version

Fifteen agents built the tools and a 47-second film in about an hour. The [round 1 brief](round-1/prompt.md) sets the story, the look and the rules.

| Area | Briefs |
|---|---|
| Characters and world | [HAKU](round-1/briefs/01-haku.md) · [WARDEN](round-1/briefs/02-warden.md) · [WORLD](round-1/briefs/03-world.md) |
| Impact frames and effects | [IMPACT A](round-1/briefs/04-impact-a.md) · [IMPACT B](round-1/briefs/05-impact-b.md) · [EFFECTS](round-1/briefs/06-effects.md) |
| Shots | [CLOSE-UPS](round-1/briefs/10-close-ups.md) · [ANIMATOR A](round-1/briefs/11-animator-a.md) · [B](round-1/briefs/12-animator-b.md) · [C](round-1/briefs/13-animator-c.md) · [D](round-1/briefs/14-animator-d.md) · [E](round-1/briefs/15-animator-e.md) |
| Sound and finishing | [COMPOSER](round-1/briefs/07-composer.md) · [SOUND](round-1/briefs/08-sound.md) · [COMPOSITOR](round-1/briefs/09-compositor.md) |

**To run it again:** replace `{{FOLDER}}` with your project folder. Save `round-1/prompt.md` there as `docs/BRIEF.md` and `prompt.md` as `docs/BRIEF2.md`, change the clock times, then give each agent its brief. The briefs also expect starter code from the orchestrating agent that is not in this folder: a renderer, a character rig, a shot timeline, a preview tool, simple stand-ins for the characters, sets and effects, and some older effects and audio tools. Round 2 starts from the finished code of round 1.

**Changes from the originals:** local paths are now placeholders, and five lines that quoted or paraphrased the request behind the film are reworded. The director's short messages to the agents during the work are not included.

All 20 agents were Claude Opus 5.6 at xhigh effort in Claude Code (T3 Code).

## Generations

None in this folder yet.
