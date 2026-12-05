Here is the task, in the user's words:

"Create the most mind bending cool Sonnet 5.6 trailer, think outside the box, make it just absolutely INSANE. All in code please."

Notes:
- Make a new dir for it inside the current working directory ({{FOLDER}}), e.g. `sonnet-5-6-trailer`.
- "All in code" means every frame is produced by code you write: shaders, a GPU renderer, three.js, canvas, procedural geometry, whatever you choose. No stock footage, and no AI-generated images or video.
- A trailer needs great sound. Synthesize it in code where you can. If you want a voice, music or extra sound sources, an ElevenLabs API key is in {{FOLDER}}\elevenlabs.env as ELEVENLABS_API_KEY. Read it from there. Don't print it, and don't copy it into scripts, logs or project files.
- Sonnet 5.6 is not a released model, so treat this as a concept trailer. Don't put invented benchmark scores, prices or specs on screen as if they were real facts.
- This machine: Windows 11, i7-13700K, NVIDIA GPU, ffmpeg 7.1 on PATH. libx264 has crashed here with an access violation when allowed to use every core; pass `-threads 16` (or fewer) to x264 encodes.
- Deliver an MP4 (4K if you can, at least 1080p) with sound. When you finish, report the absolute path of the final video, its length and resolution, and a short summary of the concept, visuals and sound. Say plainly what you could and could not check (for example, whether anyone has watched it in real time).
