// Short exposures on the fast inter-country legs, with no past-frame feedback.
// Use the exact film time for the central sample and for the final world pose.
if(capture){
 const expose=window.renderAt,accum=new T.Scene()
 const layers=Array.from({length:3},()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}))
 const u={left:{value:layers[0].texture},right:{value:layers[1].texture},centre:{value:layers[2].texture}}
 accum.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 coord;uniform sampler2D left,right,centre;void main(){
   vec3 a=texture2D(left,coord).rgb,b=texture2D(right,coord).rgb,c=texture2D(centre,coord).rgb;
   gl_FragColor=vec4(sqrt(.21*(a*a+b*b)+.58*c*c),1.);
  }`
 })))
 window.renderAt=async function(t,mode='wide'){
  const fast=mode==='wide'&&(t>=11.4&&t<76.28||t>123.42&&t<180.32)
  const offset=fast?abs(mod(t+8,8)-4):5
  let shutter=.00069*ss(.39,.18,offset)
  if(!shutter)return expose(t,mode)
  if(H>W)resize(H,W)
  const dest=masterTarget
  try{
   for(let j=0;j<3;j++){
    let tex=layers[j];tex.setSize(W,H);masterTarget=tex
    await expose(t+[ -shutter,shutter,0 ][j],mode)
   }
  }finally{masterTarget=dest}
  renderer.setRenderTarget(dest);renderer.render(accum,pcam)
 }
}
