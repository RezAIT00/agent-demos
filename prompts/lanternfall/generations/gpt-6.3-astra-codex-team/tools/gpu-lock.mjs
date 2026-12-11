// Loopback sockets are atomic leases, released by the OS even on a process crash.
import net from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
const ports = [47861,47862];
function reserve(port) {
  return new Promise((accept,reject)=>{
    const lock = net.createServer(s=>s.end());
    lock.once('error',e=>e.code==='EADDRINUSE'?accept(null):reject(e));
    lock.listen({port,host:'127.0.0.1',exclusive:true},()=>accept(lock));
  });
}
export async function acquireGpuLock() {
  if (ports.includes(Number(process.env.LANTERN_GPU_SLOT))) return ()=>{};
  let wait=0;
  for(;;) {
    for (const port of ports) {
      const lock=await reserve(port);
      if (lock) {
        const release=()=>{ if(lock.listening) lock.close(); };
        release.port=port;
        release.release=release;
        return release;
      }
    }
    if (!(wait++%80)) console.error('Both GPU slots busy. Waiting…');
    await delay(310 + process.pid%160);
  }
}
export async function withGpuLock(fn){const release=await acquireGpuLock();try{return await fn(release.port);}finally{release();}}
export const acquire=acquireGpuLock, withLock=withGpuLock;
export default withGpuLock;
export async function runLocked() {
  const [cmd,...args]=process.argv.slice(2).filter((x,i)=>i!==0||x!=='--');
  if (!cmd) throw Error('Usage: node tools/gpu-lock node <script> [args...]');
  await withGpuLock(port=>new Promise((resolve,reject)=>{
    const child=spawn(cmd,args,{stdio:'inherit',windowsHide:true,env:{...process.env,LANTERN_GPU_SLOT:String(port||process.env.LANTERN_GPU_SLOT)}});
    child.on('error',reject);child.on('exit',code=>{process.exitCode=code??1;resolve()});
  }));
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await runLocked();