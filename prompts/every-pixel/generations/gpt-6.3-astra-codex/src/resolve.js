// Preserve scene radiance for a lens scatter pyramid. Designated film exposures are resolved before a nested exposure is inserted.
const scatter=target(Math.ceil(K/2),Math.ceil(N/2),false,true);
scatter.texture.generateMipmaps=true;
scatter.texture.minFilter=T.LinearMipmapLinearFilter;
const bright=make(quad,`varying vec2 tx;uniform sampler2D img;
 void main(){
  vec4 c=texture(img,tx);vec3 a=max(c.rgb-.394,0.);
  gl_FragColor=vec4(a*smoothstep(.33,1.55,max(c.g,max(c.r,c.b))),1.);
 }`,{img:u(rt.texture)});
const fx=make(quad,`
 varying vec2 tx;uniform sampler2D img,zbuf,shine;uniform float sceneId,nearPlane,scaleY;uniform vec2 size;uniform float grainT;
 vec3 sampleShine(float level){
   vec2 d=vec2(.69,.369)*exp2(level)*2./size;
   vec2 e=vec2(-.369,.69)*exp2(level)*2./size;
   return .25*(textureLod(shine,tx+d,level).rgb+textureLod(shine,tx-d,level).rgb+textureLod(shine,tx+e,level).rgb+textureLod(shine,tx-e,level).rgb);
 }
 float z(vec2 p){return nearPlane/(1.+nearPlane/850.-texture(zbuf,p).r);}
 vec3 aces(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
 void main(){
 vec4 rgba=texture(img,tx);if(rgba.a<.5){gl_FragColor=vec4(rgba.rgb,1.);return;}
 vec3 c=rgba.rgb;float d=z(tx);
 float obscurance=0.;vec3 bloom=vec3(0.);
 float rot=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318;
 vec2 dd=1./size;
 float focal=size.y*scaleY;
 vec3 ray=vec3((tx-.5)*size/focal,-1.);
 vec3 P=ray*d;
 float dl=z(tx-vec2(dd.x,0.)),dr=z(tx+vec2(dd.x,0.)),du=z(tx+vec2(0.,dd.y)),db=z(tx-vec2(0.,dd.y));
 vec3 U=abs(dl-d)<abs(dr-d)?P-(ray-vec3(1./focal,0.,0.))*dl:(ray+vec3(1./focal,0.,0.))*dr-P;
 vec3 V=abs(db-d)<abs(du-d)?P-(ray-vec3(0.,1./focal,0.))*db:(ray+vec3(0.,1./focal,0.))*du-P;
 vec3 n=normalize(cross(U,V));
 float rad=clamp(focal*.198/(d+.09),6.,98.);
 if(d<96.){
 for(int i=0;i<${offline?23:9};i++){
  float fi=(float(i)+.57)/${offline?'23.':'9.'},a=float(i)*2.39996+rot;
  vec2 off=round(vec2(cos(a),sin(a))*(1.62+rad*fi*fi));
  float depth=z(tx+off*dd);
  vec3 delta=(ray+vec3(off/focal,0.))*depth-P;
  float l=length(delta);
  obscurance+=max(0.,dot(delta,n)/max(l,.00001)-.097)*(1.-smoothstep(.032,.151+.021*d,l));
 }
 c*=exp(-2.68*obscurance/${offline?'23.':'9.'}*(.72*(1.-smoothstep(4.,14.,d))+.28*(1.-smoothstep(11.,56.,d))));
 }
 float s=log2(size.y/1350.);
 bloom=.28*sampleShine(1.19+s)+.31*sampleShine(2.61+s)+.26*sampleShine(4.01+s)+.15*sampleShine(5.52+s);
 float level=sceneId==5.?.167:sceneId==1.?.112:.042;
 if(rgba.a<1.5)c+=bloom*level;
 else c=rgba.rgb;
 c=aces(c);
 gl_FragColor=vec4(c,1.);
 }`,{img:u(rt.texture),zbuf:u(rt.depthTexture),size:u(new T.Vector2(K,N)),grainT:u(0),shine:u(scatter.texture),sceneId:u(0),nearPlane:u(.009),scaleY:u(.952)});
