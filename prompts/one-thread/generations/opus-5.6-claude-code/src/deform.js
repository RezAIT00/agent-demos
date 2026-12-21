// How each form lives: small movements applied on the GPU, in the group's own space (pre) or in the world (post).
const GLSL_DEFORM = `
void predeform(int kind,inout vec3 p,inout vec3 n,vec4 e,vec4 f,float m,int i){
  if(kind==2){
    if(f.w>1.5){ // manta: the wing is one long travelling curl from shoulder to tip (f = beat angle, amplitude, -, 2)
      vec3 d=p-e.xyz; float s=abs(d.x),sg=d.x<0.?-1.:1.,k=f.y*sin(f.x-s*1.15)+.16,a=k*s; vec2 o=abs(k)<.02?vec2(s,.5*k*s*s):vec2(sin(a)/k,(1.-cos(a))/k); vec2 up=vec2(-sin(a),cos(a)); p=e.xyz+vec3(sg*(o.x+up.x*d.y),o.y+up.y*d.y,d.z-.10*s*s*sin(f.x-1.2)*f.y); n=vec3(n.x*cos(a)-sg*n.y*sin(a),sg*n.x*sin(a)+n.y*cos(a),n.z);
      if(d.z<-.7){float q=-d.z-.7; float ks=smoothstep(.45,.06,s); p.x+=.10*q*sin(f.x*.5-q*2.)*ks; p.y+=.12*q*sin(f.x*.7-q*1.6)*ks;} }
    else if(f.w>.5){ // fish: a wave down the body, growing towards the tail
      vec3 d=p-e.xyz; float q=clamp(.5-d.z/f.y,0.,1.4); p.x+=f.y*.115*q*q*sin(f.x-q*4.2)+f.y*.018*sin(f.x+1.); } }
  if(kind==0){ if(f.w>0.){ // train feather: e = root xyz + phase, f = side axis + amount
      vec3 d=p-e.xyz; float s=length(d)/3.4; p+=f.xyz*(f.w*(sin(uT*TAU*7.+e.w+s*5.)*.011+sin(uT*TAU*1.6+e.w*.37-s*2.5)*.022)*s*s); p.z+=s*s*.03*sin(uT*TAU*.8+e.w*.5+s*3.)*f.w; } }
}
void postdeform(int kind,inout vec3 p,inout vec3 n,float m,int i){
  if(kind==0&&i<2600&&uF[2].w>0.){ float x=float(i)/2600.; float k=smoothstep(0.,1.,clamp(uF[2].w*1.7-x*.7,0.,1.)); vec3 e=uF[2].xyz,b=vec3(2.5,.3,.1); vec3 q=mix(e,b,x); q+=vec3(-.5,-1.1,.55)*4.*x*(1.-x)*(1.-.6*uF[3].x); q+=vec3(sin(x*17.-uT*7.),cos(x*13.-uT*6.),sin(x*11.+uT*5.))*.07*sin(PI*min(x*1.4+.08,1.)); vec3 cu=vec3(cos(x*60.),sin(x*60.),0.)*.10*smoothstep(.16,.0,x)*(1.-uF[3].x); p=mix(p,q+cu,k); }
  if(kind==1&&m>0.){ float h=max(p.y,0.); vec2 w=vec2(sin(uT*3.1+p.z*.9+p.x*.6),sin(uT*2.3+p.x*1.1-p.z*.5)); p.xz+=m*h*h*.075*w+m*h*h*uF[6].xy*exp(-dot(p.xz-uF[6].zw,p.xz-uF[6].zw)*.35)*sign(vec2(p.x-uF[6].z,1.)); }
  if(kind==2&&m>0.&&m<.62){ float k=m<.5?m*2.:max(0.,1.-(m-.5)*9.); vec2 w=vec2(sin(uT*1.5+p.z*.8+p.x*.5),sin(uT*1.2+p.x*.9)); p.xz+=k*w*.16; p.y-=k*.02*dot(w,w); }
}
`;
