// Reproduce contact timing searches against the in-page dynamics. Step indices are before tick().
const fs=require('fs')
const html=fs.readFileSync('pinball-city.html','utf8')
eval(html.slice(html.indexOf('const {cos,'),html.indexOf('const end=2399'))+'\n'+fs.readFileSync('parts/search.js','utf8'))

