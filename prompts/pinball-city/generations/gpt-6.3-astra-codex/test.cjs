const fs=require("fs");eval(fs.readFileSync("parts/game.js","utf8")+"\n"+(fs.existsSync("parts/play.js")?fs.readFileSync("parts/play.js","utf8"):"")+"\n"+fs.readFileSync("probe.js","utf8"))
