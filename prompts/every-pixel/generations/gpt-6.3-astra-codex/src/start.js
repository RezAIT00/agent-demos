const rt=target(K,N,true,true),child=target(K,N,true,true),shadow=target(offline?3584:1792),layers=[target(K,N,false,true),target(K,N,false,true)],screen=new T.OrthographicCamera(-1,1,1,-1,0,1),plane=new T.Mesh(new T.PlaneGeometry(2,2)),cam=new T.PerspectiveCamera(48,.8,.009,850),lightCam=new T.OrthographicCamera(-15,15,15,-15,.2,400);
const mirror=cam.clone(),glint=target(offline?688:320,offline?860:400,true,true),sub=target(offline?544:256,offline?680:320,true,true);
const farShadow=target(offline?3072:1536);
const shaderExtra={shadeFade:0,innerTiles:null,gatePixels:0,farShadowMap:farShadow.depthTexture,largeView:new T.Matrix4,reflectMap:null,below:null,seaZ:null,reflectMat:new T.Matrix4,clipSea:0,sea:0,farMist:0,brilliance:1,moon:0,phase:0,swatch:V(),matrixRef:new T.Matrix4,origins:new T.Vector2,resolution:new T.Vector2,reference:null,unfold:0,focus:0,macro:0};
// The regional lighting parameters are in linear space.
