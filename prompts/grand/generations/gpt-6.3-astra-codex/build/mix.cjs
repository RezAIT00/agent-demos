const fs=require('fs');global.window={};let s=fs.readFileSync('build/physics.js','utf8')+'\n'+fs.readFileSync('build/audio.js','utf8')
eval(s+'\nwindow.renderAudio().then(b=>require("fs").writeFileSync("build/draft.wav",Buffer.from(b)))')
