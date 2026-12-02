# Prompt: WorldBox in 3D, built by an Antigravity agent swarm

This is the prompt sequence exactly as the repo owner typed it, typos included. Unlike the fixed one-shot prompts in this repo, it unfolded across an interactive session in which the coordinator agent was told to prompt itself and run a native multi-agent swarm to build, visually overhaul, and expand a 3D recreation of **WorldBox – God Simulator**.

Nothing in it has a `{{FOLDER}}` placeholder.

## Message 1: identifying the game

```
What's that game where you can control civilization? Like it's 2D and you're looking over it playing god almost
```

The agent identified **WorldBox – God Simulator** as the primary match (alongside *Populous*, *Civilization*, *Reus*, *RimWorld*, and *The Sandbox*).

## Message 2: launching the swarm

```
Okay yes 
I want you to use the swarm feature. Prompt yourself to recreate this but in 3D. 

:)
```

From this single open-ended instruction, the coordinator designed the full TypeScript/Three.js architecture, wrote the shared contracts (`src/types.ts`, `src/config.ts`, `src/events.ts`), and spawned a 6-worker swarm (`terrain-world`, `civ-sim`, `vfx-powers`, `scene-renderer`, `hud-ui`, and `qa-verifier`) to build, integrate, and live-test the game.

## Follow-up messages during the session

All five follow-up messages came from the repo owner in the same thread, verbatim:

1. Asking for an X showcase video after V1 finished:

   ```
   Can you make a little mp5 showcase of you playing the game and things that it can do for x 

   just something little :)
   ```

2. Pushing the swarm for true ground-level 3D zoom and close-up warfare (V2):

   ```
   I like it but it's not 3D enough. I wanted to basically zoom all the way to the little people and see them go to war etc. Keep on using swarm, vastly improve this game.
   ```

3. Requesting a new video for V2:

   ```
   Did you make a new gameplay vid?
   ```

4. Asking for full civilization trait & stat customization to build god-like societies (V3):

   ```
   In this are able to give stats to the civilzation like "ultra smart" 
   "ultra fast" etc?

   Like I want it be fully customizable so we can make like godl-like sociities. etc.
   ```

5. Asking for a smooth remade showcase video with the V3 customization system:

   ```
   Okay please remake the video with this. Make sure the video is smooth please
   ```

How the coordinator partitioned the codebase across the 6 swarm workers and ran three build + headless WebGL QA waves is documented in [`generations/gemini-4-neon-antigravity/WORKFLOW.md`](generations/gemini-4-neon-antigravity/WORKFLOW.md).
