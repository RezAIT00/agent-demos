<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title></title>
<style>
*{margin:0;border:0}body{background:#060508;display:grid;place-items:center;height:100dvh;overflow:hidden}canvas{width:min(100vw,80dvh);height:min(125vw,100dvh);touch-action:none}button{position:absolute;inset:0;margin:auto;width:74px;height:74px;background:#10080942;box-shadow:0 6px 40px #0004;backdrop-filter:blur(14px);border-radius:50%;cursor:pointer;border:1px solid #fff6;transition:transform .3s}button:hover{transform:scale(1.08)}button:after{content:'';display:block;margin:auto;transform:translateX(3px);border-left:21px solid #fffc;border-top:13px solid transparent;border-bottom:13px solid transparent;width:0}#wait{position:absolute;height:40px;width:40px;border-radius:50%;border:1px solid #fff2;border-top-color:#feeeda;animation:w 1s linear infinite}@keyframes w{to{transform:rotate(360deg)}}
</style><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js"}}</script>
<body><div id="wait"></div><button id="play" aria-label="Play" hidden></button>
<script>window.ready=new Promise((a,b)=>{window.finish=a;window.fail=b});if(location.search.includes('render=1'))document.getElementById('wait').hidden=true</script>
<script type="module">
import * as T from 'three';
try{
/*SOURCE*/
}catch(error){window.fail(error);console.error(error)}
</script></body></html>
