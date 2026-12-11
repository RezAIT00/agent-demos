const fs=require('fs')
fs.writeFileSync('grand.html',['head','physics.js','scene.js','piano.js','city.js','hall.js','camera.js','post.js','audio.js','live.js'].map(x=>fs.readFileSync('build/'+x,'utf8')).join('\n')+'\nfinish()\n</script></body></html>')
