# Wankel engine

The [prompt](prompt.md) asks for a 12-second, wordless cutaway of a single-rotor engine. Follow one charge through intake, compression, ignition, expansion and exhaust while watching all three chambers.

| Setup | Ignition | Harness | Effort | Wall time | Files |
|---|---|---|---|---|---|
| [Opus 5.6](generations/opus-5.6-claude-code/) | <img src="generations/opus-5.6-claude-code/ignition.png" width="240" alt="Opus 5.6 ignition still"> | Claude Code (T3 Code) | High | 20m 35s | [Play](generations/opus-5.6-claude-code/index.html) · [Still](generations/opus-5.6-claude-code/ignition.png) · [Notes](generations/opus-5.6-claude-code/NOTES.md) · [Metadata](generations/opus-5.6-claude-code/generation.json) |
| [Sonnet 5.6](generations/sonnet-5.6-claude-code/) | <img src="generations/sonnet-5.6-claude-code/ignition.png" width="240" alt="Sonnet 5.6 ignition still"> | Claude Code (T3 Code) | High | 23m 09s | [Play](generations/sonnet-5.6-claude-code/index.html) · [Still](generations/sonnet-5.6-claude-code/ignition.png) · [Notes](generations/sonnet-5.6-claude-code/NOTES.md) · [Metadata](generations/sonnet-5.6-claude-code/generation.json) |
| [GPT-6.3 Astra](generations/gpt-6.3-astra-codex/) | <img src="generations/gpt-6.3-astra-codex/ignition.png" width="240" alt="GPT-6.3 Astra ignition still"> | Codex (T3 Code) | High | 14m 43s | [Play](generations/gpt-6.3-astra-codex/index.html) · [Still](generations/gpt-6.3-astra-codex/ignition.png) · [Notes](generations/gpt-6.3-astra-codex/NOTES.md) · [Metadata](generations/gpt-6.3-astra-codex/generation.json) |

## Conditions

One attempt per setup, completed in sequence on December 23, 2026 on one Apple A18 Pro Mac with 8 GB of memory. Each builder received the exact prompt in a fresh T3 session, with full tool access, an empty folder and no additional time cap. Each could test its own result. The same scratch path was recreated between runs. Global instructions and harness defaults could apply. No supplied examples, prior entries or project files.

Wall time includes startup and any pauses. Opus shared the Mac with another render at first and was paused locally for 8m 04s. Removing that interval gives 12m 31s. It is possible that remote work continued during the pause. No GPU queue. The third run changes both model and harness. The three examples do not support a general ranking.

The thumbnails are the builders’ own choices of ignition frame. The original animation, still and notes are byte-for-byte copies. The coordinator supplied the metadata and this gallery.

## What to watch

### Opus 5.6

A green stripe marks one face of the rotor. Follow it from the blue intake on the left to the orange exhaust on the right. Two plugs fire in sequence. Watch the lower right at 8.80 s as the gold tip uncovers the outlet. The model lets two pockets share a port while the tip passes it.

### Sonnet 5.6

A white diamond marks the face to follow. The inset on the left magnifies the exhaust port. The dial on the right shows the chamber shrinking and growing. At 8.10 s, watch the green seal in the magnifier. The stream changes as the tip clears the edge. The gears have simplified teeth with no contact model.

### GPT-6.3 Astra

Two copper strips mark one rotor face. Follow the blue charge up the left wall to the plugs, then down the right side as it cools. Watch the lower right at 8.36 s. The curved face uncovers a window in the side plate. The other two engines place their openings in the outer wall.
