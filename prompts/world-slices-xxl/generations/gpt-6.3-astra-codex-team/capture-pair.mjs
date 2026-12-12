// Two independent page instances share one GPU reservation. Index ranges never overlap.
// Each process advances along its own half in 480-frame chunks and closes its own encoder.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const mode=process.argv[2]
if(mode!=='wide')throw Error('Only for the 24 wide chunks.')
const pageHash=()=>createHash('sha256').update(readFileSync('world-slices-xxl.html')).digest('hex')
const id=pageHash()
if(readFileSync('chunks/build.txt','utf8').trim()!==id)throw Error('Wrong page')
async function lane(first,limit){
 const p=spawn(process.execPath,['capture.mjs',mode,String(first),String(limit)],{windowsHide:true,stdio:'inherit'})
 const [status]=await once(p,'exit')
 if(status!==0||pageHash()!==id)throw Error('Check lane '+first)
}
const result=await Promise.allSettled([lane(0,5760),lane(5760,11520)])
for(let item of result)if(item.status==='rejected')throw item.reason
