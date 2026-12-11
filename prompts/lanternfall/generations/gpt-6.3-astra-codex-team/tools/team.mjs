import fs from 'node:fs';
const file=new URL('../TEAM.md',import.meta.url);
if(process.argv[2]) fs.appendFileSync(file,'\n'+process.argv.slice(2).join(' ')+'\n','utf8');
else console.log(fs.readFileSync(file,'utf8').replaceAll('\0',''));