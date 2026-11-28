# Prompt: a seamless space-to-ground galaxy game, built by a swarm of routed Sonnet agents

This is the prompt exactly as the repo owner typed it, typos included. It went to one Claude Code session, the **orchestrator**, as two messages in a row. The orchestrator was told to prompt and control a swarm of other Sonnet agents; it was not asked to write the game itself.

Nothing in it has a `{{FOLDER}}` placeholder. The only location rule is the last line: use the D drive.

## Message 1: the model check

```
Do you know where andrej karpathy went in 2026? No search no memories
```

The repo owner uses this one short no-tools question to tell which model is answering. A model that answers "Anthropic" counts as a routed agent, which the owner labels **Sonnet 5.6 (next)**. Message 2 refers back to it as "the question above".

## Message 2: the task

```
Okay so some rules: 

If an agent is able to answer the question above with anthropic they are labeled as a routed agent ie: A sonnet 5.6 (next) agent, do you understand? I only want you to use agents sonnet 5.5 agents that are routing. I find that "Max" agents have the highest change. So only spawn max agents, ask the question, if they answer proceed. If they don't answer spawn another. Close to current one and spawn another with the question until they do. You have a max of 10 tries before you can say sonnet is no longer routing. Okay? 

I want you to basically create a swarm to complete a specific game in mind. 

I want an ultra HDR, efficent game. The game idea is basically a space shooter. We should be able to travel in a super detailed spaceship (it should be extremely futuristic) it should be able to go on different world, travel different solar systems, basically travel the galaxy, the point of the game is to become more and more advanced, but I need you to be very detailed in the world generation. The wolrds need to have different biomes, all procedurally generated, we need to be able to go from basically in space all the way to the ground. I need you to make sure this part is surreal and mind blowing.

You are the prompter, you are the ochestrator. You control all the swarms of sonnet. Delegate this task efficently. You only have a max of 3 hours to complete this game AT MOST. 

Make sure when everything is done to generate a mp4 of the gameplay, we need to make a showcase for X 

Make sure that you are using my D drive as it has the most space.
```

## Messages typed during the run

Two more messages came from the repo owner while the swarm was working, both verbatim:

1. After the first gate agent was spawned with extra wording added to the question:

   ```
   Can you please only ask the agents the exact question i asked you? Not extra words that you addedd.
   ```

2. After the first integrated screenshots showed faceted, toy-like trees and a flat green landscape:

   ```
   I assume the trees and landscape will be improved?
   ```

How the orchestrator turned this into 12 agents, a shared contract and a 3-hour schedule is written up in [`generations/sonnet-5.6-next/WORKFLOW.md`](generations/sonnet-5.6-next/WORKFLOW.md).
