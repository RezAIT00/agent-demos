const fs=require('fs'),crypto=require('crypto'),html=fs.readFileSync('pinball-city.html','utf8'),hash=p=>crypto.createHash('sha256').update(p).digest('hex');
const window={},ledger=JSON.parse(fs.readFileSync('pinball/hits.json')),onsets=[];
let simCode=html.slice(html.indexOf('const {cos,'),html.indexOf('const query=new URLSearchParams')),audio=html.slice(html.indexOf('const sr=48000'),html.indexOf('const btn=document'));
audio=audio.replace("let phase=0,seed=","if(kind==='hit')onsets.push({id,n,sample:position});let phase=0,seed=");
eval(simCode+'\n'+audio);
(async()=>{
 let data=Buffer.from(await window.renderAudio()),ref=fs.readFileSync('work/song.wav');
 if(data.length!==ref.length||ledger.length!==onsets.length)throw Error('sample count or voice count')
 let err=0,max=0,n=0;
 for(let j=44;j<data.length;j+=4){let d=Math.abs(data.readFloatLE(j)-ref.readFloatLE(j));max=Math.max(d,max);err+=d*d;n++}
 let mismatch=onsets.filter(({id,n,sample},i)=>ledger[i].element!==id||ledger[i].midi!==n||ledger[i].sample!==sample);
 const results={count:onsets.length,mismatch,nodeSHA256:hash(data),browserSHA256:hash(ref),maxDifference:max,RMSdifference:Math.sqrt(err/n)};
 console.log(results);if(max>1e-5||mismatch.length)throw Error('verification failed');
 fs.writeFileSync('audio_report/voices.json',JSON.stringify({results,onsets},null,2));
})()
