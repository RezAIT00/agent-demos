# What this generation was given

This generation took three sessions. They did not use [`../../prompt.md`](../../prompt.md). That prompt was written afterwards and folds the lessons below into a single prompt.

1. **Round 1 (GPT-6.3 Astra, xhigh).** It was given [`brief.md`](brief.md) word for word, as a fresh delegated task. The brief is the earlier version of the prompt. It names this PC's build folder and asks the agent to take turns on the shared GPU through a queue. The round finished in 1 h 25 min 54 s. The coordinating session rejected it as stylized.
2. **Round 2 (a fresh GPT-6.3 Astra, xhigh).** It continued in the same folder from this written critique:
   - The people are mannequins wearing the same coats and hats in every world. They should read as real people, dressed differently in each world.
   - The environments are low-poly and cartoon-like: faceted rocks, cardboard sails, a cartoon jungle and plaster-box buildings. Every world needs real materials, light and atmosphere.
   - The worlds are too alike: mostly a crowd on a lantern-lit street seen from the same height. Make them as varied as possible in place, scale and viewpoint, for example an aerial flight over islands, a dive through a rainforest canopy, desert dunes from above, and a night city from a rooftop.
   - The frame 0 world (child, kite, harbour) is the thumbnail and must be the most photoreal image in the film.
   - The grid reuses six worlds. At the handoffs, the pixels around the chosen one should be distinct worlds.
   - **Must fix:** prove the pixel law for real. Render the parent frame normally at 1080×1350, take the exact pixel the zoom enters, and show that the child world's frame mean matches it within 1/255. State plainly in pixel/law.md how the construction guarantees it.

   The owner cancelled round 2 to save usage, after about 1 h 55 min and before it rendered a video.
3. **Wrap-up (Claude Opus 5.5, Claude Code).** It was given the same critique and a fixed wrap-up instruction:
   - Keep round 2 or revert it.
   - Make up to two focused improvement passes.
   - Fix the must-fix item.
   - Re-render, redo every check the brief asks for, and add a "Round 2 (cancelled) and wrap-up" section to `NOTES.md`.
   - Clean up the folder.

   It kept round 2 and finished in about 1 h 32 min.

`NOTES.md` records what each round changed and what still falls short.
