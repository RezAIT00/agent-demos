// CPU-only supplementary survey of centre lines and hand-built, non-box geometry.
// Load just the analytic country closures in an isolated scope, with no scene,
// registration side effects, renderer, or country build function call.
const fs=require('node:fs'),T=require('three')
const read=name=>fs.readFileSync('src/'+name+'.js','utf8')
const math=read('engine').slice(read('engine').indexOf('const {sin'),read('engine').indexOf('const start='))
function sample(id,expr){
 const code=read('countries/'+id),end=code.lastIndexOf('})()')
 if(end<0)throw Error('Country '+id+' closure changed')
 const src=math+'\nconst A=PI/8,register=()=>{};let result;\n'+code.slice(0,end)+'\nresult=('+expr+')\n})()\nreturn result'
 return Function('T',src)(T)
}
const survey={
 coast:sample(2,'Array.from({length:9},(_,n)=>{let k=n-4,end=171;while(end<289&&shoreline(braid(k,end))>end)end+=.47;return Array.from({length:204},(_,j)=>{let z=mix(-202,end+2,j/203);return [braid(k,z),z+lip,braidW(k,z)]})})'),
 river:sample(15,'Array.from({length:746},(_,k)=>[stream(1410+k),1410+k,width(1410+k)])'),
 inlet:sample(13,'Array.from({length:251},(_,k)=>[k*10-1250,edge(k*10-1250)])'),
 terraces:sample(12,'Array.from({length:20},(_,k)=>{let z=55+6.4*k;return [O-width(-1,z),O+width(1,z),z+Z0]})'),
 trail:sample(4,'turns.slice(1).map(([b],i)=>{let a=turns[i][0],n=Math.ceil(abs(b-a)/2);return Array.from({length:n+1},(_,k)=>{const [x,,z]=trailAt(mix(a,b,k/n),i);return [x,z]})})'),
 peru:sample(12,'Array.from({length:296},(_,k)=>[railX(2120+4*k),2120+4*k])'),
 road:sample(6,'Array.from({length:608},(_,k)=>[roadX(830+2*k),830+2*k])'),
 kenya:sample(7,'[VX,VZ]'),
 giza:sample(1,'giza'),
 cable:sample(3,'[terminal,saddle,urca,sugar].map(([x,,z])=>[x,z])'),
 huts:Function('return '+read('countries/7').match(/of (\[\[[-+.,\d\[\]\s]+\]\])\)hut\(\.\.\.c\)/)[1])()
}
process.stdout.write(JSON.stringify(survey,(_,v)=>typeof v==='number'?Math.round(v*100)/100:v))
