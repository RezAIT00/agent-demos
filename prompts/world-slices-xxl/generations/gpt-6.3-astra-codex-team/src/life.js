;const {person,figure}=(()=>{
  // A closed loft, stroke and patch writer. Keep only typed, indexed geometry on the scene.
  const sides=[-1,1], tau=Math.PI*2
  const tone=(c,k)=>new T.Color(c).multiplyScalar(k)
  const dye=(c,d,k)=>new T.Color(c).lerp(new T.Color(d),k)
  function surface(){
    let points=[],colours=[],triangles=[]
    function vertex(x,y,z,c){
      points.push(x,y,z)
      if(Array.isArray(c))colours.push(...c)
      else (c.isColor?c:new T.Color(c)).toArray(colours,colours.length)
    }
    function patch(n,m,sample,closed=false,reverse=false){
      let base=points.length/3, stride=closed?n:n+1
      for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
        vertex(...sample(i/n,j/m,i,j))
        if(i<n&&j<m){
          const a=base+i+j*stride,b=i===stride-1?a-i:a+1
          if(reverse)triangles.push(a,a+stride,b,b,a+stride,b+stride)
          else triangles.push(a,b,a+stride,b,b+stride,a+stride)
        }
      }
    }
    // Rows ascend from hem to crown, [height, horizontal semiaxes, centre x/z, colour].
    function loft(c,n,rows,adjust){
      patch(n,rows.length-1,(u,v,i,j)=>{
        let [y,w,d,x=0,z=0,tint=c]=rows[j],s=sin(tau*u),h=cos(tau*u)
        const p=[x+w*s,y,z+d*h,tint]
        if(adjust)adjust(p,s,h,j,i,u)
        return p
      },true)
    }
    function oval(c,x,y,z,w,h,d,n=9,m=6,adjust){
      patch(n,m,(u,v,i,j)=>{
        let a=tau*u,b=PI*(v-.5),rr=max(.002,cos(b)),s=sin(a),k=cos(a)
        let p=[x+w*rr*s,y+h*sin(b),z+d*rr*k,c]
        if(adjust)adjust(p,s,k,j,i,u)
        return p
      },true)
    }
    function line(c,pts,r,n=5){
      const path=pts.map(p=>V(...p)),q=V(),a=V(),b=V()
      let prev=-1
      patch(n,path.length-1,(u,v,i,j)=>{
        if(j!==prev){
          q.subVectors(path[min(j+1,path.length-1)],path[max(0,j-1)]).normalize()
          if(!j)a.copy(abs(q.z)>.93?X:Z)
          b.crossVectors(q,a).normalize()
          a.crossVectors(b,q).normalize()
          prev=j
        }
        let rr=Array.isArray(r)?r[j]:r
        const p=path[j].clone().addScaledVector(a,rr*cos(tau*u)).addScaledVector(b,rr*sin(tau*u))
        return [p.x,p.y,p.z,c]
      },true)
    }
    function finish(){return geo(points,triangles,colours)}
    return {points,triangles,colours,loft,oval,patch,line,finish}
  }

  // One articulated instance per bystander. colour carries bone, fabric index and tone.
  // Both resolutions share the same skeleton, complexion, hairstyle, gait and ground contact.
  function wardrobe(){
    let s=surface(),{loft,oval,patch}=s
    for(let fine of [false,true]){
      const n=fine?8:4,m=fine?5:3
      const chest=[0,1,1],skin=[1,0,1],hair=[1,3,1],denim=[0,2,1]
      loft(chest,n,fine?[
        [.871,.198,.146,0,0,[0,1,.62]],[.892,.198,.146],[1.087,.162,.113],
        [1.294,.197,.136,0,.006],[1.416,.209,.116,0,-.005],
        [1.455,.158,.085],[1.489,.056,.059,0,0,[0,1,.7]]
      ]:[[.824,.194,.139],[1.398,.237,.143],[1.491,.059,.059]])
      if(fine)loft(denim,6,[[.814,.096,.064],[.879,.168,.122],[.92,.158,.114]])
      loft(skin,n,fine?[
        [1.44,.053,.049],[1.518,.052,.054,0,.012,[1,0,.63]],
        [1.524,.04,.057,0,.048],[1.555,.069,.085,0,.021],
        [1.62,.079,.095,0,.018],[1.69,.077,.091,0,.014]
      ]:[[1.448,.049,.048],[1.615,.097,.115,0,.018],[1.705,.08,.089]])
      loft(hair,n,fine?[
        [1.606,.083,.104,0,.008],[1.681,.091,.109,0,.016],
        [1.728,.074,.085,0,.013],[1.75,.012,.014,-.011,.012]
      ]:[[1.637,.107,.128,0,.011],[1.755,.046,.049]],
        (p,x,z,j)=>{if(!j){p[1]+=.069*z+.009*x;p[2]-=.006;if(z<.01)p[3]=[1,4,.87]}})
      if(fine){
        loft(skin,4,[[1.586,.011,.012,0,.104],[1.598,.014,.019,0,.109],[1.635,.006,.009,0,.101]])
        for(let k of sides){
          oval([1,3,.47],k*.033,1.626,.101,.015,.005,.006,4,2)
          oval([1,0,.88],k*.079,1.596,.011,.011,.026,.014,3,2)
        }
        oval([1,0,.42],0,1.565,.108,.023,.004,.003,4,2)
        loft([0,1,.65],6,[[1.453,.107,.091],[1.496,.057,.059]])
        // The placket and stripe sit on the chest.
        patch(1,3,(_,v,i,j)=>[(i-.5)*.015,[1.205,1.295,1.4,1.455][j],[.134,.149,.114,.089][j],[0,5,.77]])
      }
      for(let k of sides){
        const a=k*.193,e=k*.221,f=k*.096
        const upper=[k*2,1,.94],lower=[k*3,6,1],hip=[k*4,2,.92],ankle=[k*5,7,.93],shoe=[k*6,8,.62]
        loft(upper,m,fine?[[1.11,.05,.056,e,-.018],[1.152,.058,.06,e,-.017],[1.355,.071,.073,a],[1.418,.06,.063,a],[1.451,.012,.018,a*.88]]
          :[[1.089,.071,.073,e,-.017],[1.424,.085,.083,a]],
          (p,s,h,j)=>{if(!j&&fine)p[3]=[k*2,1,.62]})
        loft(lower,m,fine?[[.709,.012,.021,e,.014,[k*3,0,.7]],[.766,.023,.046,e,.011,[k*3,0,1]],[.836,.025,.032,e,.007,[k*3,0,1]],[.842,.033,.039,e,.007],[1.019,.045,.05,e,-.015],[1.11,.05,.056,e,-.018]]
          :[[.723,.038,.043,e,.012],[1.136,.062,.059,e,-.017]])
        if(fine)loft([k*3,0,.96],3,[[.753,.008,.007,e-.021*k,.055],[.785,.015,.014,e-.014*k,.048],[.815,.012,.013,e,.031]])
        loft(hip,m,fine?[[.49,.062,.068,f],[.74,.082,.096,f*.92],[.926,.085,.104,f*.88]]
          :[[.45,.067,.07,f],[.895,.098,.11,f*.91]])
        loft(ankle,m,fine?[[.076,.053,.054,f],[.31,.066,.076,f,-.012],[.49,.062,.068,f]]
          :[[.061,.051,.05,f],[.52,.069,.076,f]])
        loft(shoe,fine?6:3,fine?[[.001,.056,.132,f,.047,[k*6,8,.44]],[.059,.061,.129,f,.043],[.109,.049,.058,f,-.009],[.11,.002,.002,f]]
          :[[.001,.071,.15,f,.051],[.099,.06,.078,f]],(p,s,h,j)=>{
            if(j<2&&fine)p[2]+=.069*h*(1-abs(h))
          })
      }
      // On trousers the wrap collapses inside the body, on a long garment it spreads into folds.
      loft([7,9,1],fine?10:4,fine?[[.104,.256,.233,0,0,[7,10,1]],[.137,.258,.235,0,0,[7,10,1]],[.156,.258,.231],[.865,.211,.156],[1.045,.169,.126]]
        :[[.112,.29,.271],[1.04,.202,.145]],
        (p,s,h,j,i)=>{let f=(i&1)?1.05:.966;p[0]*=f;p[2]*=f})
      if(fine)patch(2,5,(u,v,i,j)=>{
        const x=[-.131,-.097,-.025,.047,.1,.139][j]+(u-.5)*.119
        const h=[1.012,1.113,1.223,1.302,1.39,1.451][j]
        return [x,h,[.134,.122,.144,.158,.127,.097][j]*sqrt(max(.08,1-(x/.215)**2))+.012,[8,i===2?10:9,1]]
      })
      if(fine){
        for(let side of sides)patch(1,1,(u,v)=>[(u-.5)*.075,1.28+v*.142,.373-.032*v+.005*side,[9,11,side>0?.76:1]],false,side<0)
      }
      if(!fine)s.split=s.triangles.length
    }
    const g=s.finish()
    g.userData.split=s.split
    g.boundingBox=new T.Box3(V(-.67,0,-.5),V(.67,1.94,.56))
    g.boundingSphere=new T.Sphere(V(0,.93,0),1.21)
    return g
  }

  const gait=`
  uniform float personTime;
  attribute vec4 complexion,topDye,legDye,hairDye;
  mat2 swivel(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void bend(inout vec2 p,inout vec2 n,vec2 pivot,float angle){
    mat2 R=swivel(angle);
    p=R*(p-pivot)+pivot;n=R*n;
  }
  void inhabit(inout vec3 pos,inout vec3 norm,inout vec3 paint){
    float id=abs(paint.r),k=sign(paint.r),c=paint.g,style=topDye.a;
    float phase=legDye.a,pose=hairDye.a,speed=complexion.a;
    float seed=phase*6.2831853;
    float sec=personTime*(.83+.4*fract(phase*33.7)),breathe=sin(sec*1.85+seed);
    float walk=step(.02,speed),cycle=fract(personTime*speed/1.23+phase);
    float hand=fract(13.83*phase)<.48?-1.:1.;
    float chat=smoothstep(-.41,.64,sin(seed+sec*1.35));
    float adjust=pose==6.&&walk<.5?smoothstep(-.54,.22,sin(seed+.95*sec)):0.;
    bool wrap=style>1.5&&style<3.5, coat=style>3.5, warm=style>.5&&style<1.5;
    vec3 hue=complexion.rgb;
    if(c==1.||c==5.||(c==6.&&coat))hue=topDye.rgb;
    if(c==2.||(c==7.&&!warm))hue=legDye.rgb;
    if(c==3.||c==4.)hue=hairDye.rgb;
    if(c==8.)hue=mix(vec3(.04,.027,.032),vec3(.91,.85,.76),step(.69,fract(phase*12.)));
    if(c==9.)hue=style==3.?topDye.rgb:legDye.rgb;
    if(c==10.)hue=style==3.?vec3(.96,.49,.08):topDye.rgb;
    float tint=paint.b;
    if(c==4.)pos.y-=(wrap?.098:.045)*step(.45,fract(phase*8.));
    if(c==11.)hue=vec3(.026,.037,.049);
    if(c==5.&&fract(phase*8.)>.4)tint=.95;
    paint=hue*tint;
    float t=fract(cycle+(k>0.?.5:0.)),u=clamp((t-.605)/.395,0.,1.);
    float reach=smoothstep(0.,1.,u);
    float swing=sin(u*3.14159265);
    float shift=sin(seed+sec*.88),heel=cos(cycle*12.566371);
    float sway=mix(.024*shift-.019*adjust*hand,.022*sin(cycle*6.2831853),walk);
    float rise=mix(.002*breathe,-.019-.021*heel,walk);
    if(id==1.){
      float glance=.44*sin(.54*sec+seed)+.13*sin(1.72*sec+seed);
      float nod=.061*shift+(pose==2.?.245:0.);
      if(pose==4.)glance+=.24*hand*chat;
      if(pose==5.)nod+=.085*sin(3.9*sec)*chat;
      bend(pos.yz,norm.yz,vec2(1.505,.015),nod);
      bend(pos.xz,norm.xz,vec2(0.,.015),glance);
    }else if(id==2.||id==3.){
      float fwd=-.135-.105*sin(seed+.87*sec+k);
      float flex=-.285-.148*sin(seed*2.+sec+k);
      float abduct=k*(.071+.052*shift);
      if(pose==1.&&k==hand){fwd=-.235;flex=.25;abduct=1.04*k;}
      if(pose==2.){fwd=-.55;flex=-1.64+.036*breathe;abduct=0.;}
      if(pose==3.&&k==hand){fwd=.28;flex=-.75;abduct=.53*k;}
      if(pose==4.&&k==hand){fwd=-.22-1.11*chat;flex=-.41+.23*chat;abduct=.19*k;}
      if(pose==5.&&k==hand){fwd=-.12-.28*chat;flex=-.57-.96*chat-.25*breathe;abduct=.24*k;}
      if(pose==6.)fwd+=.16*k*hand*adjust;
      fwd=mix(fwd,.378*cos(t*6.2831853-.26),walk);
      flex=mix(flex,-.31+.18*cos(t*6.2831853),walk);
      abduct=mix(abduct,k*.057,walk);
      float bendWeight=abs(pos.y-1.11)<.001?.5:(id==3.?1.:0.);
      if(bendWeight>0.){
        if(pose==1.&&k==hand&&walk<.5)bend(pos.xy,norm.xy,vec2(k*.221,1.11),k*bendWeight*(1.87+.19*sin(sec*4.)));
        if(pose==2.&&walk<.5)bend(pos.xy,norm.xy,vec2(k*.221,1.11),-k*.545*bendWeight);
        bend(pos.yz,norm.yz,vec2(1.11,-.018),flex*bendWeight);
        if(pose==3.&&k==hand&&walk<.5)bend(pos.xy,norm.xy,vec2(k*.221,1.11),-k*1.23*bendWeight);
      }
      bend(pos.yz,norm.yz,vec2(1.41,0.),fwd);
      bend(pos.xy,norm.xy,vec2(k*.193,1.41),abduct);
    }else if(id>=4.&&id<=6.){
      float back=k*(fract(phase*4.627)-.5)*.39;
      if(pose==6.)back=k==hand?(adjust-.5)*.26:0.;
      float stepZ=mix(back,.349-1.23*t+1.23*reach,walk);
      float footAngle=walk*(-.147*(1.-smoothstep(0.,.12,t))+.55*smoothstep(.43,.62,t)*(1.-smoothstep(.65,.96,t))-.147*smoothstep(.91,1.,t));
      float lift=walk*.086*swing+sin(abs(footAngle))*(footAngle>0.?.169:.074);
      if(pose==6.&&k==hand)lift+=.22*adjust*(1.-adjust);
      float a=.84+rise-lift;
      float mid=sqrt(max(.00015,.424*.424-.25*(a*a+stepZ*stepZ)))*mix(.32,1.,walk);
      vec2 knee=vec2(.5*(1.+rise+lift)+mid*stepZ/.84,.5*stepZ+mid);
      if(id==6.){
        bend(pos.yz,norm.yz,vec2(0.,0.),footAngle);
        pos.yz+=vec2(lift,stepZ);
      }else if(abs(pos.y-.49)<.001){
        vec2 axis=normalize(vec2(a,-stepZ));
        pos.yz=knee+vec2(-axis.y,axis.x)*pos.z;
        norm.yz=mat2(axis,vec2(-axis.y,axis.x))*norm.yz;
      }else{
        vec2 ends=id==4.?vec2(.92+rise,0.):knee;
        vec2 base=id==4.?knee:vec2(.08+lift,stepZ);
        float y0=id==4.?.49:.08;
        float f=(pos.y-y0)/(id==4.?.43:.41);
        vec2 v=ends-base;
        pos.yz=mix(base,ends,f)+vec2(-v.y,v.x)*pos.z/max(.01,length(v));
        norm.yz=mat2(v,vec2(-v.y,v.x))*norm.yz/max(.01,length(v));
      }
    }else if(id==7.){
      if(!wrap){pos=vec3(0.,1.,0.);return;}
      float fold=clamp((.96-pos.y)/.84,0.,1.);
      if(style==2.)pos.y+=.35*fold*fract(phase*12.);
      pos.z*=1.+.85*fold*abs(cos(cycle*6.283185))*walk;
      pos.z+=fold*(.019*shift+.027*walk);
    }else if(id==8.&&style!=3.){pos=vec3(0.,1.,0.);return;}
    else if(id==9.){
      if(pose!=2.||walk>.5){pos=vec3(0.,1.,0.);return;}
      pos.y-=.008*breathe;
    }
    if(id<4.||id>6.){
      pos.y+=rise+.004*breathe*smoothstep(1.04,1.47,pos.y);
      if(id==0.)pos.z*=1.+.024*breathe;
    }
    float planted=clamp(1.-pos.y/.855,0.,1.);
    if(id>=4.&&id<=6.){
      pos.x+=k*planted*(.079*fract(97.*phase)-.017)*(1.-walk);
      paint*=mix(.46,1.,smoothstep(0.,.108,pos.y));
    }
    pos.x+=sway*(1.-planted);
    pos.z+=adjust*.13*(1.-planted);
    pos.z+=.054*(fract(79.1*phase)-.5)*smoothstep(.93,1.57,pos.y);
  }`
  let pattern,clothShader
  function crowdMaterial(){
    if(clothShader)return clothShader
    const original=mat('base')
    // Use the world lighting unchanged. Inject the pose before the instance transform.
    const vs=original.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{([\s\S]*)/,(_,body)=>
      gait+'\nvoid main(){vec3 ciPos=position,ciNor=normal,ciCol=color;inhabit(ciPos,ciNor,ciCol);\n'+
      body.replace(/\bposition\b/g,'ciPos').replace(/\bnormal\b/g,'ciNor').replace(/\bcolor\b/g,'ciCol'))
    let shared={...original.uniforms,personTime:uniforms.tm,crowdDepth:{value:0}}
    const samplers=[],fallback=new T.DepthTexture(1,1);fallback.compareFunction=T.LessEqualCompare;fallback.needsUpdate=true
    for(const [key,value] of Object.entries(original.uniforms)){
      if(value.value?.isTexture){
        shared[key]={value:value.value}
        samplers.push([shared[key],value])
      }
    }
    const fs=original.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, 'uniform float crowdDepth;void main(){if(crowdDepth>.5){gl_FragColor=vec4(1.);return;}')
    clothShader=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:shared,
      vertexColors:true,side:original.side,defines:{...original.defines}})
    // Retain the same deformation in the depth pass. Never sample the active depth attachment.
    clothShader.allowOverride=false
    clothShader.onBeforeRender=(r)=>{
      const target=r.getRenderTarget()
      shared.crowdDepth.value=target?.depthTexture===original.uniforms.mapS.value?1:0
      for(let [to,from] of samplers)to.value=target&&(from.value===target.depthTexture||from.value===target.texture)?fallback:from.value
    }
    return clothShader
  }
  const crowds=new WeakMap(),cm=new T.Matrix4,cp=V(),cs=V(),cc=new T.Color
  const dyes=['complexion','topDye','legDye','hairDye']
  function crowdAt(parent,x,z){
    if(!pattern)pattern=wardrobe()
    let patches=crowds.get(parent)
    if(!patches)crowds.set(parent,patches=new Map)
    const key=Math.round(x/174)+','+Math.round(z/174)
    let m=patches.get(key)
    if(!m){
      let g=new T.BufferGeometry()
      for(let [k,v] of Object.entries(pattern.attributes))g.setAttribute(k,v)
      g.setIndex(pattern.index)
      g.boundingSphere=pattern.boundingSphere
      g.boundingBox=pattern.boundingBox
      m=new T.InstancedMesh(g,crowdMaterial(),4)
      m.name='Pedestrians'
      for(let k of dyes)g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(16),4))
      m.count=0
      m.onBeforeRender=()=>{
        const bounds=m.boundingSphere
        if(!bounds)return
        cp.copy(bounds.center).applyMatrix4(m.matrixWorld)
        const near=cp.distanceTo(cam.position)-bounds.radius*m.matrixWorld.getMaxScaleOnAxis()<102
        g.setDrawRange(near?pattern.userData.split:0,near?pattern.index.count-pattern.userData.split:pattern.userData.split)
      }
      patches.set(key,m)
      parent.add(m)
    }else if(m.count===m.instanceMatrix.count){
      function expand(a){
        const data=new Float32Array(a.array.length*2)
        data.set(a.array)
        return new T.InstancedBufferAttribute(data,a.itemSize)
      }
      m.instanceMatrix=expand(m.instanceMatrix)
      for(let k of dyes)m.geometry.setAttribute(k,expand(m.geometry.getAttribute(k)))
    }
    return m
  }
  const coats=[0x635659,0x234c78,0xf3d699,0x255c47,0xd34131,0x4e8daa,0xb8423b,0x253049,0xe1ac4b,0x256b6f,0xf5ead7,0x865f61,0xf9f1df,0x314346]
  const brights=[0x206a8c,0xc62957,0x129884,0xd2272e,0x6a3481,0x205daf,0xe67f1f,0xdab527,0x4d9175,0x195e61,0xdfe4ee,0x962658,0x77ab98]
  const trousers=[0x17314a,0x6c5349,0x243443,0x325278,0x253236,0x886745,0x58495c,0x343139,0xbfa57b,0x416a92]
  const complexions=[0xf0bd97,0xe1a079,0xd89670,0xc98259,0xb36b42,0x985533,0x7c4732,0x683824,0x4d2c20]
  const locks=[0x251820,0x18151d,0x39241b,0x271f20,0x211615,0x463026,0x343035,0x634038,0xb78c5e,0x98847b]
  function country(parent){
    for(let g=parent;g;g=g.parent){
      let i=faces.indexOf(g)
      if(i>=0)return i
    }
    return -1
  }
  function identity(x,y,z,i,parent){
    let id=Math.imul(Math.round(x*1317),374761393)^Math.imul(Math.round(y*1021),16807)^Math.round(z*5173)^Math.imul(i+8,286293355)
    for(let g=parent;g&&g!==faces[i];g=g.parent){
      const v=g.position
      id^=Math.imul(Math.round(v.x*1117+v.y*509+v.z*2971),237607)
    }
    return id
  }
  function person(parent,x,y,z,scale=1,shirt,skin,yaw=0,opts={}){
    const m=crowdAt(parent,x,z),index=m.count++,region=country(parent)
    const key=opts.seed??(identity(x,y,z,region,parent)^Math.imul(index,257))
    const d=n=>hash(key,n),sample=(a,n)=>a[floor(d(n)*a.length)]
    const south=[1,3,5,7,10,12,13].includes(region),cold=[2,9,15].includes(region)
    const style=opts.style??(cold?'coat':region===5&&d(2)<.35?'sari':d(2)<.114?'skirt':d(4)<(region===3?.66:.16)?'shorts':'pants')
    const outfit=max(0,['pants','shorts','skirt','sari','coat'].indexOf(style))
    const u=d(3)
    const pose=opts.pose??(u<.052?'wave':u<.152?'phone':u<.275?'hip':u<.381?'point':u<.54?'talk':u<.719?'shift':'idle')
    const act=max(0,['idle','wave','phone','hip','point','talk','shift'].indexOf(pose))
    const phase=opts.phase??d(5)
    let tint=skin??complexions[floor(d(6)*(region===7?4:south?6:8))+(region===7?5:south?2:0)]
    const colors=[tint,shirt??sample(south?brights:coats,7),opts.pants??sample(outfit===2?brights:trousers,8),opts.hair??locks[floor(d(9)*(south?7:10))]]
    const params=[opts.walk===true?1.2:opts.walk||0,outfit,phase,act]
    for(let j=0;j<4;j++){
      cc.set(colors[j])
      m.geometry.getAttribute(dyes[j]).setXYZW(index,cc.r,cc.g,cc.b,params[j])
    }
    const width=.83+d(10)*.33
    cm.makeRotationY(yaw)
    cm.scale(cs.set(scale*width,scale,scale*(.92+.19*d(11))))
    cm.setPosition(x,y,z)
    m.setMatrixAt(index,cm)
    m.boundingSphere=null;m.boundingBox=null
    return m
  }



  function portraitMesh(head,skin,hair,style,opts,d){
    let s=surface(),{loft,oval,patch,line}=s
    const shade=tone(skin,.72),warm=dye(skin,0xc95547,.13),lip=dye(skin,0x963831,.44)
    const wide=.934+.139*d(20),jaw=.82+.27*d(21),chin=.93+.085*d(22)
    const cheek=tone(warm,1.02),brow=dye(hair,shade,.17)
    const eyeX=.031+.003*(d(23)-.5),smile=opts.smile??d(24)
    const nose=.85+.31*d(25),arch=.016+d(32)*.005
    // The chin, jaw corner, zygoma, orbit and temples share the same surface.
    const skull=[
      [-.116*chin,.00005,.00005,0,.05,shade],[-.109,.031*jaw,.038,0,.037],
      [-.098,.045*jaw,.053,0,.029],[-.084,.057*jaw,.071,0,.014],
      [-.068,.065*jaw,.079,0,.009],[-.048,.069,.087,0,.002],
      [-.041,.071,.09,0,-.001],[-.038,.071,.09,0,-.001],
      [-.034,.072,.091,0,-.002],[-.03,.073,.092,0,-.003],[-.026,.074,.092,0,-.003],
      [-.016,.077,.095,0,-.007,cheek],[-.006,.077,.096,0,-.009],
      [.002,.076,.096,0,-.011],[.012,.076,.097,0,-.01],[.019,.076,.098,0,-.009],
      [.031,.076,.099,0,-.01],[.057,.074,.097,0,-.012],
      [.082,.069,.088,0,-.014],[.104,.053,.059,0,-.013],
      [.117,.031,.036,0,-.015],[.121,.002,.002,0,-.016]
    ]
    const bridge=[0,0,0,0,0,0,.001,.009,.017,.022,.021,.015,.01,.007,.003,.001]
    loft(skin,56,skull,(p,a,h,j,i,u)=>{
      // Concentrate samples along the midline and blend the bridge directly into the cheeks.
      if(h>0){
        let a0=atan2(a,h)
        a0*=.49+.51*abs(a)
        p[0]=skull[j][1]*sin(a0);h=cos(a0);p[2]=skull[j][4]+h*skull[j][2]
      }
      p[0]*=wide
      if(h>0){
        let x=abs(p[0]),y=p[1]
        p[2]+=(pow(h,.70)-h)*skull[j][2]
        let orbital=exp(-((x-eyeX)**2)/.00016-((y-.002)**2)/.00008)
        let apple=exp(-((x-.036)**2)/.00037-((y+.021)**2)/.00028)
        let ridge=exp(-((x-.031)**2)/.00034-((y-.018)**2)/.00005)
        let freckle=.99+.02*d(120+i+56*j)
        p[2]+=.0045*apple+.002*ridge-.003*orbital
        let a=exp(-((x/(nose*.0105))**2))
        p[2]+=(bridge[j]??0)*a*nose
        p[2]+=.009*exp(-((x-.0115*nose)**2)/.000023-((y+.035)**2)/.000024)
        let mask=1-.28*orbital-(y<-.037&&y>-.043?.24*a:0)
        p[3]=dye(p[3],warm,.9*apple+.75*a*(j===8||j===9)).multiplyScalar(mask*freckle)
      }
    })
    for(let k of sides){
      oval(tone(lip,.4),.0095*k*nose,-.038,.096,.003,.0011,.002,7,3)
      const ear=k*.076*wide
      oval(warm,ear,-.02,-.009,.013,.03,.018,10,6,(p,a,b)=>{p[0]+=(p[1]+.02)*.088*k;p[2]-=.144*(p[1]+.02)})
      oval(shade,ear+k*.009,-.022,-.004,.004,.016,.009,8,5)
      line(tone(warm,1.08),[[-.037,.002],[-.018,.005],[-.006,.002],[.002,-.01],[-.014,-.019],[-.028,-.014]].map(([y,z])=>[ear+.011*k,y,z]),[.002,.002,.0024,.003,.0027,.001],5)
      let browPts=[.014,.021,.031,.039,.048,.056].map((x,i)=>{
        const xx=x*wide
        return [xx*k,arch+[0,.002,.004,.0048,.0035,-.002][i],-.008+.098*pow(1-(x/.076)**2,.35)]
      })
      line(brow,browPts,[.0011,.0029,.0032,.0027,.002,.0006],6)
      if(style==='bun'||style==='long')oval(0xe9bf76,ear+.004*k,-.043,.001,.0036,.004,.004,6,3)
    }
    // Lips taper into a recessed, curved seam. Centre of the upper lip has a shallow bow.
    const mouthW=.022+.005*d(26),mouth=(u,v)=>{
      let x=u*2-1,full=1-x*x,dy=.006*(smile-.23)*x*x
      const bow=.003*full*(1+.74*sin(abs(x)*PI*1.7))
      return [x*mouthW,-.065+dy+(v<0?v*.006*full:v*bow),.0895-.005*x*x+full*(.003+.003*sin(PI*abs(v))),v<0?tone(lip,1.23):lip]
    }
    patch(16,6,(u,v)=>mouth(u,2*v-1))
    line(tone(lip,.38),Array.from({length:11},(_,i)=>{const [x,y,z]=mouth(i/10,0);return [x,y,z+.0008]}),.0011,5)
    if(opts.beard){
      for(let k of sides){
        line(hair,[[k*.075*wide,.006,-.001],[k*.069*wide,-.039,.015],[k*.059*jaw,-.071,.036],[k*.042*jaw,-.09,.051],[k*.023,-.1,.064],[0,-.104,.065]],
          [.006,.01,.012,.014,.015,.015],8)
        line(hair,[[.001*k,-.054,.09],[.011*k,-.055,.09],[.02*k,-.058,.087],[.026*k,-.068,.083]],[.003,.005,.004,.001],7)
      }
    }
    // Sweep a scalloped hairline over the cranium and carry the locks around the back.
    if(style!=='bald'){
      const parted=style==='part',long=style==='long',bun=style==='bun'
      const cap=(u,v,offset=0)=>{
        let a=u*tau,p=sin(a),q=cos(a),edge=.061*q-.011+.012*q*q
        edge-=.02*Math.exp(-((abs(q)-.19)**2)/.019)*(q>0?1:0)
        edge+=.002*sin(8*a)+.0018*sin(19*a)+(parted?.035*p*q:0)
        const arc=Math.asin((edge-.016)/.121)*(1-v)+PI*.5*v
        let fullness=1+(parted?.12:.041)*sin(PI*v)+.021*sin(a*16+v*2)
        const w=(.084*wide+offset)*max(.002,cos(arc))*fullness
        return [p*w+(parted?-.012*v:0),.016+(.119+offset)*sin(arc)+(parted?.012:.003)*sin(v*PI),
          -.012+(.112+offset)*q*cos(arc)*fullness,tone(hair,.84+.32*sin(18*a+v*5)+.17*sin(6*a))]
      }
      patch(64,9,(u,v)=>cap(u,v),true)
      patch(64,1,(u,v)=>cap(u,0,(v-1)*.018),true)
      for(let j=0;j<24;j++){
        let a=(j+d(50+j)*.59)/24
        let pts=Array.from({length:7},(_,i)=>cap(a+(parted?.11:.031)*i/6,.006+i*.138,.0003).slice(0,3))
        line(tone(hair,.88+d(80+j)*.69),pts,[.00025,.00061,.00071,.00063,.00062,.00041,.0002],4)
      }
      if(bun){
        oval(hair,0,.067,-.119,.053,.048,.052,13,8)
        for(let i=-2;i<=2;i++)oval(tone(hair,1.24),i*.014,.067,-.126,.013,.05-.0026*i*i,.046-.002*i*i,8,6)
      }
      if(long||parted){
        for(let k of sides)line(hair,[[k*.053,.063,.051],[k*.072,.042,.032],[k*.077,.003,.026],[k*.073,-.036,.022],[k*.078,-.047,.016]],
          [.011,.014,.009,.003,.0007],7)
        if(long)for(let i=-4;i<=4;i++)line(tone(hair,.83+.38*d(42+i)),
          [[i*.016,.04,-.082+.002*i*i],[i*.017,-.038,-.081+.002*i*i],[i*.016,-.107,-.073],
            [i*.014+.004,-.172,-.084],[i*.012+.01,-.21-.023*d(53+i),-.095]],[.023,.023,.021,.014,.001],7)
      }
    }
    const blinkParts=[]
    const iris=opts.eyes??(d(29)>.83?0x597069:0x573524)
    for(let k of sides){
      let at=(u,v)=>{
        let q=2*u-1,x=(eyeX+.0145*q)*k,h=1-q*q
        return [x,.001+.00136*q+h*(v<0?.0044*v:.006*v),.081-.0058*q-.003*q*q+.0035*h*(1-.61*v*v),0xd3bfa9]
      }
      for(let sign of sides)patch(16,4,(u,v)=>{
        let [x,y,z]=at(u,sign),t=2*u-1
        return [x+k*.006*t*v,y+sign*(.009+.002*(1-t*t))*v,z-.007*v-.004*t*v+.0018*sin(v*PI),
          dye(shade,skin,.4+.6*v)]
      },false,k*sign<0)
      let start=s.points.length
      patch(16,6,(u,v)=>at(u,2*v-1),false,k<0)
      for(let v of [-1,1]){
        let pts=Array.from({length:11},(_,i)=>at(i/10,v).slice(0,3))
        line(v>0?tone(warm,.8):warm,pts,[.0007,.002,.002,.002,.002,.002,.002,.002,.002,.0017,.0007],6)
        if(v>0)line(tone(hair,.75),pts.map(([x,y,z])=>[x,y-.0006,z+.0019]),.00105,5)
      }
      let irisStart=s.points.length
      let curved=p=>{p[2]-=.38*(k*p[0]-eyeX)}
      oval(iris,k*eyeX,.0017,.0837,.0057,.0056,.0018,12,6,curved)
      oval(0x160f11,k*eyeX,.0017,.0852,.0032,.0034,.00095,10,4,curved)
      oval(0xfff6e2,k*eyeX-.002,.0039,.086,.00088,.00088,.0005,5,3,curved)
      blinkParts.push({start,irisStart,end:s.points.length,k})
    }
    let g=s.finish(),faceMesh=mesh(head,g,skin),pos=g.attributes.position,orig=pos.array.slice()
    faceMesh.name='Portrait'
    let last=0,lastGlance=0,period=2.98+d(74)*2.41,offset=d(75)*period
    return t=>{
      faceMesh.position.y=.0016*sin(t*1.61+offset)
      let blink=opts.asleep?1:1-ss(.016,.108,abs(mod(t+offset,period)-.12))
      const glance=opts.asleep?0:.0013*(ss(0,.1,mod(t+offset,6.1))-ss(.76,.84,mod(t+offset,6.1)))
      if(last===blink&&lastGlance===glance)return
      last=blink
      lastGlance=glance
      pos.clearUpdateRanges()
      for(const {start,irisStart,end,k} of blinkParts){
        for(let i=start;i<end;i+=3){
          pos.array[i+1]=mix(orig[i+1],-.0008,blink*.955)
          if(i>=irisStart){
            pos.array[i]=orig[i]+glance
            pos.array[i+2]=orig[i+2]-.38*k*glance-.003*blink
          }
        }
        pos.addUpdateRange(start,end-start)
      }
      pos.needsUpdate=true
    }
  }


  function figure(parent,x,y,z,opts={}){
    const root=group(parent,x,y,z),head=group(root,0,1.622,.023)
    root.scale.setScalar(opts.scale??1)
    root.rotation.y=opts.yaw??0
    root.name='Figure'
    const key=opts.seed??identity(x,y,z,country(parent),parent),d=i=>hash(key,i)
    const child=cl((.883-(opts.scale??1))/.384)
    head.scale.setScalar(1+.316*child)
    const skin=opts.skin??complexions[floor(d(11)*7)],hair=opts.hair??locks[floor(d(12)*9)]
    const shirt=opts.shirt??coats[floor(d(10)*coats.length)],pants=opts.pants??trousers[floor(d(13)*trousers.length)]
    const style=opts.hairStyle??['part','crop','bun','crop','long'][floor(d(14)*5)]
    const blink=portraitMesh(head,skin,hair,style,opts,d)
    const shoes=opts.shoes??0x423831,bare=opts.barefoot??(shoes===skin),sole=tone(shoes,.39),shade=tone(skin,.75),warm=dye(skin,0xc3644d,.14)
    const body=surface(),{loft,oval,line,patch}=body
    const piping=opts.trim??tone(shirt,.53),seam=tone(pants,.68)
    const long=opts.longSleeves??[2,9,15].includes(country(parent)),vest=!!opts.sleeveless
    const belt=0x422f24,trim=tone(shirt,1.2)
    const fit=opts.build??(.925+d(15)*.134),armX=.192*fit,hipX=.091*fit
    // Hip y=.92 and shoulder y=1.41 are shared contact landmarks for every rig.
    loft(pants,16,[[.801,.014,.045,0,-.023,seam],[.84,.131,.099,0,-.011],[.884,.178,.126,0,-.011],[.963,.161,.111]],p=>p[0]*=fit)
    if(!vest){
      loft(belt,16,[[.913,.175,.128],[.95,.175,.123]],p=>p[0]*=fit)
      oval(0xa87c4e,0,.929,.128,.025,.014,.004,8,4)
    }
    loft(skin,15,[[1.395,.081,.071],[1.47,.062,.061],[1.524,.051,.055,0,.01,shade],[1.572,.061,.057,0,.013,shade]])
    const bust=[
      [.939,.17,.12,0,0,piping],[.948,.181,.127],[.966,.177,.127],
      [1.007,.184,.126],[1.043,.168,.119],[1.087,.16,.111],
      [1.142,.157,.111],[1.21,.171,.122,0,.001],[1.302,.192,.139,0,.006],
      [1.355,.202,.134,0,.003],[1.408,vest?.184:.225,.115,0,-.008],
      [1.44,vest?.158:.188,.098,0,-.009],[1.469,.108,.08,0,-.002],[1.477,.068,.063]
    ]
    loft(shirt,24,bust,(p,a,b,j,i,u)=>{
      let wrinkle=sin(27*u+.82*j)*.0025+sin(56*u-j*.64)*.002
      p[0]=(p[0]+wrinkle*a)*fit
      p[2]+=wrinkle*b
      if(j<=5)p[1]+=.013*a*sin(3.4*a+j*.87)
      if(vest&&j<4){
        p[1]-=.054*(1-j/4)
        p[0]*=1.07;p[2]*=1.076
      }
      if(j>5&&j<11)p[3]=tone(shirt,.94+.063*sin(34*u+j*.43)+.025*sin(70*u-j*.25))
      if(j===2||j===5)p[3]=tone(shirt,.85+.06*cos(26*u+j))
      if(j===13)p[1]-=.022*max(0,b)
    })
    loft(piping,20,[[1.466,.091,.078],[1.482,.084,.075],[1.485,.064,.066],[1.468,.06,.06]],(p,a,b)=>p[1]-=.025*max(0,b))
    if(!vest){
      // Pick stitching, folded button band and a contrasting pocket welt.
      let rows=bust.slice(2,-1)
      patch(2,rows.length-1,(u,v,i,j)=>[(u-.5)*.021,rows[j][0],rows[j][2]+(rows[j][4]||0)+.004,[piping,shirt,trim][i]])
      for(let j of [1,4,5,7,9]){
        let row=rows[j]
        oval(0xe2d7bf,0,row[0],row[2]+(row[4]||0)+.006,.0046,.0046,.0025,7,4)
      }
      const px=.093*fit
      patch(6,3,(u,v,i,j)=>{
        let xx=px+(u-.5)*.085,zz=(.139+.006*sin(PI*v))*sqrt(1-(xx/(.193*fit))**2)
        return [xx,1.254+v*.089-(j===0?.014*(1-abs(2*u-1)):0),zz+.004,j===3?piping:trim]
      })
      for(const k of sides)patch(3,2,(u,v)=>[k*mix(.011+.056*u,.056+.043*u,v),1.444+v*.029-.057*(1-v)*u,.11-.039*v-.002*u-.011*v*u,v?trim:shirt],false,k<0)
    }else{
      for(let k of sides)line(piping,[[k*.133,1.437,-.069],[k*.141,1.453,-.004],[k*.139,1.428,.069],[k*.144,1.364,.097],[k*.161,1.281,.071]],.007,6)
    }
    // Contiguous ranges let a limb move without rebuilding the mesh or adding draw calls.
    const torsoEnd=body.points.length,parts={},fingers={}
    function piece(k,build){
      let start=body.points.length
      build()
      parts[k]={start,end:body.points.length}
    }
    for(let k of sides){
      piece('u'+k,()=>{
        loft(vest?skin:shirt,12,[
          [-.31,.046,.047,0,0,long?shirt:skin],[-.242,.051,.055,0,0,long?shirt:skin],
          [-.153,.058,.065,0,0,long?shirt:skin],[-.054,.064,.065],
          [.007,.057,.062],[.029,.039,.047,-.009*k],[.041,.012,.014,-.023*k],[.041,.002,.002,-.023*k]],
          p=>{if(long){p[0]*=1.12;p[2]*=1.12}})
        if(!vest&&!long)loft(shirt,12,[[-.187,.054,.065,0,0,piping],[-.17,.065,.074,0,0,piping],[-.164,.066,.075],
          [-.122,.063,.072],[-.046,.069,.077],[.012,.058,.068],[.031,.039,.049,-.013*k],[.044,.006,.007,-.026*k]])
      })
      piece('l'+k,()=>{
        if(long){
          loft(skin,12,[[-.31,.021,.026],[-.267,.026,.032],[-.233,.033,.037]])
          loft(shirt,12,[[-.266,.035,.042,0,0,piping],[-.243,.04,.045,0,0,piping],[-.238,.042,.046],
            [-.223,.048,.056],[-.211,.045,.054],[-.103,.06,.059],[-.072,.059,.063],[0,.052,.054]])
        }else loft(skin,12,[[-.31,.021,.026],[-.267,.026,.032],[-.205,.033,.037],[-.151,.039,.042],[-.089,.048,.049],[-.062,.048,.05],[0,.046,.047]])
      })
      piece('h'+k,()=>{
        loft(warm,12,[[-.058,.01,.029],[-.041,.02,.043],[-.015,.024,.046],[.019,.024,.041],[.033,.023,.035],[.047,.024,.032,0,0,skin]])
        let nail=dye(skin,0xf6c8bc,.47),curl=cl(opts.grip??.21)
        let spans=fingers[k]=[]
        for(let f=0;f<4;f++){
          let l=[.072,.079,.073,.056][f],q=.031-.02*f,splay=(1.5-f)*.006
          let finger=(u)=>[k*(.006-u*u*(.016+.054*curl)), -.034-l*u*(1-u*curl*.75),q+u*splay]
          let pts=[0,.25,.53,.78,.94,1].map(u=>finger(u))
          const start=body.points.length
          line(warm,pts,[.0098,.0094,.009,.0083,.0072,.002],7)
          let [x,y,z]=finger(.87)
          oval(nail,x+.0065*k,y,z,.0025,.0063,.0051,6,3)
          spans.push({start,end:body.points.length,l})
        }
        line(warm,[[0,.023,.024],[-.01*k,.008,.045],[-.019*k,-.017,.056],[-.026*k-.011*k*curl,-.037,.054],[-.028*k-.012*k*curl,-.045,.052]],[.016,.016,.012,.01,.003],8)
      })
      piece('t'+k,()=>{
        loft(pants,12,[[-.438,.06,.067],[-.368,.063,.073],[-.299,.07,.079],[-.238,.073,.083],
          [-.144,.086,.094],[-.056,.094,.111,-.004*k,-.007],[.021,.086,.101,-.005*k,-.01],[.055,.056,.064,-.011*k]],
          (p,a,b,j)=>{if(opts.shorts&&j<3){p[3]=skin;p[0]*=.91;p[2]*=.93}})
        if(opts.shorts)loft(pants,14,[[-.322,.08,.086,0,0,seam],[-.302,.087,.097,0,0,vest?shirt:seam],[-.296,.087,.098],[-.137,.085,.101],[-.044,.092,.112,-.005*k]])
        if(vest&&opts.shorts)line(shirt,[[.086*k,-.31,-.003],[.086*k,-.167,-.006],[.087*k,-.032,-.012]],.008,6)
        line(seam,[[.086*k,0,-.008],[.089*k,-.08,-.006],[.082*k,-.16,.002],[(opts.shorts?.086:.069)*k,-.293,.002]],.0027)
      })
      piece('s'+k,()=>{
        if(opts.shorts)loft(skin,12,[[-.451,.035,.041],[-.424,.044,.051],[-.391,.043,.052],
          [-.328,.04,.048],[-.243,.048,.062,0,-.009],[-.167,.058,.073,0,-.016],[-.112,.06,.067,0,-.012],
          [-.078,.053,.057],[0,.056,.062]])
        else loft(pants,12,[[-.416,.054,.068,0,0,seam],[-.394,.06,.068],
          [-.376,.066,.074],[-.35,.059,.067],[-.33,.058,.064],[-.166,.07,.082,0,-.011],[-.088,.067,.075,0,-.006],[0,.06,.067]],
          (p,a,b,j)=>{if(j<4)p[1]+=.011*a+.005*sin(b*7)})
      })
      piece('f'+k,()=>{
        if(bare){
          loft(skin,14,[[.001,.042,.105,0,.043,shade],[.012,.052,.115,0,.045,warm],
            [.031,.053,.113,0,.044],[.05,.052,.103,0,.039],[.083,.043,.073,0,.016],
            [.111,.041,.045,0,-.005],[.121,.033,.033,0,-.011]],(p,a,b,j)=>{
            p[0]*=.9+.15*b
            if(j>1)p[1]-=max(0,b)*.011
          })
          for(let j=0;j<5;j++){
            let rr=.0127-.00132*j,cx=k*[-.036,-.013,.007,.025,.041][j],cz=.165-j*j*.0012
            oval(warm,cx,rr+.002,cz,rr,rr,.027-.002*j,7,4)
            oval(dye(skin,0xf1bfb0,.36),cx,2*rr+.001,cz+.009,rr*.57,.002,.007,5,3)
          }
          return
        }
        loft(shoes,12,[[0,.047,.117,0,.051,sole],[.006,.056,.131,0,.055,sole],
          [.024,.057,.132,0,.055,0xd5c5af],[.028,.057,.13,0,.055,sole],[.039,.057,.129,0,.055],
          [.065,.055,.12,0,.05],[.078,.052,.094,0,.03],[.101,.049,.066,0,-.002],[.11,.047,.058,0,-.005],[.11,.039,.049,0,-.005,sole]],
          (p,a,b,j)=>{if(b>.4&&j>2)p[1]-=.013*b})
        for(let j=0;j<3;j++)line(0xcfc5b4,[[-.026,.091-j*.007,.045+j*.017],[0,.097-j*.008,.045+j*.017],[.026,.091-j*.007,.045+j*.017]],.0025)
      })
    }


    const g=body.finish(),skinMesh=mesh(root,g,skin,'base'),pos=g.attributes.position,norm=g.attributes.normal
    skinMesh.name='Costume and limbs'
    g.boundingSphere=new T.Sphere(V(0,1.01,0),1.46)
    const rest=pos.array.slice(),baseN=norm.array.slice()
    const mat3=new T.Matrix3(),q=new T.Quaternion(),rollQ=new T.Quaternion(),v=V(),axis=V()
    const pelvis=V(),sideways=V(),forward=V()
    const baseGrip=cl(opts.grip??.21)
    let breath=0,handData
    function balance(){
      for(let i=0;i<torsoEnd;i+=3){
        const chest=cl((rest[i+1]-1.048)*3.6)
        pos.array[i]=rest[i]+pelvis.x
        pos.array[i+1]=rest[i+1]+pelvis.y+chest*breath*.0018
        pos.array[i+2]=rest[i+2]*(1+chest*breath*.019)
      }
      pos.needsUpdate=true
    }
    function pose(part,o,quat,length=1){
      const {start,end}=parts[part]
      mat3.setFromMatrix4(cm.makeRotationFromQuaternion(quat))
      const a=mat3.elements
      for(let j=start;j<end;j+=3){
        let x=rest[j],y=rest[j+1]*length,z=rest[j+2]
        pos.array[j]=o[0]+a[0]*x+a[3]*y+a[6]*z
        pos.array[j+1]=o[1]+a[1]*x+a[4]*y+a[7]*z
        pos.array[j+2]=o[2]+a[2]*x+a[5]*y+a[8]*z
        x=baseN[j];y=baseN[j+1]/length;z=baseN[j+2]
        norm.array[j]=a[0]*x+a[3]*y+a[6]*z
        norm.array[j+1]=a[1]*x+a[4]*y+a[7]*z
        norm.array[j+2]=a[2]*x+a[5]*y+a[8]*z
      }
      pos.needsUpdate=norm.needsUpdate=true
    }
    const upperAxis=V(),upperQ=new T.Quaternion(),bendQ=new T.Quaternion(),point=V()
    const curlSamples=[0,.25,.53,.78,.94,1]
    function joint(upper,lower,a,b,c,upperLength,lowerLength){
      upperAxis.fromArray(a).sub(axis.fromArray(b))
      v.fromArray(b).sub(axis.fromArray(c))
      let len=max(.001,upperAxis.length()/upperLength),len2=max(.001,v.length()/lowerLength)
      upperQ.setFromUnitVectors(Y,upperAxis.normalize())
      q.setFromUnitVectors(upperAxis,v.normalize()).multiply(upperQ)
      pose(upper,a,upperQ,len)
      pose(lower,b,q,len2)
      // Both contours follow the angle bisector. Welding the rims keeps knees and
      // elbows closed when a hand reaches above the head or a passenger sits.
      bendQ.copy(upperQ).slerp(q,.5)
      let start=parts[upper].start,finish=parts[lower].end-36
      for(let j=0;j<36;j+=3){
        const u=start+j,l=finish+j
        point.set(rest[l],0,rest[l+2]).applyQuaternion(bendQ)
        pos.array[u]=pos.array[l]=b[0]+point.x
        pos.array[u+1]=pos.array[l+1]=b[1]+point.y
        pos.array[u+2]=pos.array[l+2]=b[2]+point.z
        point.normalize()
        point.toArray(norm.array,u)
        point.toArray(norm.array,l)
      }
    }
    function arm(k,elbow,palm,roll=0,grip=baseGrip){
      joint('u'+k,'l'+k,[k*armX+pelvis.x,1.41+pelvis.y,0],elbow,palm,.31,.327)
      if(grip!==baseGrip||handData){
        if(!handData)handData=rest.slice()
        const curl=cl(grip)-baseGrip
        for(let {start,end,l} of fingers[k])for(let j=start;j<end;j+=3){
          const sample=floor((j-start)/21),u=curlSamples[sample]??.87
          rest[j]=handData[j]-k*u*u*.054*curl
          rest[j+1]=handData[j+1]+l*u*u*.75*curl
        }
      }
      // Stabilise the palm as it travels through the overhead part of a reach.
      if(abs(v.x)<.999&&v.lengthSq()>.9){
        forward.crossVectors(X,v).normalize()
        sideways.crossVectors(v,forward)
        q.setFromRotationMatrix(cm.makeBasis(sideways,v,forward))
      }
      if(roll)q.multiply(rollQ.setFromAxisAngle(Y,roll))
      pose('h'+k,palm,q)
      // Match angular samples around the wrist after pronation. The palm position
      // remains the caller's exact contact target as the fingers close and release.
      const wrist=parts['l'+k].start,hand=parts['h'+k].start+5*36
      let offset=0,best=-Infinity
      forward.copy(Z).applyQuaternion(q)
      for(let j=0;j<36;j+=3){
        let score=point.fromArray(norm.array,wrist+j).dot(forward)
        if(score>best){best=score;offset=j}
      }
      for(let j=0;j<36;j+=3){
        const lo=wrist+(j+offset)%36,hi=hand+j
        point.fromArray(pos.array,hi).toArray(pos.array,lo)
        point.fromArray(pos.array,hi).sub(axis.fromArray(palm))
        point.addScaledVector(v,-point.dot(v)).normalize()
        point.toArray(norm.array,lo)
        point.toArray(norm.array,hi)
      }
    }
    function leg(k,knee,foot,pitch=0,bank=0){
      let h=pitch>0?.185:.075,lift=h*sin(abs(pitch))+.054*sin(abs(bank))
      q.setFromAxisAngle(X,pitch).multiply(rollQ.setFromAxisAngle(Z,bank))
      const sole=[foot[0],foot[1]+lift,foot[2]+Math.sign(pitch)*h*(1-cos(pitch))]
      pose('f'+k,sole,q)
      v.set(0,.083,0).applyQuaternion(q)
      const ankle=[sole[0]+v.x,sole[1]+v.y,sole[2]+v.z]
      joint('t'+k,'s'+k,[k*hipX+pelvis.x,.92+pelvis.y,0],knee,ankle,.438,.414)
    }
    function walk(metres){
      // The stance foot travels backwards exactly as fast as the root advances.
      const phase=metres/1.24
      pelvis.set(-.02*sin(phase*tau),-.018-.019*cos(phase*tau*2),0)
      head.position.set(pelvis.x*.7,1.622+pelvis.y,.023)
      balance()
      for(let k of sides){
        const t=mod(phase+(k>0?.5:0),1),u=cl((t-.61)/.39)
        const a=-.149*(1-ss(0,.12,t))+.51*ss(.46,.61,t)*(1-ss(.61,.89,t))-.149*ss(.91,1,t)
        const stride=.343-1.24*t+1.24*(3-2*u)*u*u,up=.078*sin(PI*u)
        const dz=stride+.083*sin(a),h=.92+pelvis.y-.083*cos(a)-up-(a>0?.185:.075)*sin(abs(a))
        const tlen=Math.hypot(dz,h),flex=sqrt(max(.00015,.427**2-.25*tlen*tlen))
        leg(k,[.102*k+pelvis.x*.48,.92+pelvis.y-.5*h+flex*dz/tlen,.5*dz+flex*h/tlen],[.104*k,up,stride],a)
        const swing=cos(t*tau-.25)
        arm(k,[.238*k,1.101+.019*abs(swing),-.038-.118*swing],
          [.252*k, .79+.042*(1-swing),.063-.254*swing])
      }
      head.rotation.y=.038*sin(phase*tau)
    }
    for(let k of sides){
      arm(k,[k*.235,1.101,-.045],[k*.252,.797,.056+.028*k])
      leg(k,[k*.105,.49,.044+k*.047],[k*.12,0,k*.089])
    }
    const offset=tau*d(55)
    animate(root,t=>{
      blink(t)
      breath=sin(t*1.61+offset)
      balance()
    },135)
    return {root,head,arm,leg,walk}
  }
  return {person,figure}
})();
