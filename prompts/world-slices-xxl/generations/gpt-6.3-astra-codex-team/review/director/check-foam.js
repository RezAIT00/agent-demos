function shaderGeometry(d,source){
 if(source.includes('p.x*2.9+tm*2.-p.y*.94')){
  d.pad=.114
  d.displace=(p,j,t)=>{p.y+=.053*sin(p.x*2.9+t*2-p.z*.94)+.061*sin(p.x*6.3-p.z*3+t*4)}
  return 'rim-foam'
 }
