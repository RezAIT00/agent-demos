const fs=require('fs');let gameCode=['game','play'].map(x=>fs.readFileSync('parts/'+x+'.js','utf8')).join('\n');
eval(gameCode+'\n'+fs.readFileSync('parts/record.js','utf8'))
