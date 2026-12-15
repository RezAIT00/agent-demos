const fs=require('fs');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
fs.writeFileSync(process.argv[2]||'anima.html',read("page.tpl").replace("/*SOURCE*/",()=>["music","base","surface","cello","town","tailor","stage","perch","live","film"].map(k=>read(k+".js")).join("\n")));
