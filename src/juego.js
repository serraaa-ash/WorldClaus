// WorldClaus · juego navideño sobre calles reales de cualquier sitio del mundo con Google Photorealistic 3D Tiles y OpenStreetMap
// La imagen sale de Google; las calles, los semáforos y el GPS, de OpenStreetMap.
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// los modelos 3D van comprimidos con Draco en la web publicada
const DRACO_URL='https://www.gstatic.com/draco/versioned/decoders/1.5.7/';let vehDraco=null;
const modelLoader=()=>{if(!vehDraco)vehDraco=new DRACOLoader().setDecoderPath(DRACO_URL);return new GLTFLoader().setDRACOLoader(vehDraco);};
import { alturaSuelo } from './osm-vivo.js';
import { crearTrineo } from './trineo.js';
import { montarPapaNoel } from './papanoel.js';
import { prepararReno } from './renos.js';
import { prepararPapaNoelPie, crearPapaNoelPie } from './papanoel-pie.js';
import { crearPortal, crearTunel, zumbido } from './hiperespacio.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as TR from '3d-tiles-renderer';
import * as TP from '3d-tiles-renderer/plugins';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
const D=window.__MAPDATA;const CFG=window.__CFG;const PFX=CFG.key+'-';
// ajustes del menú (se guardan en el navegador)
const AJ_DEF={general:80,cascabeles:70,viento:60,efectos:80,video:80,sens:1,invertir:false,brillo:true,nieve:2,fov:60,fps:true,vmax:200};
const AJ=Object.assign({},AJ_DEF);try{Object.assign(AJ,JSON.parse(localStorage.getItem('worldclaus-ajustes')||'{}'));}catch(_){}
function guardarAjustes(){try{localStorage.setItem('worldclaus-ajustes',JSON.stringify(AJ));}catch(_){}}

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
const pick=(r,arr)=>arr[Math.floor(r()*arr.length)%arr.length];
const C=h=>new THREE.Color(h);
const white={r:1,g:1,b:1};

/* =========================================================
   COORDENADAS: del plano del mapa a un plano local exacto (ENU)
   x = este, y = arriba, z = sur
   ========================================================= */
const [LAT0,LON0]=D.origin;
const KX=Math.cos(LAT0*Math.PI/180)*111320, KZ=110540; // los mismos factores que usó el conversor del .osm
const WGS_A=6378137, WGS_E2=6.69437999014e-3;
function ecefA(latDeg,lonDeg,h){const la=latDeg*Math.PI/180,lo=lonDeg*Math.PI/180;const s=Math.sin(la),c=Math.cos(la);const N=WGS_A/Math.sqrt(1-WGS_E2*s*s);
  return[(N+h)*c*Math.cos(lo),(N+h)*c*Math.sin(lo),(N*(1-WGS_E2)+h)*s];}
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function ecef(latDeg,lonDeg,h){const a=ecefA(latDeg,lonDeg,h);return new THREE.Vector3(a[0],a[1],a[2]);}
const H0=CFG.H0; // altura elipsoidal aproximada del suelo del mapa elegido; luego se calibra con el propio modelo
const P0=ecef(LAT0,LON0,H0);
const la0=LAT0*Math.PI/180,lo0=LON0*Math.PI/180;
const EV=new THREE.Vector3(-Math.sin(lo0),Math.cos(lo0),0);
const NV=new THREE.Vector3(-Math.sin(la0)*Math.cos(lo0),-Math.sin(la0)*Math.sin(lo0),Math.cos(la0));
const UV=new THREE.Vector3(Math.cos(la0)*Math.cos(lo0),Math.cos(la0)*Math.sin(lo0),Math.sin(la0));
const P0A=ecefA(LAT0,LON0,H0),EVA=[-Math.sin(lo0),Math.cos(lo0),0],NVA=[-Math.sin(la0)*Math.cos(lo0),-Math.sin(la0)*Math.sin(lo0),Math.cos(la0)];
function fix(x,z){const lon=LON0+x/KX,lat=LAT0-z/KZ;const q=ecefA(lat,lon,H0);const d=[q[0]-P0A[0],q[1]-P0A[1],q[2]-P0A[2]];return[dot3(d,EVA),-dot3(d,NVA)];}
function fixFlat(a,stride){stride=stride||2;for(let k=0;k+1<a.length;k+=stride){const r=fix(a[k],a[k+1]);a[k]=r[0];a[k+1]=r[1];}}
fixFlat(D.nodes);for(const e of D.edges)fixFlat(e.p);for(const b of D.buildings)fixFlat(b.p);fixFlat(D.trees,3);for(const p of D.paths)fixFlat(p.p);
// calles de toda la ciudad, solo para dibujar el minimapa y el mapa grande
const CALLES=window.__CALLES||[];for(const c of CALLES){fixFlat(c.p);let a=1e9,b=1e9,cc=-1e9,dd=-1e9,L=0;for(let k=0;k<c.p.length;k+=2){a=Math.min(a,c.p[k]);cc=Math.max(cc,c.p[k]);b=Math.min(b,c.p[k+1]);dd=Math.max(dd,c.p[k+1]);if(k)L+=Math.hypot(c.p[k]-c.p[k-2],c.p[k+1]-c.p[k-1]);}c.bb=[a,b,cc,dd];c.L=L;}
const CGRID=new Map(),CGS=400;for(const c of CALLES){for(let i=Math.floor(c.bb[0]/CGS);i<=Math.floor(c.bb[2]/CGS);i++)for(let j=Math.floor(c.bb[1]/CGS);j<=Math.floor(c.bb[3]/CGS);j++){const k=i+','+j;let l=CGRID.get(k);if(!l){l=[];CGRID.set(k,l);}l.push(c);}}
function callesNear(x0,z0,x1,z1){const out=new Set();for(let i=Math.floor(x0/CGS);i<=Math.floor(x1/CGS);i++)for(let j=Math.floor(z0/CGS);j<=Math.floor(z1/CGS);j++){const l=CGRID.get(i+','+j);if(l)for(const c of l)out.add(c);}return out;}
const CALLECOL={primary:'#e0a526',trunk:'#e0a526',motorway:'#e0a526',secondary:'#d8b45a',tertiary:'#cfc7a6'};
for(const c of D.crossings){const r=fix(c[0],c[1]);c[0]=r[0];c[1]=r[1];}for(const l of D.labels){const r=fix(l.x,l.z);l.x=r[0];l.z=r[1];}
{const r0=fix(D.bounds[0],D.bounds[1]),r1=fix(D.bounds[2],D.bounds[3]);D.bounds=[Math.min(r0[0],r1[0]),Math.min(r0[1],r1[1]),Math.max(r0[0],r1[0]),Math.max(r0[1],r1[1])];}

/* =========================================================
   MOTOR
   ========================================================= */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
const scene=new THREE.Scene();let composer=null,renderPass=null;
const camera=new THREE.PerspectiveCamera(62,1,0.3,4000);
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(window.__tiles)window.__tiles.setResolutionFromRenderer(camera,renderer);}
addEventListener('resize',resize);
// noche: cielo muy oscuro, luz de luna fría y niebla nocturna
const hemi=new THREE.HemisphereLight(C('#2a3a5e'),C('#0b0c12'),0.7);scene.add(hemi);
const sun=new THREE.DirectionalLight(C('#9fb4e8'),0.9);sun.position.set(0.35,0.62,-0.7).multiplyScalar(100);scene.add(sun);
scene.fog=new THREE.Fog(C('#0a1222'),900,3000);

/* geometría combinada */
function GB(){this.p=[];this.n=[];this.c=[];this.i=[];}
GB.prototype.v=function(x,y,z,nx,ny,nz,col){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(col.r,col.g,col.b);return this.p.length/3-1;};
GB.prototype.geo=function(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeBoundingSphere();return g;};
const _nm=new THREE.Matrix3(),_v=new THREE.Vector3();
GB.prototype.add=function(geo,mat,col){const P=geo.attributes.position,N=geo.attributes.normal,CA=geo.attributes.color;_nm.getNormalMatrix(mat);const base=this.p.length/3;const tmp={r:1,g:1,b:1};
  for(let k=0;k<P.count;k++){_v.fromBufferAttribute(P,k).applyMatrix4(mat);const x=_v.x,y=_v.y,z=_v.z;_v.fromBufferAttribute(N,k).applyMatrix3(_nm).normalize();
    let cc=col;if(!cc){if(CA){tmp.r=CA.getX(k);tmp.g=CA.getY(k);tmp.b=CA.getZ(k);}cc=tmp;}this.v(x,y,z,_v.x,_v.y,_v.z,cc);}
  const I=geo.index;if(I)for(let k=0;k<I.count;k++)this.i.push(base+I.getX(k));else for(let k=0;k<P.count;k++)this.i.push(base+k);};
const BOX=new THREE.BoxGeometry(1,1,1),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_s=new THREE.Vector3(),_p=new THREE.Vector3();
function mat4(x,y,z,sx,sy,sz,ry,rx,rz){_e.set(rx||0,ry||0,rz||0,'YXZ');_q.setFromEuler(_e);return _m.compose(_p.set(x,y,z),_q,_s.set(sx,sy,sz));}
function box(gb,x,y,z,sx,sy,sz,col,ry,rx,rz){gb.add(BOX,mat4(x,y,z,sx,sy,sz,ry,rx,rz),col);}
const std=o=>new THREE.MeshStandardMaterial(Object.assign({roughness:0.9,metalness:0,envMapIntensity:0.6},o));
function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;}
const shadowTex=canvasTex(128,128,(g)=>{const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(0.6,'rgba(0,0,0,.35)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});

/* cielo y reflejos */
const skyU={top:{value:new THREE.Color().setHex(0x01030a,THREE.LinearSRGBColorSpace)},hor:{value:new THREE.Color().setHex(0x0b1630,THREE.LinearSRGBColorSpace)},glow:{value:new THREE.Color().setHex(0x2b1d17,THREE.LinearSRGBColorSpace)},
  moonDir:{value:new THREE.Vector3(0.35,0.62,-0.7).normalize()},uT:{value:0}};
const skyMat=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,depthTest:false,fog:false,
  vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:['uniform vec3 top;uniform vec3 hor;uniform vec3 glow;uniform vec3 moonDir;uniform float uT;varying vec3 vD;',
   'float hsh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}',
   'void main(){vec3 d=normalize(vD);float h=d.y;vec3 c=mix(hor,top,pow(clamp(h,0.0,1.0),0.45));',
   ' c+=glow*exp(-max(h,0.0)*14.0)*0.9;',                       // resplandor naranja de la ciudad en el horizonte
   ' if(h<0.0)c=mix(hor,vec3(0.005,0.006,0.01),clamp(-h*8.0,0.0,1.0));',
   ' if(h>0.02){vec3 g=d*260.0;vec3 cell=floor(g);float r=hsh(cell);',          // estrellas: una por celda, de brillo y parpadeo distintos
   '  if(r>0.985){vec3 p=fract(g)-0.5;float s=smoothstep(0.22,0.0,length(p));float tw=0.65+0.35*sin(uT*(1.5+r*3.0)+r*60.0);c+=vec3(0.85,0.9,1.0)*s*tw*(r-0.985)*90.0*smoothstep(0.02,0.25,h);}}',
   ' float m=dot(d,normalize(moonDir));c+=vec3(0.95,0.96,1.0)*smoothstep(0.99955,0.9997,m)*1.6+vec3(0.35,0.42,0.6)*pow(max(m,0.0),60.0)*0.35;',   // luna y su halo
   ' gl_FragColor=vec4(c,1.0);}'].join('\n')});
const sky=new THREE.Mesh(new THREE.SphereGeometry(450,32,20),skyMat);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
{const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),skyMat));const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(envScene,0.04).texture;}

/* =========================================================
   NOCHE DE NAVIDAD: el modelo de Google se pinta de noche, con nieve en tejados y suelo,
   la luz de las farolas sobre calles y fachadas (un mapa de luz visto desde arriba) y ventanas encendidas
   ========================================================= */
const NOCHE={luz:{value:null},min:{value:new THREE.Vector2(0,0)},tam:{value:new THREE.Vector2(1,1)},nieve:{value:0.85}};
const NOCHE_GLSL=`varying vec3 vNWP;uniform sampler2D nLuz;uniform vec2 nMin;uniform vec2 nTam;uniform float nNieve;
float nHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 nocheColor(vec3 alb){
  vec3 n=normalize(cross(dFdx(vNWP),dFdy(vNWP)));float up=abs(n.y);
  float alto=vNWP.y+(vNWP.x*vNWP.x+vNWP.z*vNWP.z)/12742000.0;   // altura sobre el suelo (el plano se curva d²/2R)
  float l=0.0;vec2 uv=(vNWP.xz-nMin)/nTam;if(uv.x>0.0&&uv.y>0.0&&uv.x<1.0&&uv.y<1.0)l=texture2D(nLuz,uv).r;
  l*=clamp(1.0-(alto-0.5)/13.0,0.0,1.0)*(0.4+0.6*up);
  #ifdef NOCHE_LIT
  return alb+vec3(1.0,0.66,0.34)*l*0.45;
  #else
  float sn=smoothstep(0.55,0.85,up)*nNieve;vec3 a=mix(alb,vec3(0.93,0.96,1.0),sn*0.8);
  vec3 c=a*vec3(0.10,0.12,0.2)+a*vec3(1.0,0.7,0.4)*l*1.7;
  if(up<0.35&&alto>3.0){vec2 t=normalize(vec2(-n.z,n.x)+1e-5);vec2 w=vec2(dot(vNWP.xz,t),vNWP.y)/vec2(3.2,3.0);vec2 f=fract(w);
    float on=step(0.74,nHash(floor(w)));float m=step(0.2,f.x)*step(f.x,0.8)*step(0.28,f.y)*step(f.y,0.74);float lej=1.0-smoothstep(0.25,0.6,fwidth(w.x));
    c+=vec3(1.0,0.78,0.48)*on*m*0.3*lej;}
  return c;
  #endif
}`;
function ponerNoche(m,lit){if(!m||m.userData.noche)return;m.userData.noche=true;const prev=m.onBeforeCompile;
  if(lit)m.defines=Object.assign({},m.defines,{NOCHE_LIT:''});
  m.onBeforeCompile=(sh,r)=>{if(prev)prev.call(m,sh,r);Object.assign(sh.uniforms,{nLuz:NOCHE.luz,nMin:NOCHE.min,nTam:NOCHE.tam,nNieve:NOCHE.nieve});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vNWP;').replace('#include <project_vertex>','#include <project_vertex>\nvNWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+NOCHE_GLSL).replace('#include <tonemapping_fragment>','gl_FragColor.rgb=nocheColor(gl_FragColor.rgb);\n#include <tonemapping_fragment>');};
  const key=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):null;m.customProgramCacheKey=()=>(key?key():'')+'|noche'+(lit?'L':'');m.needsUpdate=true;}

/* =========================================================
   GOOGLE PHOTOREALISTIC 3D TILES
   ========================================================= */
let tiles=null,groundDY=0,calibrated=false,tilesT0=0;
const tilesRoot=new THREE.Group();scene.add(tilesRoot);
const MAXANI=renderer.capabilities.getMaxAnisotropy();
function setupTiles(apiKey){
  tiles=new TR.TilesRenderer();tilesT0=performance.now();window.__tiles=tiles;
  // clave de Google (empieza por AIza) o token gratuito de Cesium ion (recurso 2275207 = Google Photorealistic 3D Tiles)
  if(/^AIza/.test(apiKey))tiles.registerPlugin(new TP.GoogleCloudAuthPlugin({apiToken:apiKey,autoRefreshToken:true}));
  else tiles.registerPlugin(new TP.CesiumIonAuthPlugin({apiToken:apiKey,assetId:'2275207',autoRefreshToken:true}));
  const draco=new DRACOLoader();draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  if(TP.GLTFExtensionsPlugin)tiles.registerPlugin(new TP.GLTFExtensionsPlugin({dracoLoader:draco}));
  if(TP.TileCompressionPlugin)tiles.registerPlugin(new TP.TileCompressionPlugin());
  if(TP.TilesFadePlugin)tiles.registerPlugin(new TP.TilesFadePlugin());
  tiles.errorTarget=QUAL[qi].err;
  // más memoria para no descargar zonas de calidad que acabas de ver
  if(tiles.lruCache){tiles.lruCache.maxSize=2500;tiles.lruCache.minSize=1200;if('maxBytesSize' in tiles.lruCache){tiles.lruCache.maxBytesSize=0.8*2**30;tiles.lruCache.minBytesSize=0.5*2**30;}}
  // ECEF -> plano local (este, arriba, sur) con origen en el centro del mapa
  const t=new THREE.Vector3(-EV.dot(P0),-UV.dot(P0),NV.dot(P0));
  const M=new THREE.Matrix4().set(EV.x,EV.y,EV.z,t.x, UV.x,UV.y,UV.z,t.y, -NV.x,-NV.y,-NV.z,t.z, 0,0,0,1);
  M.decompose(tiles.group.position,tiles.group.quaternion,tiles.group.scale);
  tilesRoot.add(tiles.group);
  tiles.addEventListener('load-model',({scene:s})=>{s.traverse(o=>{if(o.isMesh){if(o.geometry.computeBoundsTree)o.geometry.computeBoundsTree();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){m.toneMapped=false;if(m.map){m.map.anisotropy=MAXANI;m.map.needsUpdate=true;}ponerNoche(m,false);}}});});
  tiles.addEventListener('dispose-model',({scene:s})=>{s.traverse(o=>{if(o.isMesh&&o.geometry.boundsTree)o.geometry.disposeBoundsTree();});});
  if(tiles.downloadQueue)tiles.downloadQueue.maxJobs=Math.max(tiles.downloadQueue.maxJobs||0,32);if(tiles.parseQueue)tiles.parseQueue.maxJobs=Math.max(tiles.parseQueue.maxJobs||0,10);
  tiles.setCamera(camera);tiles.setResolutionFromRenderer(camera,renderer);
}
const ray=new THREE.Raycaster();ray.firstHitOnly=true;const DOWN=new THREE.Vector3(0,-1,0),_o=new THREE.Vector3();
function groundAt(x,z,fromY,far){if(!tiles)return null;_o.set(x,fromY,z);ray.set(_o,DOWN);ray.far=far||Math.max(450,fromY+400);   // distancia desde donde sale el rayo: lejos del centro el suelo queda muy por debajo (curvatura de la Tierra)
  const h=ray.intersectObject(tiles.group,true);return h.length?h[0].point.y:null;}
// la primera vez busca el suelo en varios puntos de la calzada y se queda con el más bajo (evita copas de árboles y marquesinas)
let calPrev=null,calT=0;
function tryCalibrate(){if(calibrated||!tiles)return;const st=tiles.stats||{};if((st.downloading>0||st.parsing>0||st.queued>0)&&performance.now()-tilesT0<15000){calPrev=null;return;}if(performance.now()-calT<500)return;calT=performance.now();let lo=null;const fx=Math.cos(player.h),fz=Math.sin(player.h);
  for(const d of[-12,-6,0,6,12]){const y=groundAt(player.x+fx*d,player.z+fz*d,2500);if(y!==null)lo=lo===null?y:Math.min(lo,y);}
  // espera a que la carga se estabilice y a dos medidas iguales seguidas
  if(lo!==null&&calPrev===null){calPrev=lo;return;}
  if(lo!==null&&Math.abs(lo-calPrev)>0.5){calPrev=lo;return;}
  if(lo!==null&&tiles.group.children.length){groundDY=-lo;tilesRoot.position.y=groundDY;tilesRoot.updateMatrixWorld(true);calibrated=true;player.gy=0;
    $('loadTxt').textContent='Ciudad cargada';$('start').disabled=false;}}

/* =========================================================
   RED VIARIA (OpenStreetMap)
   ========================================================= */
const [minX,minZ,maxX,maxZ]=D.bounds;
const NX=D.nodes,NN=NX.length/2;
const E=D.edges.map((e,i)=>{const n=e.p.length/2,cum=[0];for(let k=1;k<n;k++)cum.push(cum[k-1]+Math.hypot(e.p[2*k]-e.p[2*k-2],e.p[2*k+1]-e.p[2*k-1]));
  return {i,a:e.a,b:e.b,p:e.p,n,cum,L:Math.max(cum[n-1],0.01),o:e.o,w:e.w,l:e.l,v:e.v,name:e.n,t:e.t,s:e.s,j:e.j||0,sf:[],sb:[]};});
function edgePoint(e,d){d=clamp(d,0,e.L);let lo=0,hi=e.n-2;while(lo<hi){const m=(lo+hi+1)>>1;if(e.cum[m]<=d)lo=m;else hi=m-1;}
  const k=lo,seg=e.cum[k+1]-e.cum[k];const x1=e.p[2*k],z1=e.p[2*k+1],x2=e.p[2*k+2],z2=e.p[2*k+3];
  if(seg<1e-6)return{x:x1,z:z1,tx:1,tz:0};const t=(d-e.cum[k])/seg;return{x:x1+(x2-x1)*t,z:z1+(z2-z1)*t,tx:(x2-x1)/seg,tz:(z2-z1)/seg};}
function travelPoint(e,dir,s){if(dir>0)return edgePoint(e,s);const p=edgePoint(e,e.L-s);p.tx=-p.tx;p.tz=-p.tz;return p;}
const dep=[];for(let k=0;k<NN;k++)dep.push([]);
for(const e of E){dep[e.a].push({e:e.i,dir:1});if(!e.o)dep[e.b].push({e:e.i,dir:-1});}
const CELL=25,GW=Math.ceil((maxX-minX)/CELL)+2,GH=Math.ceil((maxZ-minZ)/CELL)+2;
const cellOf=(x,z)=>{const i=Math.floor((x-minX)/CELL),j=Math.floor((z-minZ)/CELL);return(i<0||j<0||i>=GW||j>=GH)?-1:j*GW+i;};
function gridAdd(grid,x0,z0,x1,z1,val){for(let i=Math.floor((x0-minX)/CELL);i<=Math.floor((x1-minX)/CELL);i++)for(let j=Math.floor((z0-minZ)/CELL);j<=Math.floor((z1-minZ)/CELL);j++){if(i<0||j<0||i>=GW||j>=GH)continue;const k=j*GW+i;let L=grid.get(k);if(!L){L=[];grid.set(k,L);}L.push(val);}}
const sgrid=new Map();
for(const e of E)for(let k=0;k<e.n-1;k++){const x1=e.p[2*k],z1=e.p[2*k+1],x2=e.p[2*k+2],z2=e.p[2*k+3],m=e.w/2+2;gridAdd(sgrid,Math.min(x1,x2)-m,Math.min(z1,z2)-m,Math.max(x1,x2)+m,Math.max(z1,z2)+m,e.i*100000+k);}
function segDist(e,k,x,z){const ax=e.p[2*k],az=e.p[2*k+1],bx=e.p[2*k+2],bz=e.p[2*k+3];const dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz||1;const t=clamp(((x-ax)*dx+(z-az)*dz)/L2,0,1);const qx=ax+dx*t,qz=az+dz*t;return{d:Math.hypot(x-qx,z-qz),qx,qz,t,L:Math.sqrt(L2),dx,dz};}
function nearestRoad(x,z,heading){const L=sgrid.get(cellOf(x,z));let best=null,bs=1e9;if(!L)return null;
  for(const v of L){const e=E[Math.floor(v/100000)],k=v%100000;const s=segDist(e,k,x,z);
    let score=s.d-e.w/2;if(heading!==undefined)score-=Math.abs(Math.cos(heading)*s.dx/s.L+Math.sin(heading)*s.dz/s.L)*1.2;
    if(score<bs){bs=score;best={e,k,d:s.d,qx:s.qx,qz:s.qz,tx:s.dx/s.L,tz:s.dz/s.L};}}
  return best;}


/* =========================================================
   ASFALTO LIMPIO: tapa las deformidades de la carretera de Google
   - mide el suelo real bajo cada calle cercana (el punto más bajo, ignorando coches aparcados y árboles)
   - lo suaviza y dibuja encima un asfalto liso con sus marcas viales
   - oculta en el modelo de Google lo que sobresale de la calzada hasta 2 m de alto (coches aparcados, bultos)
   ========================================================= */
const ROAD={built:new Map(),nodeH:new Map(),on:false,t:0,maskT:0,dirty:false};
const roadGroup=new THREE.Group();scene.add(roadGroup);
const roadDeg=new Uint8Array(NN);for(const e of E){roadDeg[e.a]++;roadDeg[e.b]++;}
const asphaltTex=canvasTex(512,512,(g)=>{g.fillStyle='#57585b';g.fillRect(0,0,512,512);
  for(let i=0;i<26000;i++){const v=70+Math.random()*45|0;g.fillStyle=`rgba(${v},${v},${v+3},${0.15+Math.random()*0.45})`;const s=0.6+Math.random()*1.8;g.fillRect(Math.random()*512,Math.random()*512,s,s);}
  for(let i=0;i<14;i++){g.fillStyle=`rgba(40,40,42,${0.05+Math.random()*0.08})`;g.beginPath();g.ellipse(Math.random()*512,Math.random()*512,20+Math.random()*60,10+Math.random()*30,Math.random()*3,0,7);g.fill();}});
asphaltTex.wrapS=asphaltTex.wrapT=THREE.RepeatWrapping;asphaltTex.anisotropy=MAXANI;
const asphaltMat=new THREE.MeshStandardMaterial({map:asphaltTex,roughness:0.93,metalness:0,envMapIntensity:0.25,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
const markMat=new THREE.MeshStandardMaterial({color:C('#ecebe4'),roughness:0.7,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
ponerNoche(asphaltMat,true);ponerNoche(markMat,true);
const rray=new THREE.Raycaster();
// punto más bajo del modelo bajo (x,z): la calzada, no la copa de un árbol o el techo de un coche
function lowAt(x,z){_o.set(x,player.gy+60,z);rray.set(_o,DOWN);rray.far=140;const h=rray.intersectObject(tiles.group,true);return h.length?h[h.length-1].point.y:null;}
function nodeHeight(n){if(ROAD.nodeH.has(n))return ROAD.nodeH.get(n);const x=NX[2*n],z=NX[2*n+1];const v=[];
  for(const [dx,dz] of[[0,0],[2,0],[-2,0],[0,2],[0,-2]]){const y=lowAt(x+dx,z+dz);if(y!==null)v.push(y);}if(v.length<3)return null;v.sort((a,b)=>a-b);const h=v[1];ROAD.nodeH.set(n,h);return h;}
function smoothArr(H,win,median){const n=H.length,o=new Float32Array(n);for(let i=0;i<n;i++){const a=[];for(let k=-win;k<=win;k++){const j=clamp(i+k,0,n-1);a.push(H[j]);}
  if(median){a.sort((x,y)=>x-y);o[i]=a[a.length>>1];}else o[i]=a.reduce((s,x)=>s+x,0)/a.length;}return o;}
function heightAlong(e,d){const f=clamp(d/e.Hstep,0,e.H.length-1.0001);const i=Math.floor(f);return lerp(e.H[i],e.H[i+1],f-i);}
// tira plana que sigue la calle (para asfalto y marcas)
function stripGeo(e,d0,d1,off,wid,lift,dash,gap){const pos=[],uv=[],idx=[];const seg=(a,b)=>{const n=Math.max(1,Math.ceil((b-a)/2));const base=pos.length/3;
    for(let i=0;i<=n;i++){const d=a+(b-a)*i/n;const P=edgePoint(e,d);const y=heightAlong(e,d)+lift;const rx=-P.tz,rz=P.tx;
      for(const s of[-1,1]){const o=off+s*wid/2;pos.push(P.x+rx*o,y,P.z+rz*o);uv.push((s+1)/2*wid/3.2,d/3.2);}}
    for(let i=0;i<n;i++){const k=base+i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}};
  if(dash){for(let d=d0;d<d1-0.5;d+=dash+gap)seg(d,Math.min(d+dash,d1));}else if(d1>d0)seg(d0,d1);
  if(!idx.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();const nm=g.attributes.normal;for(let i=0;i<nm.count;i++)if(nm.getY(i)<0)nm.setXYZ(i,-nm.getX(i),-nm.getY(i),-nm.getZ(i));return g;}
function buildRoadEdge(e){const h0=nodeHeight(e.a),h1=nodeHeight(e.b);if(h0===null||h1===null)return false;
  const n=Math.max(2,Math.ceil(e.L/3)+1),H=new Float32Array(n);let ok=0;
  for(let i=0;i<n;i++){const d=e.L*i/(n-1);const P=edgePoint(e,d);let lo=null;
    for(const o of[-0.3,0,0.3]){const y=lowAt(P.x-P.tz*o*e.w,P.z+P.tx*o*e.w);if(y!==null)lo=lo===null?y:Math.min(lo,y);}H[i]=lo===null?NaN:lo;if(lo!==null)ok++;}
  if(ok<n*0.6)return false;
  H[0]=h0;H[n-1]=h1;for(let i=1;i<n-1;i++)if(isNaN(H[i])){let j=i+1;while(j<n&&isNaN(H[j]))j++;for(let k=i;k<j;k++)H[k]=lerp(H[i-1],H[j],(k-i+1)/(j-i+1));i=j;}
  let S=smoothArr(H,3,true);S=smoothArr(S,3,false);
  // los extremos se clavan a la altura del cruce para que no haya escalones entre calles
  const step=e.L/(n-1);for(let i=0;i<n;i++){const d=i*step;const wa=clamp(1-d/12,0,1),wb=clamp(1-(e.L-d)/12,0,1);S[i]=S[i]*(1-wa-wb)+h0*wa+h1*wb;if(wa+wb>1)S[i]=(h0*wa+h1*wb)/(wa+wb);}
  e.H=S;e.Hstep=step;
  const meshes=[];const add=(g,mat)=>{if(!g)return;const m=new THREE.Mesh(g,mat);m.receiveShadow=true;roadGroup.add(m);meshes.push(m);};
  add(stripGeo(e,0,e.L,0,e.w+0.6,0.04),asphaltMat);
  const big=e.t==='primary'||e.t==='secondary'||e.t==='tertiary'||e.t==='primary_link'||e.t==='secondary_link';const m0=Math.min(9,e.L*0.3),m1=e.L-m0;
  if(m1-m0>3&&e.t!=='service'&&e.t!=='living_street'){
    if(!e.o&&e.w>=5.5)add(stripGeo(e,m0,m1,0,0.12,0.055,big?4.5:3,big?5.5:5),markMat);
    if(e.o&&e.l>=2)for(let k=1;k<e.l;k++)add(stripGeo(e,m0,m1,-e.w/2+k*e.w/e.l,0.12,0.055,3,5),markMat);
    if(big||e.j)for(const s of[-1,1])add(stripGeo(e,m0*0.5,e.L-m0*0.5,s*(e.w/2-0.2),0.13,0.055),markMat);}
  for(const nd of[e.a,e.b])if(roadDeg[nd]>=3&&!ROAD.built.has('n'+nd)){const g=new THREE.CircleGeometry(e.w/2+0.9,20);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,asphaltMat);
    m.position.set(NX[2*nd],ROAD.nodeH.get(nd)+0.035,NX[2*nd+1]);roadGroup.add(m);ROAD.built.set('n'+nd,{meshes:[m],node:nd});}
  ROAD.built.set(e.i,{meshes,dist:Math.hypot(edgePoint(e,e.L/2).x-player.x,edgePoint(e,e.L/2).z-player.z)});ROAD.dirty=true;return true;}
function dropRoad(key){const b=ROAD.built.get(key);if(!b)return;for(const m of b.meshes){roadGroup.remove(m);m.geometry.dispose();}ROAD.built.delete(key);if(typeof key==='number')delete E[key].H;ROAD.dirty=true;}
// máscara alrededor del jugador: dónde hay asfalto nuevo y a qué altura (para ocultar lo que sobresale en el modelo)
const MASK_N=1024,MASK_S=640;const maskCv=document.createElement('canvas');maskCv.width=maskCv.height=MASK_N;const mctx=maskCv.getContext('2d');
const maskTex=new THREE.CanvasTexture(maskCv);maskTex.flipY=false;maskTex.minFilter=maskTex.magFilter=THREE.NearestFilter;maskTex.generateMipmaps=false;
const roadU={uRoadTex:{value:maskTex},uRoadO:{value:new THREE.Vector2(-1e6,-1e6)},uRoadS:{value:MASK_S},uRoadOn:{value:1}};
function drawMask(){const ox=Math.round(player.x-MASK_S/2),oz=Math.round(player.z-MASK_S/2),k=MASK_N/MASK_S;mctx.clearRect(0,0,MASK_N,MASK_N);mctx.lineCap='butt';mctx.lineJoin='round';
  for(const [key,b] of ROAD.built){if(typeof key!=='number')continue;const e=E[key];if(!e.H)continue;mctx.lineWidth=Math.max(1,(e.w-0.4)*k);
    for(let d=0;d<e.L-0.01;d+=4){const d2=Math.min(e.L,d+4.5);const A=edgePoint(e,d),B=edgePoint(e,d2);const h=heightAlong(e,(d+d2)/2)+100;if(h<0||h>255)continue;
      const r=Math.floor(h),gg=Math.floor((h-r)*255);mctx.strokeStyle=`rgb(${r},${gg},255)`;mctx.beginPath();mctx.moveTo((A.x-ox)*k,(A.z-oz)*k);mctx.lineTo((B.x-ox)*k,(B.z-oz)*k);mctx.stroke();}}
  maskTex.needsUpdate=true;roadU.uRoadO.value.set(ox,oz);ROAD.mx=player.x;ROAD.mz=player.z;ROAD.dirty=false;}
function patchTileMat(m){if(m.userData.roadPatched)return;m.userData.roadPatched=true;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,roadU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRWP;').replace('#include <project_vertex>','#include <project_vertex>\n  vRWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRWP;uniform sampler2D uRoadTex;uniform vec2 uRoadO;uniform float uRoadS;uniform float uRoadOn;')
      .replace('void main() {','void main() {\n  if(uRoadOn>0.5){vec2 ruv=(vRWP.xz-uRoadO)/uRoadS;if(ruv.x>0.0&&ruv.y>0.0&&ruv.x<1.0&&ruv.y<1.0){vec4 rr=texture2D(uRoadTex,ruv);\n    if(rr.b>0.97&&rr.a>0.97){float rh=floor(rr.r*255.0+0.5)-100.0+rr.g;if(vRWP.y<rh+2.0&&vRWP.y>rh-5.0)discard;}}}');};
  m.customProgramCacheKey=()=>'roadcut1';m.needsUpdate=true;}
function setCleanRoads(on){ROAD.on=on;roadGroup.visible=on;roadU.uRoadOn.value=on?1:0;toast(on?'Asfalto limpio':'Carretera original de Google','',true);}
function updateRoads(dt){if(!calibrated||!tiles||!ROAD.on)return;ROAD.t+=dt;ROAD.maskT+=dt;
  if(ROAD.t>0.2){ROAD.t=0;const t0=performance.now();const R=230;
    // las más cercanas primero; las de lejos se rehacen al acercarse (el modelo cercano es más preciso)
    const cand=[];const ci=Math.floor((player.x-minX)/CELL),cj=Math.floor((player.z-minZ)/CELL),rr=Math.ceil(R/CELL);const seen=new Set();
    for(let i=ci-rr;i<=ci+rr;i++)for(let j=cj-rr;j<=cj+rr;j++){if(i<0||j<0||i>=GW||j>=GH)continue;const L=sgrid.get(j*GW+i);if(!L)continue;
      for(const v of L){const ei=Math.floor(v/100000);if(seen.has(ei))continue;seen.add(ei);const e=E[ei];const M=edgePoint(e,e.L/2);const d=Math.hypot(M.x-player.x,M.z-player.z)-e.L/2;if(d>R)continue;
        const b=ROAD.built.get(ei);if(b&&!(b.dist>150&&d<80))continue;cand.push([d,e]);}}
    cand.sort((a,b)=>a[0]-b[0]);
    for(const [d,e] of cand){if(performance.now()-t0>7)break;if(ROAD.built.has(e.i))dropRoad(e.i);buildRoadEdge(e);}
    for(const [key,b] of ROAD.built){const p=typeof key==='number'?edgePoint(E[key],E[key].L/2):{x:NX[2*b.node],z:NX[2*b.node+1]};if(Math.hypot(p.x-player.x,p.z-player.z)>650)dropRoad(key);}}
  if(ROAD.maskT>0.6&&(ROAD.dirty||Math.hypot(player.x-(ROAD.mx||1e9),player.z-(ROAD.mz||1e9))>120)){ROAD.maskT=0;drawMask();}}
// altura del asfalto nuevo bajo un punto (para que el vehículo ruede liso)
function roadHeightAt(x,z){const nr=nearestRoad(x,z);if(!nr||!nr.e.H||nr.d>nr.e.w/2+0.4)return null;const k=nr.k;const d=nr.e.cum[k]+Math.hypot(nr.qx-nr.e.p[2*k],nr.qz-nr.e.p[2*k+1]);return heightAlong(nr.e,d)+0.04;}

/* ---------- farolas encendidas a lo largo de las calles ---------- */
const FAROLAS=[];
for(const e of E){if(e.t==='service'||e.L<12)continue;const paso=e.t==='primary'||e.t==='secondary'||e.t==='trunk'?26:32;let lado=e.i%2?1:-1;
  for(let d=paso*0.5;d<e.L;d+=paso){const P=edgePoint(e,d);const o=(e.w/2+1.3)*lado;FAROLAS.push({x:P.x-P.tz*o,z:P.z+P.tx*o,dx:P.tz*lado,dz:-P.tx*lado,y:null});lado=-lado;}}
// mapa de luz visto desde arriba: un círculo cálido por farola
{const W=Math.max(maxX-minX,maxZ-minZ),R=2048,k=R/W;const cv=document.createElement('canvas');cv.width=cv.height=R;const g=cv.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,R,R);
  const sp=document.createElement('canvas');sp.width=sp.height=64;const sg=sp.getContext('2d');const gr=sg.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,0.75)');gr.addColorStop(0.35,'rgba(255,255,255,0.4)');gr.addColorStop(1,'rgba(255,255,255,0)');sg.fillStyle=gr;sg.fillRect(0,0,64,64);
  g.globalCompositeOperation='lighter';const rr=15*k;for(const f of FAROLAS)g.drawImage(sp,(f.x-minX)*k-rr,(f.z-minZ)*k-rr,rr*2,rr*2);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.NoColorSpace;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;NOCHE.luz.value=t;NOCHE.min.value.set(minX,minZ);NOCHE.tam.value.set(W,W);}
// postes, faroles y halos (instancias: miles de farolas cuestan como una)
const farolaPoste=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07,0.1,6,6).translate(0,3,0),std({color:C('#1c1e22'),roughness:0.6,metalness:0.5}),FAROLAS.length);
const farolaLuz=new THREE.InstancedMesh(new THREE.BoxGeometry(0.5,0.18,0.3).translate(0,6,0.5),new THREE.MeshBasicMaterial({color:C('#ffd9a0'),toneMapped:false}),FAROLAS.length);
const haloTex=canvasTex(64,64,(g)=>{const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,220,170,1)');gr.addColorStop(0.25,'rgba(255,180,100,.45)');gr.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});
const haloGeo=new THREE.BufferGeometry();haloGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(FAROLAS.length*3),3));
const farolaHalo=new THREE.Points(haloGeo,new THREE.PointsMaterial({map:haloTex,size:4.5,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:C('#ffbb77'),toneMapped:false}));
farolaHalo.frustumCulled=false;for(const o of[farolaPoste,farolaLuz])o.count=0;scene.add(farolaPoste,farolaLuz,farolaHalo);haloGeo.setDrawRange(0,0);
// la altura de cada farola se mide sobre el modelo de Google cuando ya ha cargado (unas pocas por fotograma)
let farolaI=0,farolaN=0;const _fm=new THREE.Matrix4(),_fq=new THREE.Quaternion(),_fs=new THREE.Vector3(1,1,1),_fp=new THREE.Vector3(),_fy=new THREE.Vector3(0,1,0);
function updateFarolas(){if((tiles&&!calibrated)||farolaI>=FAROLAS.length)return;const hp=haloGeo.attributes.position;
  for(let n=0;n<120&&farolaI<FAROLAS.length;n++,farolaI++){const f=FAROLAS[farolaI];let y=ROAD.on?roadHeightAt(f.x,f.z):null;if(y===null&&tiles)y=lowAt(f.x,f.z);if(y===null)y=-(f.x*f.x+f.z*f.z)/12742000;f.y=y;
    _fq.setFromAxisAngle(_fy,Math.atan2(f.dx,f.dz));_fm.compose(_fp.set(f.x,y,f.z),_fq,_fs);farolaPoste.setMatrixAt(farolaN,_fm);farolaLuz.setMatrixAt(farolaN,_fm);
    _fp.set(0,6,0.5).applyQuaternion(_fq);hp.setXYZ(farolaN,f.x+_fp.x,y+_fp.y-0.1,f.z+_fp.z);farolaN++;}
  farolaPoste.count=farolaLuz.count=farolaN;farolaPoste.instanceMatrix.needsUpdate=farolaLuz.instanceMatrix.needsUpdate=true;hp.needsUpdate=true;haloGeo.setDrawRange(0,farolaN);
  farolaPoste.computeBoundingSphere();farolaLuz.computeBoundingSphere();}

/* ---------- nieve cayendo alrededor de la cámara (todo en la tarjeta gráfica) ---------- */
const NIEVE_N=isTouch?3500:10000,NIEVE_CAJA=90;
const nieveGeo=new THREE.BufferGeometry();{const p=new Float32Array(NIEVE_N*3),f=new Float32Array(NIEVE_N);for(let i=0;i<NIEVE_N;i++){p[3*i]=Math.random()*NIEVE_CAJA;p[3*i+1]=Math.random()*NIEVE_CAJA;p[3*i+2]=Math.random()*NIEVE_CAJA;f[i]=Math.random();}
  nieveGeo.setAttribute('position',new THREE.BufferAttribute(p,3));nieveGeo.setAttribute('fase',new THREE.BufferAttribute(f,1));}
const nieveU={uT:{value:0},uCam:{value:new THREE.Vector3()},uCaja:{value:NIEVE_CAJA},uPx:{value:1},uDer:{value:new THREE.Vector3()}};
const nieve=new THREE.Points(nieveGeo,new THREE.ShaderMaterial({uniforms:nieveU,transparent:true,depthWrite:false,
  vertexShader:`attribute float fase;uniform float uT;uniform vec3 uCam;uniform vec3 uDer;uniform float uCaja;uniform float uPx;varying float vA;
    void main(){vec3 p=position;p.y-=uT*(1.1+fase*0.9);p.x+=sin(uT*0.6+fase*6.283)*0.9+uDer.x;p.z+=cos(uT*0.45+fase*4.0)*0.7+uDer.z;
      p=mod(p-uCam+uCaja*0.5,uCaja)-uCaja*0.5+uCam;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;
      float d=-mv.z;gl_PointSize=clamp((0.05+fase*0.05)*uPx*600.0/d,1.0,14.0);vA=smoothstep(uCaja*0.5,uCaja*0.3,d)*smoothstep(0.3,1.5,d);}`,
  fragmentShader:`varying float vA;void main(){float r=length(gl_PointCoord-0.5);if(r>0.5)discard;gl_FragColor=vec4(0.92,0.95,1.0,smoothstep(0.5,0.1,r)*0.85*vA);}`}));
nieve.frustumCulled=false;scene.add(nieve);
function aplicarNieve(){nieve.visible=AJ.nieve>0;nieveGeo.setDrawRange(0,Math.round(NIEVE_N*[0,0.35,1][AJ.nieve|0]));}aplicarNieve();
function updateNoche(dt){skyU.uT.value+=dt;nieveU.uT.value+=dt;nieveU.uCam.value.copy(camera.position);nieveU.uPx.value=renderer.getPixelRatio();updateFarolas();}

/* colisiones con edificios (huellas de OSM, invisibles) */
const blds=[];
for(const b of D.buildings){if(b.r)continue;const p=b.p;const xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2===1);blds.push({p,minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)});}
function inPoly(p,x,z){let c=false;const n=p.length/2;for(let i=0,j=n-1;i<n;j=i++){const xi=p[2*i],zi=p[2*i+1],xj=p[2*j],zj=p[2*j+1];if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))c=!c;}return c;}
function closestOnPoly(p,x,z){let best=1e9,bx=0,bz=0;const n=p.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;const ax=p[2*i],az=p[2*i+1],cx=p[2*j],cz=p[2*j+1];const dx=cx-ax,dz=cz-az;const L2=dx*dx+dz*dz||1;
  const t=clamp(((x-ax)*dx+(z-az)*dz)/L2,0,1);const qx=ax+dx*t,qz=az+dz*t;const d=(x-qx)*(x-qx)+(z-qz)*(z-qz);if(d<best){best=d;bx=qx;bz=qz;}}return{d:Math.sqrt(best),x:bx,z:bz};}
const bgrid=new Map();blds.forEach((b,idx)=>gridAdd(bgrid,b.minx,b.minz,b.maxx,b.maxz,idx));
function collideBuildings(x,z,r){const out=[];const seen=new Set();
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const L=bgrid.get(cellOf(x+di*CELL*0.5,z+dj*CELL*0.5));if(!L)continue;
    for(const idx of L){if(seen.has(idx))continue;seen.add(idx);const b=blds[idx];if(x<b.minx-r||x>b.maxx+r||z<b.minz-r||z>b.maxz+r)continue;
      const q=closestOnPoly(b.p,x,z);const inside=inPoly(b.p,x,z);
      if(inside){const d=q.d||1;out.push({nx:(q.x-x)/d,nz:(q.z-z)/d,pen:q.d+r});}
      else if(q.d<r){const d=q.d||1;out.push({nx:(x-q.x)/d,nz:(z-q.z)/d,pen:r-q.d});}}}
  return out;}

/* =========================================================
   SEMÁFOROS (se apoyan en el suelo real cuando cargan)
   ========================================================= */
const CYCLE=34;
function light(g,t){const m=((t%CYCLE)+CYCLE)%CYCLE;if(g===0)return m<13?0:m<16?1:2;return m<17?2:m<30?0:m<33?1:2;}
const groupOf=(tx,tz)=>Math.abs(tx)>=Math.abs(tz)?0:1;
const stops=[];
{const seen=new Set();
 for(const e of E){for(const d of e.s){
   const add=(dir,s)=>{const P=travelPoint(e,dir,s);const g=groupOf(P.tx,P.tz);const st={e:e.i,dir,s,g,x:P.x,z:P.z,tx:P.tx,tz:P.tz,w:e.w,o:e.o,gy:null};(dir>0?e.sf:e.sb).push(st);
     const key=Math.round(P.x/2)+','+Math.round(P.z/2)+','+Math.round(Math.atan2(P.tz,P.tx)*2);if(!seen.has(key)){seen.add(key);stops.push(st);}};
   if(d>1)add(1,d);if(!e.o&&d<e.L-1)add(-1,e.L-d);}
  e.sf.sort((a,b)=>a.s-b.s);e.sb.sort((a,b)=>a.s-b.s);}}
const stopGrid=new Map();stops.forEach(s=>gridAdd(stopGrid,s.x,s.z,s.x,s.z,s));
const LAMP_ON=[C('#ff2a1a'),C('#ffb21a'),C('#2bff8a')].map(c=>c.multiplyScalar(2.2)),LAMP_OFF=[C('#2a0806'),C('#2a1e06'),C('#06200f')];
const lampMats=[0,1].map(()=>[0,1,2].map(k=>new THREE.MeshBasicMaterial({color:LAMP_OFF[k].clone(),toneMapped:false})));
const poleIM=(()=>{const g=new GB(),dark=C('#2c3330');g.add(new THREE.CylinderGeometry(0.07,0.08,3.3,8),mat4(0,1.65,0,1,1,1),dark);box(g,0,3.0,0,0.34,1.05,0.26,dark);box(g,0,3.0,-0.16,0.5,1.25,0.03,C('#1a1c1d'));
  const im=new THREE.InstancedMesh(g.geo(),std({vertexColors:true,roughness:0.5,metalness:0.3}),stops.length);im.frustumCulled=false;_m.makeScale(0,0,0);for(let i=0;i<stops.length;i++)im.setMatrixAt(i,_m);scene.add(im);return im;})();
const lampIM=[0,1].map(g=>[0,1,2].map(k=>{const n=stops.filter(s=>s.g===g).length;const im=new THREE.InstancedMesh(new THREE.SphereGeometry(0.11,10,8),lampMats[g][k],Math.max(1,n));im.frustumCulled=false;_m.makeScale(0,0,0);for(let i=0;i<Math.max(1,n);i++)im.setMatrixAt(i,_m);scene.add(im);return im;}));
{const cnt=[0,0];stops.forEach(s=>{s.li=cnt[s.g]++;});}
function placeStop(i){const s=stops[i];const side=s.w/2+0.9;const px=s.x-s.tz*side,pz=s.z+s.tx*side;const yaw=Math.atan2(s.tx,s.tz);
  poleIM.setMatrixAt(i,mat4(px,s.gy,pz,1,1,1,yaw));poleIM.instanceMatrix.needsUpdate=true;
  for(let k=0;k<3;k++){const im=lampIM[s.g][k];_m.makeTranslation(px-s.tx*0.17,s.gy+3.33-k*0.33,pz-s.tz*0.17);im.setMatrixAt(s.li,_m);im.instanceMatrix.needsUpdate=true;}}
let stopScan=0;
function groundStops(){if(!calibrated)return;let done=0;for(let n=0;n<stops.length&&done<3;n++){stopScan=(stopScan+1)%stops.length;const s=stops[stopScan];if(s.gy!==null)continue;
  if(Math.hypot(s.x-player.x,s.z-player.z)>180)continue;const y=groundAt(s.x-s.tz*(s.w/2+0.9),s.z+s.tx*(s.w/2+0.9),player.gy+40);done++;if(y!==null){s.gy=y;placeStop(stopScan);}}}
function updateLamps(t){for(let g=0;g<2;g++){const st=light(g,t);for(let k=0;k<3;k++)lampMats[g][k].color.copy(st===k?LAMP_ON[k]:LAMP_OFF[k]);}}

/* =========================================================
   JUGADOR (provisional): vuela libre por la ciudad hasta que lleguen los modelos del trineo
   ========================================================= */
const player={x:0,z:0,h:0,y:0,vx:0,vz:0,vy:0,speed:0,bank:0,pitch:0,gy:0,slope:0,steer:0};
const pg=new THREE.Group();scene.add(pg);
// trineo con los renos; Papá Noel realista se carga aparte (pesa más) y sustituye al dibujado
const TRINEO=crearTrineo();pg.add(TRINEO.grupo);
{const luz=new THREE.PointLight(C('#ffb35c'),45,20,1.4);luz.position.set(0,2.1,0.6);TRINEO.grupo.add(luz);}
{const rel=new THREE.PointLight(C('#9fb8ff'),30,14,1.4);rel.position.set(0,3.2,-3.5);TRINEO.grupo.add(rel);}   // luz de luna de relleno para que se vea el trineo por detrás
{const ren=new THREE.PointLight(C('#a9bfff'),60,16,1.2);ren.position.set(0,5,7);TRINEO.grupo.add(ren);}   // y otra sobre los renos   // la luz de los faroles ilumina el trineo de noche
{const L=modelLoader(),M_=n=>new Promise((ok,ko)=>L.load(import.meta.env.BASE_URL+'modelos/'+n,ok,undefined,ko));
  // trineo y los 9 renos; Papá Noel aparte (es lo que más pesa)
  Promise.all([M_('trineo.glb'),M_('reno.glb')]).then(([sl,rn])=>{TRINEO.ponerModelos(sl.scene,prepararReno(rn.scene));return Promise.all([M_('cascabel.glb'),M_('regalos.glb')]);})
    .then(([cb,rg])=>TRINEO.ponerAdornos(cb.scene,rg.scene)).catch(e=>console.warn('No se pudieron cargar el trineo, los renos o los adornos',e));
  M_('papanoel.glb').then(gl=>{const p=montarPapaNoel(gl.scene);if(p)TRINEO.ponerPapaNoel(p);}).catch(e=>console.warn('No se pudo cargar a Papá Noel',e));}

function placeOnRoad(x,z,heading){let best=null,bd=1e9;const cx=Math.floor((x-minX)/CELL),cz=Math.floor((z-minZ)/CELL);
  for(let rr=0;rr<6&&!best;rr++)for(let i=cx-rr;i<=cx+rr;i++)for(let j=cz-rr;j<=cz+rr;j++){if(i<0||j<0||i>=GW||j>=GH)continue;const L=sgrid.get(j*GW+i);if(!L)continue;
    for(const v of L){const e=E[Math.floor(v/100000)],k=v%100000;if(e.t==='service')continue;const ax=e.p[2*k],az=e.p[2*k+1],bx=e.p[2*k+2],bz=e.p[2*k+3];const dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz;if(L2<4)continue;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/L2,0.15,0.85);const qx=ax+dx*t,qz=az+dz*t;const d=Math.hypot(x-qx,z-qz);if(d<bd){bd=d;best={e,qx,qz,tx:dx/Math.sqrt(L2),tz:dz/Math.sqrt(L2)};}}}
  if(!best)return;let {tx,tz}=best;if(best.e.o===0&&heading!==undefined&&(Math.cos(heading)*tx+Math.sin(heading)*tz)<0){tx=-tx;tz=-tz;}
  const off=best.e.o?0:best.e.w/4;player.x=best.qx-tz*off;player.z=best.qz+tx*off;player.h=Math.atan2(tz,tx);player.vx=player.vz=0;
  if(calibrated){const y=groundAt(player.x,player.z,player.gy+30);if(y!==null)player.gy=y;}}
if(CFG.live){// calle buscada: el tramo con ese nombre más cerca del punto encontrado
 const want=(CFG.startStreet||'').toLowerCase();const usable=E.filter(e=>e.t!=='service'&&e.L>8);let c=usable.filter(e=>e.name&&e.name.toLowerCase()===want);if(!c.length)c=usable.length?usable:E;
 let st=null,bd=1e18;for(const e of c){const P=edgePoint(e,e.L/2);const d=P.x*P.x+P.z*P.z;if(d<bd){bd=d;st=e;}}
 if(st){const P=edgePoint(st,st.L/2);placeOnRoad(P.x,P.z,Math.atan2(P.tz,P.tx));}}
else if(CFG.key==='chiclana'){let st=null,d0=0,dir=1;const mar=E.filter(e=>/Maracaibo/.test(e.name));
 for(const e of mar)for(const f of E){if(f.name!=='Avenida de América')continue;if(f.a===e.a||f.b===e.a){st=e;dir=1;}else if(f.a===e.b||f.b===e.b){st=e;dir=-1;}}
 if(!st&&mar.length)st=mar[0];if(!st)st=E.slice().sort((a,b)=>b.L-a.L)[0];
 const d=dir>0?Math.min(30,st.L*0.5):Math.max(st.L-30,st.L*0.5);const P=edgePoint(st,d);placeOnRoad(P.x,P.z,Math.atan2(P.tz*dir,P.tx*dir));}
else {const st=E.filter(e=>/Eduardo Dato|Luis Montoto/.test(e.name)&&e.L>60).sort((a,b)=>b.L-a.L)[0]||E.slice().sort((a,b)=>b.L-a.L)[0];
 const P=edgePoint(st,st.L/2);placeOnRoad(P.x,P.z,Math.atan2(P.tz,P.tx));}

player.y=player.gy;   // se sale desde la calle: W para arrancar y Espacio para despegar

/* =========================================================
   ESTADO Y ENTRADA
   ========================================================= */
const game={started:false,cam:0,mapOpen:false,pausa:false,aPie:false,secuencia:null,autopiloto:null,santaSentado:true,modo:CFG.modo||'libre'};
function toast(title,body,info){const d=document.createElement('div');d.className='toast'+(info?' info':'');d.innerHTML=`<b>${title}</b>${body}`;$('toasts').appendChild(d);setTimeout(()=>d.remove(),info?2600:4800);
  while($('toasts').children.length>3)$('toasts').firstChild.remove();}
const keys={};
const enPantalla=()=>!game.started;
addEventListener('keydown',e=>{if(e.target&&(e.target.tagName==='BUTTON'||e.target.tagName==='INPUT'))return;keys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.repeat||enPantalla())return;
  if(e.code==='Escape'){if(performance.now()-pausaPorRaton<500)return;if(game.mapOpen)closeMap();else if(game.pausa)cerrarPausa();else abrirPausa();return;}
  if(game.pausa)return;
  if(e.code==='KeyC')cycleCam();if(e.code==='KeyG')cycleQuality();if(e.code==='KeyM')toggleSound();if(e.code==='KeyP')toggleMap();
  if(e.code==='KeyF')pulsarF();if(e.code==='KeyQ')abrirParacaidas();if(e.code==='KeyE')lanzarRegalo();if(e.code==='KeyL')velocidadLuz();});
addEventListener('keyup',e=>{keys[e.code]=false;});addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
const touch={L:false,R:false,G:false,B:false};
for(const [id,k] of[['tL','L'],['tR','R'],['tG','G'],['tB','B']]){const el=$(id);const on=v=>e=>{e.preventDefault();touch[k]=v;el.classList.toggle('on',v);};
  el.addEventListener('pointerdown',on(true));el.addEventListener('pointerup',on(false));el.addEventListener('pointercancel',on(false));el.addEventListener('pointerleave',on(false));}
function cycleCam(){game.cam=(game.cam+1)%3;toast(['Cámara de persecución','Vista en primera persona','Vista aérea'][game.cam],'',true);}
// R: vuelve a la calle más cercana, a 40 m de altura
for(const [id,fn] of[['bMap',()=>toggleMap()],['bCam',cycleCam],['bQual',()=>cycleQuality()]])$(id).onclick=()=>{fn();canvas.focus();};

/* =========================================================
   GPS DE TODA ESPAÑA: mapa por imágenes (teselas de © OpenStreetMap, sin clave)
   Las teselas ya vienen dibujadas, así que mover o alejar el mapa no da tirones. Se oscurecen al llegar para que casen con el HUD.
   ========================================================= */
const TILE_URL=(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const TILE_PX=256,TILE_MAXZ=19;
const tileCache=new Map();let tileLoads=0,tileNew=false;
function oscurecer(img){const c=document.createElement('canvas');c.width=img.naturalWidth||TILE_PX;c.height=img.naturalHeight||TILE_PX;const g=c.getContext('2d');
  if('filter' in g){g.filter='invert(1) hue-rotate(180deg) brightness(0.86) contrast(0.92) saturate(0.55)';}g.drawImage(img,0,0);return c;}
function getTile(z,x,y){const n=1<<z;if(x<0||y<0||x>=n||y>=n)return null;const k=z+'/'+x+'/'+y;let t=tileCache.get(k);
  if(t){t.used=performance.now();return t;}if(tileLoads>=10)return null;
  t={img:new Image(),ok:false,used:performance.now()};tileCache.set(k,t);tileLoads++;
  t.img.onload=()=>{try{t.img=oscurecer(t.img);}catch(_){}t.ok=true;tileLoads--;tileNew=true;};t.img.onerror=()=>{tileLoads--;setTimeout(()=>tileCache.delete(k),15000);};
  t.img.src=TILE_URL(z,x,y);
  if(tileCache.size>800){const arr=[...tileCache.entries()].sort((a,b)=>a[1].used-b[1].used);for(let i=0;i<200;i++)tileCache.delete(arr[i][0]);}
  return t;}
// coordenadas: latitud/longitud <-> plano del juego (exacto también lejos del origen)
function ll2local(lat,lon){return fix((lon-LON0)*KX,(LAT0-lat)*KZ);}
function local2ll(x,z){let px=x,pz=z;for(let i=0;i<5;i++){const r=fix(px,pz);px+=x-r[0];pz+=z-r[1];}return[LAT0-pz/KZ,LON0+px/KX];}
const t2lon=(x,z)=>x/(1<<z)*360-180,t2lat=(y,z)=>{const n=Math.PI-2*Math.PI*y/(1<<z);return 180/Math.PI*Math.atan(Math.sinh(n));};
const lon2t=(lon,z)=>(lon+180)/360*(1<<z),lat2t=(lat,z)=>{const r=lat*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*(1<<z);};
// zoom de teselas para que 1 píxel de la imagen sea más o menos 1 píxel de pantalla
function tileZoom(pxPerM){return clamp(Math.round(Math.log2(40075016*Math.cos(LAT0*Math.PI/180)*pxPerM/TILE_PX)),3,TILE_MAXZ);}
// dibuja las teselas que cubren el rectángulo (x0,z0)-(x1,z1) del juego; P pasa del juego al lienzo
function drawTiles(g,P,x0,z0,x1,z1,z){let tx0=1e9,ty0=1e9,tx1=-1e9,ty1=-1e9;
  for(const [x,y] of[[x0,z0],[x1,z0],[x0,z1],[x1,z1],[(x0+x1)/2,z0],[(x0+x1)/2,z1]]){const [la,lo]=local2ll(x,y);const tx=lon2t(lo,z),ty=lat2t(la,z);tx0=Math.min(tx0,tx);tx1=Math.max(tx1,tx);ty0=Math.min(ty0,ty);ty1=Math.max(ty1,ty);}
  const n=1<<z;tx0=Math.max(0,Math.floor(tx0));ty0=Math.max(0,Math.floor(ty0));tx1=Math.min(n-1,Math.floor(tx1));ty1=Math.min(n-1,Math.floor(ty1));
  if((tx1-tx0+1)*(ty1-ty0+1)>260)return 0;let drawn=0;
  for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){
    // si la tesela aún no ha llegado, se usa un trozo de una más grande que ya esté
    let t=getTile(z,tx,ty),sx=0,sy=0,sw=512;
    if(!t||!t.ok){t=null;for(let k=1;k<=5&&z-k>=0;k++){const p=tileCache.get((z-k)+'/'+(tx>>k)+'/'+(ty>>k));if(p&&p.ok){t=p;sw=512/(1<<k);sx=(tx-((tx>>k)<<k))*sw;sy=(ty-((ty>>k)<<k))*sw;break;}}}
    if(!t)continue;
    // lejos del punto de salida el plano del juego se curva: con poco zoom cada tesela se dibuja en trozos para que encajen
    const sub=z>=13?1:z>=10?2:z>=8?4:8,cell=512/sub,q=(t.img.naturalWidth||t.img.width||512)/512,G=[];
    for(let j=0;j<=sub;j++){const row=[];const la=t2lat(ty+j/sub,z);for(let i=0;i<=sub;i++)row.push(P(...ll2local(la,t2lon(tx+i/sub,z))));G.push(row);}
    for(let j=0;j<sub;j++)for(let i=0;i<sub;i++){const nw=G[j][i],ne=G[j][i+1],so=G[j+1][i];
      g.save();g.transform((ne[0]-nw[0])/cell,(ne[1]-nw[1])/cell,(so[0]-nw[0])/cell,(so[1]-nw[1])/cell,nw[0],nw[1]);
      g.drawImage(t.img,(sx+i*sw/sub)*q,(sy+j*sw/sub)*q,sw/sub*q,sw/sub*q,-0.6,-0.6,cell+1.2,cell+1.2);g.restore();}
    drawn++;}
  return drawn;}
setInterval(()=>{if(tileNew&&game.mapOpen){tileNew=false;drawBigMap();}},250);

/* mapa plano (proyección de Mercator, como Google Maps): vale para todo el mundo y nunca se ve inclinado */
const mX=lon=>(lon+180)/360,mY=lat=>{const r=clamp(lat,-85,85)*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2;};
const mLon=x=>x*360-180,mLat=y=>{const n=Math.PI-2*Math.PI*y;return 180/Math.PI*Math.atan(Math.sinh(n));};
function local2m(x,z){const [la,lo]=local2ll(x,z);return[mX(lo),mY(la)];}
const M_POR_U=40075016*Math.cos(LAT0*Math.PI/180);   // metros por unidad de Mercator a esta latitud
// teselas para una vista con centro (cx,cy) en Mercator y S píxeles por unidad (el mundo entero mide S píxeles)
function tilesMerc(g,cx,cy,S,W,H,dpr){const z=clamp(Math.round(Math.log2(S*dpr/TILE_PX)),2,TILE_MAXZ),n=1<<z,ts=S/n;
  const x0=Math.floor((cx-W/2/S)*n),x1=Math.floor((cx+W/2/S)*n),y0=Math.max(0,Math.floor((cy-H/2/S)*n)),y1=Math.min(n-1,Math.floor((cy+H/2/S)*n));
  if((x1-x0+1)*(y1-y0+1)>320)return 0;let drawn=0;
  for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){const wx=((tx%n)+n)%n;let t=getTile(z,wx,ty),sx=0,sy=0,sw=TILE_PX;
    if(!t||!t.ok){t=null;for(let k=1;k<=6&&z-k>=0;k++){const p=tileCache.get((z-k)+'/'+(wx>>k)+'/'+(ty>>k));if(p&&p.ok){t=p;sw=TILE_PX/(1<<k);sx=(wx-((wx>>k)<<k))*sw;sy=(ty-((ty>>k)<<k))*sw;break;}}}
    if(!t)continue;const q=(t.img.width||TILE_PX)/TILE_PX;g.drawImage(t.img,sx*q,sy*q,sw*q,sw*q,(tx/n-cx)*S+W/2-0.5,(ty/n-cy)*S+H/2-0.5,ts+1,ts+1);drawn++;}
  return drawn;}
/* minimapa */
const MS=0.55;const mmBase=document.createElement('canvas');mmBase.width=Math.ceil((maxX-minX)*MS);mmBase.height=Math.ceil((maxZ-minZ)*MS);
{const g=mmBase.getContext('2d');g.fillStyle='#232932';g.fillRect(0,0,mmBase.width,mmBase.height);const tp=(x,z)=>[(x-minX)*MS,(z-minZ)*MS];
 const fillP=(p,col)=>{g.fillStyle=col;g.beginPath();for(let k=0;k<p.length/2;k++){const [x,y]=tp(p[2*k],p[2*k+1]);k?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();g.fill();};
 for(const b of D.buildings)fillP(b.p,'#3a414c');g.lineCap='round';g.lineJoin='round';
 for(const e of E){g.strokeStyle=e.t==='primary'||e.t==='secondary'?'#e0a526':'#9aa0a8';g.lineWidth=Math.max(1.6,e.w*MS);g.beginPath();for(let k=0;k<e.n;k++){const [x,y]=tp(e.p[2*k],e.p[2*k+1]);k?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}}
const mm=$('mm'),mg=mm.getContext('2d');
function drawMinimap(){const W=mm.width,H=mm.height;mg.save();mg.clearRect(0,0,W,H);mg.beginPath();mg.arc(W/2,H/2,W/2,0,Math.PI*2);mg.clip();mg.fillStyle='#1a1f27';mg.fillRect(0,0,W,H);
  const S=1.35*MS*M_POR_U,[pmx,pmy]=local2m(player.x,player.z);
  if(!tilesMerc(mg,pmx,pmy,S,W,H,1)){mg.save();mg.translate(W/2,H/2);mg.scale(1.35,1.35);mg.translate(-(player.x-minX)*MS,-(player.z-minZ)*MS);mg.drawImage(mmBase,0,0);mg.restore();}
  const PX=(x,z)=>{const m=local2m(x,z);return[(m[0]-pmx)*S+W/2,(m[1]-pmy)*S+H/2];};drawGuide(PX);
  mg.restore();
  // la flecha gira con el trineo; el norte siempre arriba
  mg.save();mg.translate(W/2,H/2);mg.rotate(player.h+Math.PI/2);mg.fillStyle='#d0282e';mg.strokeStyle='#fff';mg.lineWidth=2;mg.beginPath();mg.moveTo(0,-13);mg.lineTo(9,10);mg.lineTo(0,5);mg.lineTo(-9,10);mg.closePath();mg.fill();mg.stroke();mg.restore();
  mg.fillStyle='#f4c55a';mg.font='700 22px "Chakra Petch", sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText('N',W/2,20);}

/* =========================================================
   VUELO PROVISIONAL (se cambiará por el del trineo)
   W/S avanzar y frenar, A/D girar, Espacio subir, Mayús bajar
   ========================================================= */
let prevX=player.x,prevZ=player.z,groundT=0;
const FLY={vmax:AJ.vmax/3.6,acc:Math.max(20,AJ.vmax/36),climb:16,sink:32,turn:1.5};
function stepPlayer(dt){if(!game.started)return 0;
  if(game.pausa)return player.speed;
  if(LUZ.activa){if(LUZ.fase==='tunel')return player.speed;const fx=Math.cos(player.h),fz=Math.sin(player.h);player.x+=fx*player.speed*dt;player.z+=fz*player.speed*dt;player.y+=player.vy*dt;if(player.y<player.gy)player.y=player.gy;player.pitch=lerp(player.pitch,clamp(player.vy*0.02,-0.2,0.2),Math.min(1,dt*3));return player.speed;}
  if(game.aPie||game.secuencia){// sin Papá Noel a los mandos el trineo se para y se queda flotando (o viene a buscarte)
    if(game.autopiloto)return autopiloto(dt);
    player.speed+=clamp(-player.speed,-FLY.acc*2*dt,FLY.acc*2*dt);player.vy=lerp(player.vy,0,Math.min(1,dt*3));player.steer=lerp(player.steer,0,Math.min(1,dt*4));
    player.bank=lerp(player.bank,0,Math.min(1,dt*3));player.pitch=lerp(player.pitch,0,Math.min(1,dt*3));
    const fx=Math.cos(player.h),fz=Math.sin(player.h);player.x+=fx*player.speed*dt;player.z+=fz*player.speed*dt;player.y+=player.vy*dt;if(player.y<player.gy)player.y=player.gy;return player.speed;}
  const up=keys.KeyW||keys.ArrowUp||touch.G,down=keys.KeyS||keys.ArrowDown||touch.B,left=keys.KeyA||keys.ArrowLeft||touch.L,right=keys.KeyD||keys.ArrowRight||touch.R;
  const rise=keys.Space,sink=keys.ShiftLeft||keys.ShiftRight;
  const target=(up?FLY.vmax:0)-(down?FLY.vmax*0.35:0);player.speed+=clamp(target-player.speed,-FLY.acc*1.5*dt,FLY.acc*dt);
  const steer=clamp((right?1:0)-(left?1:0)+MANDO.sx,-1,1);player.steer=lerp(player.steer,steer,Math.min(1,dt*4));player.h+=steer*FLY.turn*dt;player.bank=lerp(player.bank,steer*0.3*Math.min(1,Math.abs(player.speed)/10),Math.min(1,dt*3));
  player.pitch=lerp(player.pitch,clamp(player.vy*0.025,-0.25,0.25),Math.min(1,dt*3));
  {const m=clamp((rise?1:0)-(sink?1:0)+MANDO.sy,-1,1);player.vy=lerp(player.vy,m*(m<0?FLY.sink:FLY.climb),Math.min(1,dt*(m<0?3.5:2.5)));}
  const fx=Math.cos(player.h),fz=Math.sin(player.h);prevX=player.x;prevZ=player.z;
  player.vx=fx*player.speed;player.vz=fz*player.speed;player.x+=player.vx*dt;player.z+=player.vz*dt;player.y+=player.vy*dt;
  if(player.y<player.gy){player.y=player.gy;if(player.vy<0)player.vy=0;}   // las ruedas se apoyan en el suelo o en los tejados
  player.acc=0;return player.speed;}
// altura de lo que hay debajo (suelo o tejado), medida unas 15 veces por segundo
function updateGround(dt){if(!calibrated)return;groundT+=dt;if(groundT<1/15)return;groundT=0;const y=groundAt(player.x,player.z,player.y+3);if(y!==null)player.gy=y;}
// cómo se ve el trineo: cabeceo y alabeo con muelles (con algo de rebote), y en el aire sube y baja despacio
// como si flotara; volando rápido, pequeñas turbulencias
const VIS={t:0,p:0,pv:0,b:0,bv:0,y:0};
function placePlayerMesh(dt){if(LUZ.fase==='tunel')return;const d=Math.min(dt,0.05);VIS.t+=d;const T=VIS.t;
  const alt=player.y-player.gy,aire=clamp((alt-0.4)/2.5,0,1),v=Math.abs(player.speed),sv=clamp(v/30,0,1);
  const tp=clamp(player.vy*0.03,-0.38,0.38),kp=7,kb=6;VIS.pv+=((tp-VIS.p)*kp-VIS.pv*2*0.4*Math.sqrt(kp))*d;VIS.p+=VIS.pv*d;
  const tb=player.steer*0.34*clamp(v/10,0,1);VIS.bv+=((tb-VIS.b)*kb-VIS.bv*2*0.35*Math.sqrt(kb))*d;VIS.b+=VIS.bv*d;
  const n=(a,o)=>Math.sin(T*a+o)+Math.sin(T*a*1.73+o*2.1+1.3)*0.5;
  const bob=aire*(Math.sin(T*1.45)*0.26*(1-sv*0.7)+n(2.2,0)*0.07*sv);VIS.y=lerp(VIS.y,bob,Math.min(1,d*6));
  const roll=aire*(Math.sin(T*0.9+0.5)*0.035*(1-sv)+n(3.0,1)*0.014*sv),cab=aire*(Math.sin(T*1.45+0.9)*0.03*(1-sv)+n(1.8,2)*0.012*sv);
  pg.position.set(player.x,player.y+VIS.y,player.z);pg.rotation.set(0,Math.PI/2-player.h,0);TRINEO.grupo.rotation.set(-(VIS.p+cab),0,-(VIS.b+roll));
  TRINEO.animar(dt,player.speed,player.steer,player.vy,aire);}

/* sonido: cascabeles y viento (los archivos que pasó Antonio, en bucle). Solo suenan cuando el trineo se mueve */
const AUD={ctx:null,sal:null,on:true,b:{},n:{},fx:null};try{AUD.on=localStorage.getItem(PFX+'sonido')!=='off';}catch(_){}
function volGeneral(){return AUD.on?AJ.general/100:0;}
function iniciarSonido(){if(AUD.ctx)return;try{const ctx=new (window.AudioContext||window.webkitAudioContext)();AUD.ctx=ctx;
  AUD.sal=ctx.createGain();AUD.sal.gain.value=volGeneral();AUD.sal.connect(ctx.destination);AUD.fx=ctx.createGain();AUD.fx.gain.value=AJ.efectos/100;AUD.fx.connect(AUD.sal);
  for(const n of['cascabeles','viento']){const g=ctx.createGain();g.gain.value=0;g.connect(AUD.sal);AUD.n[n]=g;
    fetch(import.meta.env.BASE_URL+'sonidos/'+n+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>{const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.loopStart=0.06;src.loopEnd=buf.duration-0.06;src.connect(g);src.start(0,Math.random()*buf.duration*0.5);AUD.b[n]=src;}).catch(e=>console.warn('Sin sonido '+n,e));}
  }catch(e){console.warn('Sin sonido',e);}}
function updateSonido(dt,vel,vAire){if(!AUD.ctx)return;const t=AUD.ctx.currentTime;
  const v=game.started&&!game.pausa?Math.abs(vel):0,vw=Math.max(v,game.started&&!game.pausa?(vAire||0):0),mov=clamp((v-0.4)/6,0,1),alt=clamp((player.y-player.gy)/120,0,1);
  const vc=mov*(0.55+0.45*clamp(v/30,0,1))*AJ.cascabeles/100,vv=(Math.pow(clamp(vw/FLY.vmax,0,1),1.3)*0.9+alt*0.1*mov)*AJ.viento/100;
  AUD.n.cascabeles&&AUD.n.cascabeles.gain.setTargetAtTime(vc,t,0.15);AUD.n.viento&&AUD.n.viento.gain.setTargetAtTime(vv,t,0.3);
  if(AUD.b.cascabeles)AUD.b.cascabeles.playbackRate.setTargetAtTime(0.9+clamp(v/40,0,1)*0.25,t,0.3);if(AUD.b.viento)AUD.b.viento.playbackRate.setTargetAtTime(0.85+clamp(vw/FLY.vmax,0,1)*0.35,t,0.4);
  AUD.sal.gain.setTargetAtTime(volGeneral(),t,0.05);AUD.fx.gain.setTargetAtTime(AJ.efectos/100,t,0.05);}
// efectos sintetizados: entrega de regalo, lanzar, saltar
function sonar(tipo){const ctx=AUD.ctx;if(!ctx)return;const t0=ctx.currentTime;
  const nota=(f,t,d,v,forma)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=forma||'sine';o.frequency.value=f;g.gain.setValueAtTime(0,t0+t);g.gain.linearRampToValueAtTime(v,t0+t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t0+t+d);o.connect(g).connect(AUD.fx);o.start(t0+t);o.stop(t0+t+d+0.05);};
  if(tipo==='entrega'){[784,988,1175,1568].forEach((f,i)=>{nota(f,i*0.08,0.6,0.18);nota(f*2,i*0.08,0.3,0.05);});}
  else if(tipo==='lanzar'){const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(300,t0);o.frequency.exponentialRampToValueAtTime(900,t0+0.25);g.gain.setValueAtTime(0.12,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.3);o.connect(g).connect(AUD.fx);o.start(t0);o.stop(t0+0.35);}
  else if(tipo==='salto'){nota(520,0,0.15,0.08,'triangle');nota(780,0.05,0.2,0.06,'triangle');}
  else if(tipo==='fin'){[523,659,784,1047].forEach((f,i)=>nota(f,i*0.15,0.9,0.16));}
  else if(tipo==='tic'){nota(1400,0,0.06,0.08,'square');}
  else if(tipo==='para'){const n=Math.floor(ctx.sampleRate*0.9),b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,1.5);
    const src=ctx.createBufferSource();src.buffer=b;const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(350,t0);f.frequency.exponentialRampToValueAtTime(1500,t0+0.55);f.Q.value=0.7;
    const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(0.35,t0+0.4);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.9);src.connect(f).connect(g).connect(AUD.fx);src.start(t0);nota(68,0.45,0.4,0.35);}}
function toggleSound(){AUD.on=!AUD.on;try{localStorage.setItem(PFX+'sonido',AUD.on?'on':'off');}catch(_){}toast(AUD.on?'Sonido activado':'Sonido desactivado','',true);}

/* letrero de la calle */
let plaqT=0;
function updatePlaque(dt){plaqT+=dt;if(plaqT<0.25)return;plaqT=0;const nr=nearestRoad(player.x,player.z,player.h);
  if(nr&&nr.d<=nr.e.w/2+6){setKind(CFG.region);setStreet(nr.e.name||(nr.e.t==='service'?'Vía de servicio':'Calle sin nombre'),true);}
  else if(!dondeEstoy())setStreet('Sobrevolando la ciudad',false);}
// dónde estoy fuera de la zona descargada: pregunta a OpenStreetMap (Nominatim) cada pocos segundos si te has movido
const DONDE={x:1e9,z:1e9,t:0,busy:false,calle:'',lugar:'',ok:false};
function dondeEstoy(){if(!game.started)return false;const now=performance.now();
  if(!DONDE.busy&&now-DONDE.t>3500&&Math.hypot(player.x-DONDE.x,player.z-DONDE.z)>120){DONDE.busy=true;DONDE.t=now;DONDE.x=player.x;DONDE.z=player.z;
    const [la,lo]=local2ll(player.x,player.z);
    fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=17&accept-language=es&lat=${la.toFixed(5)}&lon=${lo.toFixed(5)}`)
      .then(r=>r.json()).then(j=>{const a=(j&&j.address)||{};DONDE.calle=a.road||a.pedestrian||'';DONDE.lugar=[a.city||a.town||a.village||a.municipality||a.hamlet||'',a.province||a.state||''].filter((v,i,arr)=>v&&arr.indexOf(v)===i).join(' · ');DONDE.ok=true;})
      .catch(()=>{}).finally(()=>{DONDE.busy=false;});}
  if(!DONDE.ok||Math.hypot(player.x-DONDE.x,player.z-DONDE.z)>600)return false;
  if(DONDE.lugar)setKind(DONDE.lugar);setStreet(DONDE.calle||'Fuera de la calzada',!!DONDE.calle);return true;}
let lastKind='';function setKind(k){if(k!==lastKind){lastKind=k;$('plaqueKind').textContent=k;}}
let lastStreet='';function setStreet(n,on){if(n!==lastStreet){lastStreet=n;$('street').textContent=n;}$('plaque').classList.toggle('off',!on);}

/* cámara: persecución con muelle amortiguado, primera persona y aérea libre; el ratón mueve la cámara y clic + arrastrar dirige */
const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();let camInit=false,introA=0;
const look={yaw:0,pitch:0,ty:0,tp:0,zoom:0,drag:false,lx:0,ly:0,idle:9};
const AER0={yaw:0,pitch:1.05,dist:90},aer={...AER0,base:null};
const MANDO={activo:false,x0:0,y0:0,sx:0,sy:0};   // clic + arrastrar: mando del trineo
canvas.addEventListener('pointerdown',e=>{if(!game.started||e.button!==0||e.pointerType==='touch')return;
  // el ratón queda «atrapado» en el juego: así la cámara gira sin tope y no se para en el borde de la pantalla
  if(!document.pointerLockElement&&canvas.requestPointerLock){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(_){}}MANDO.activo=true;MANDO.x0=e.clientX;MANDO.y0=e.clientY;MANDO.sx=0;MANDO.sy=0;try{canvas.setPointerCapture(e.pointerId);}catch(_){}});
canvas.addEventListener('pointermove',e=>{if(!game.started||game.pausa)return;
  if(MANDO.activo){if(document.pointerLockElement){MANDO.sx=clamp(MANDO.sx+(e.movementX||0)/140,-1,1);MANDO.sy=clamp(MANDO.sy+(e.movementY||0)/110,-1,1);}
    else{MANDO.sx=clamp((e.clientX-MANDO.x0)/140,-1,1);MANDO.sy=clamp((e.clientY-MANDO.y0)/110,-1,1);}return;}
  // sin clic: el ratón mueve la cámara
  const dx=-(e.movementX||0)*AJ.sens*(AJ.invertir?-1:1),dy=-(e.movementY||0)*AJ.sens*(AJ.invertir?-1:1);if(!dx&&!dy)return;
  if(game.cam===2){aer.yaw-=dx*0.005;aer.pitch=clamp(aer.pitch+dy*0.0035,0.3,1.53);}else{look.ty-=dx*0.005;look.tp=clamp(look.tp+dy*0.0035,-0.6,1.0);}look.idle=0;});
const endDrag=()=>{MANDO.activo=false;MANDO.sx=0;MANDO.sy=0;};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('pointerleave',()=>{look.idle=0;});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(game.cam===2)aer.dist=clamp(aer.dist*Math.exp(e.deltaY*0.0012),15,900);else look.zoom=clamp(look.zoom+e.deltaY*0.006,-4,25);},{passive:false});
canvas.addEventListener('dblclick',()=>{look.yaw=look.ty=0;look.pitch=look.tp=0;look.zoom=0;Object.assign(aer,AER0);});
const camRig={yaw:0,yv:0,f:1};const camRay=new THREE.Raycaster();camRay.firstHitOnly=true;const _cr0=new THREE.Vector3(),_crd=new THREE.Vector3();const _Y=new THREE.Vector3(0,1,0);
// a quién sigue la cámara: al trineo o a Papá Noel cuando va a pie (o se está bajando)
const _fo={x:0,y:0,z:0,h:0,gy:0},_fv=new THREE.Vector3(),_fd=new THREE.Vector3();
function foco(){if((game.aPie||game.secuencia&&!game.secuencia.frenar)&&PNPIE){PNPIE.grupo.updateWorldMatrix(true,false);PNPIE.grupo.getWorldPosition(_fv);
    if(game.aPie){_fo.h=PIE.h;_fo.gy=PIE.gy;}else{_fo.h=player.h;_fo.gy=player.gy;}_fo.x=_fv.x;_fo.y=_fv.y;_fo.z=_fv.z;return _fo;}
  _fo.x=player.x;_fo.y=player.y;_fo.z=player.z;_fo.h=player.h;_fo.gy=player.gy;return _fo;}
let camPara=0;
function updateCamera(dt,fs){camPara=lerp(camPara,PARA.on?1:0,Math.min(1,dt*1.5));const P=foco(),aPie=game.aPie||(game.secuencia&&!game.secuencia.frenar);const fx=Math.cos(P.h),fz=Math.sin(P.h);let px,py,pz,lx,ly,lz;const y0=P.y;
  look.idle+=dt;const held=keys.KeyB;
  if(Math.abs(look.ty)>Math.PI){const v=Math.round(look.ty/(2*Math.PI))*2*Math.PI;look.ty-=v;look.yaw-=v;}
  // si dejas el ratón quieto y el trineo va avanzando, la cámara vuelve poco a poco detrás
  const moviendo=Math.abs(game.aPie?PIE.vel:fs)>2;
  if(!held&&look.idle>2.5&&moviendo&&game.cam!==2){const k=Math.min(1,dt*1.2);look.ty=lerp(look.ty,0,k);look.tp=lerp(look.tp,0,k);}
  // el ratón llega a pequeños saltos: se suaviza un poco para que la cámara no tiemble
  const km=1-Math.exp(-dt*22);look.yaw+=(look.ty-look.yaw)*km;look.pitch+=(look.tp-look.pitch)*km;
  let yawUse=look.yaw;if(held)yawUse=Math.PI;
  if(!game.started){introA+=dt*0.08;const r=30;px=P.x+Math.cos(introA)*r;pz=P.z+Math.sin(introA)*r;py=y0+10;lx=P.x;ly=y0;lz=P.z;}
  else if(game.cam===0){camRig.yaw+=angDiff(camRig.yaw,P.h)*(1-Math.exp(-dt*5));   // sigue los giros del trineo con suavidad
    const cy=camRig.yaw+yawUse;
    const dist=(aPie?5.5+camPara*8-PIE.pic*0.8:12)+look.zoom+(aPie?0:clamp(Math.abs(fs)-15,0,60)*0.04),pa=(aPie?0.28:0.24)+look.pitch,a=cy+Math.PI;
    px=P.x+Math.cos(a)*dist*Math.cos(pa);pz=P.z+Math.sin(a)*dist*Math.cos(pa);py=y0+2.2+Math.sin(pa)*dist;
    lx=P.x+Math.cos(cy)*(aPie?1.5:5);ly=y0+(aPie?1.3+camPara*2.8:1.4);lz=P.z+Math.sin(cy)*(aPie?1.5:5);}   // mira hacia los renos
  else if(game.cam===1){let o;if(aPie&&PNPIE){o=new THREE.Vector3();PNPIE.huesos.cabeza.getWorldPosition(o);o.y+=0.12;o.x+=Math.cos(P.h)*0.25;o.z+=Math.sin(P.h)*0.25;}else{pg.updateMatrixWorld(true);o=TRINEO.ojos.clone();TRINEO.grupo.localToWorld(o);}px=o.x;py=o.y;pz=o.z;const a=P.h+yawUse,pp=-0.08-look.pitch*0.7;lx=px+Math.cos(a)*Math.cos(pp)*20;lz=pz+Math.sin(a)*Math.cos(pp)*20;ly=py+Math.sin(pp)*20;}
  else{if(aer.base===null)aer.base=P.h;aer.base+=angDiff(aer.base,P.h)*Math.min(1,dt*0.6);
    const dist=aer.dist,pa=aer.pitch,a=aer.base+Math.PI+aer.yaw,ah=Math.min(8,dist*0.08);px=P.x+Math.cos(a)*dist*Math.cos(pa);pz=P.z+Math.sin(a)*dist*Math.cos(pa);py=y0+Math.sin(pa)*dist;lx=P.x+fx*ah;ly=y0;lz=P.z+fz*ah;}
  const k=game.started&&game.cam!==2?1:Math.min(1,dt*(game.started?(look.drag?14:6):2));
  if(!camInit){camPos.set(px,py,pz);camLook.set(lx,ly,lz);camInit=true;}
  camPos.x=lerp(camPos.x,px,k);camPos.y=lerp(camPos.y,py,k);camPos.z=lerp(camPos.z,pz,k);const kl=game.started&&game.cam===0?1:Math.min(1,k*1.6);camLook.x=lerp(camLook.x,lx,kl);camLook.y=lerp(camLook.y,ly,kl);camLook.z=lerp(camLook.z,lz,kl);
  if(game.started&&camPos.y<P.gy+0.6)camPos.y=P.gy+0.6;
  // si entre el foco y la cámara hay un edificio, la cámara se acerca para no quedarse dentro
  if(game.started&&calibrated&&tiles&&game.cam!==1){_cr0.set(P.x,P.y+1.5,P.z);_crd.copy(camPos).sub(_cr0);const L=_crd.length();if(L>1.5){_crd.divideScalar(L);camRay.set(_cr0,_crd);camRay.far=L;
    const h=camRay.intersectObject(tiles.group,true);if(h.length&&h[0].distance>1.2&&h[0].distance<L){camPos.copy(_cr0).addScaledVector(_crd,h[0].distance-0.6);}}}
  {const qf=QUAL[qi].far,wf=game.started?Math.max(qf,(game.cam===2?aer.dist:P.y-P.gy)*8+1500):qf;if(camera.far!==wf){camera.far=wf;camera.updateProjectionMatrix();scene.fog.far=wf*0.95;scene.fog.near=wf*(wf>qf?0.75:0.55);}}
  TRINEO.verPapaNoel(game.santaSentado&&!(game.cam===1&&game.started&&!game.aPie&&!game.secuencia));if(PNPIE)PNPIE.grupo.children[0].visible=!(game.cam===1&&aPie);{const nr=game.cam===1&&game.started?0.05:0.3;if(camera.near!==nr){camera.near=nr;camera.updateProjectionMatrix();}}   // desde los ojos de Papá Noel no se le ve a él
  camera.position.copy(camPos);camera.up.copy(_Y);camera.lookAt(camLook);
  const fov=AJ.fov+(game.cam!==2&&!game.aPie?clamp(Math.abs(fs)-12,0,45)*0.16:0)+(game.cam!==2&&game.aPie?PIE.pic*clamp(-PIE.vy-12,0,40)*0.3:0)+(LUZ.fase==='entrada'?clamp(LUZ.t*25,0,30):0);if(Math.abs(camera.fov-fov)>0.05){camera.fov=lerp(camera.fov,fov,Math.min(1,dt*3));camera.updateProjectionMatrix();}
  sky.position.copy(camera.position);}

/* calidad: resolución, detalle del modelo de Google y distancia */
const QUAL=[{name:'Baja',pr:0.75,err:20,far:1500},{name:'Media',pr:1,err:8,far:3000},{name:'Alta',pr:1.25,err:4,far:5000},{name:'Ultra',pr:1.5,err:1.5,far:5000}];
let qi=isTouch?0:1;try{const v=localStorage.getItem(PFX+'g-calidad');if(v!==null&&!isNaN(+v))qi=clamp(+v,0,QUAL.length-1);}catch(_){}
let dyn=1;
function setPR(){renderer.setPixelRatio(Math.min(devicePixelRatio,QUAL[qi].pr)*dyn);resize();if(composer)tamComposer();}
function applyQuality(){const q=QUAL[qi];setPR();camera.far=q.far;camera.updateProjectionMatrix();scene.fog.far=q.far*0.95;scene.fog.near=q.far*0.55;if(tiles)tiles.errorTarget=q.err;$('bQual').firstChild.textContent='Calidad '+q.name.toLowerCase();}
function cycleQuality(){qi=(qi+1)%QUAL.length;dyn=1;try{localStorage.setItem(PFX+'g-calidad',String(qi));}catch(_){}applyQuality();toast('Calidad '+QUAL[qi].name.toLowerCase(),'',true);}
applyQuality();

/* atribución obligatoria de Google */
function updateAttribution(){if(!tiles)return;let txt='';try{const a=tiles.getAttributions?tiles.getAttributions():[];txt=a.filter(x=>x.type==='string').map(x=>x.value).join(' · ');}catch(_){}
  $('attr').textContent='Google'+(txt?' · '+txt:'')+' · Calles y GPS: © OpenStreetMap';}

/* =========================================================
   MAPA GRANDE: todas las calles con nombre, marcas y ruta guiada
   ========================================================= */
const BM={cx:0,cz:0,s:0.5,markers:[],dest:null,route:null,chk:0,drag:null,labels:null};game.mapOpen=false;
try{const sv=JSON.parse(localStorage.getItem('worldclaus-marcasLL')||'[]');if(Array.isArray(sv))BM.markers=sv.filter(p=>Array.isArray(p)&&p.length===2).map(([la,lo])=>{const q=ll2local(la,lo);return[Math.round(q[0]*10)/10,Math.round(q[1]*10)/10];});}catch(_){}
const bmc=$('bm'),bmx=bmc.getContext('2d');
function saveMarks(){try{localStorage.setItem('worldclaus-marcasLL',JSON.stringify(BM.markers.map(m=>local2ll(m[0],m[1]).map(v=>+v.toFixed(6)))));}catch(_){}}
// rótulos: para cada calle, los tramos más largos, separados entre sí
function buildLabels(){const by=new Map();for(const e of E){if(!e.name||e.t==='service')continue;if(!by.has(e.name))by.set(e.name,[]);by.get(e.name).push(e);}
  const L=[];for(const [nm,es] of by){es.sort((a,b)=>b.L-a.L);const placed=[];for(const e of es){if(e.L<35)break;const P=edgePoint(e,e.L/2);if(placed.some(q=>Math.hypot(q[0]-P.x,q[1]-P.z)<260))continue;
    placed.push([P.x,P.z]);let a=Math.atan2(P.tz,P.tx);if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;
    const major=/primary|secondary|tertiary/.test(e.t);L.push({nm,x:P.x,z:P.z,a,L:e.L,major});if(placed.length>=6)break;}}
  const by2=new Map();for(const c of CALLES){if(!c.n||c.L<35)continue;if(!by2.has(c.n))by2.set(c.n,[]);by2.get(c.n).push(c);}
  for(const [nm,cs] of by2){cs.sort((a,b)=>b.L-a.L);const placed=L.filter(l=>l.nm===nm).map(l=>[l.x,l.z]);for(const c of cs){const k=Math.max(0,Math.min(c.p.length/2-2,(c.p.length/4)|0));
    const x=(c.p[2*k]+c.p[2*k+2])/2,z=(c.p[2*k+1]+c.p[2*k+3])/2;if(placed.some(q=>Math.hypot(q[0]-x,q[1]-z)<260))continue;placed.push([x,z]);
    let a=Math.atan2(c.p[2*k+3]-c.p[2*k+1],c.p[2*k+2]-c.p[2*k]);if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;L.push({nm,x,z,a,L:c.L,major:!!CALLECOL[c.t]});if(placed.length>=6)break;}}
  L.sort((a,b)=>(b.major-a.major)||(b.L-a.L));return L;}
const ROADCOL_MAP={primary:'#e0a526',primary_link:'#e0a526',secondary:'#d8b45a',secondary_link:'#d8b45a',tertiary:'#cfc7a6',tertiary_link:'#cfc7a6'};
function drawBigMap(){const dpr=Math.min(2,devicePixelRatio||1),W=bmc.clientWidth,H=bmc.clientHeight;if(bmc.width!==Math.round(W*dpr)){bmc.width=Math.round(W*dpr);bmc.height=Math.round(H*dpr);}
  const g=bmx;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#12161d';g.fillRect(0,0,W,H);const S=BM.S;
  const PM=(mx,my)=>[(mx-BM.mx)*S+W/2,(my-BM.my)*S+H/2],L=(x,z)=>PM(...local2m(x,z));
  const conTeselas=tilesMerc(g,BM.mx,BM.my,S,W,H,dpr)>0;
  if(!conTeselas&&S/M_POR_U>0.05){g.lineCap='round';g.lineJoin='round';
    for(const pass of[0,1])for(const e of E){const col=ROADCOL_MAP[e.t];if(pass===0&&col||pass===1&&!col)continue;g.strokeStyle=col||(e.t==='service'?'#4a5260':'#9aa3ae');g.lineWidth=Math.max(1.2,e.w*S/M_POR_U);
      g.beginPath();for(let k=0;k<e.n;k++){const [x,y]=L(e.p[2*k],e.p[2*k+1]);k?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}}
  // ruta guiada
  if(BM.route){g.strokeStyle='rgba(61,170,255,.95)';g.lineWidth=Math.max(4,6*S/M_POR_U);g.lineCap='round';g.lineJoin='round';g.beginPath();BM.route.forEach((p,i)=>{const [x,y]=L(p[0],p[1]);i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();}
  // marcas y jugador
  g.textAlign='center';g.textBaseline='middle';
  for(const [i,m] of BM.markers.entries()){const [x,y]=L(m[0],m[1]);const act=BM.dest&&BM.dest[0]===m[0]&&BM.dest[1]===m[1];g.fillStyle=act?'#3daaff':'#e0a526';g.strokeStyle='#fff';g.lineWidth=2;
    g.beginPath();g.arc(x,y-14,8,Math.PI,0);g.lineTo(x,y);g.closePath();g.fill();g.stroke();g.fillStyle='#12161d';g.font='700 10px Manrope,sans-serif';g.fillText(String(i+1),x,y-14);}
  const [px,py]=L(player.x,player.z);g.save();g.translate(px,py);g.rotate(player.h+Math.PI/2);g.fillStyle='#d0282e';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-12);g.lineTo(8,9);g.lineTo(0,5);g.lineTo(-8,9);g.closePath();g.fill();g.stroke();g.restore();
  const lejos=BM.dest&&Math.hypot(BM.dest[0],BM.dest[1])>LEJOS;
  $('bmInfo').textContent=BM.dest?(lejos?'Marca lejana: viaja con la velocidad de la luz (L) y se cargará la ciudad de allí':BM.route?`Ruta: ${fmtDist(routeLen())} hasta la marca`:'Marca puesta'):(BM.markers.length?'Toca una marca para ir allí, o en el mapa para añadir otra':'Haz clic en cualquier sitio del mapa para marcarlo');}
const fmtDist=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':Math.round(d/10)*10+' m';
function routeLen(){if(!BM.route)return 0;let d=0;for(let i=1;i<BM.route.length;i++)d+=Math.hypot(BM.route[i][0]-BM.route[i-1][0],BM.route[i][1]-BM.route[i-1][1]);return d;}
// ruta más corta por las calles, respetando las direcciones prohibidas (Dijkstra)
function planRoute(tx,tz){const nr=nearestRoad(player.x,player.z,player.h);if(!nr)return null;const e0=nr.e;const along=Math.cos(player.h)*nr.tx+Math.sin(player.h)*nr.tz;const d0=e0.o?1:(along>=0?1:-1);
  const start=d0>0?e0.b:e0.a;let tr=null;{let best=1e9;for(const e of E){if(e.t==='service')continue;for(let k=0;k<e.n;k+=2){const d=Math.hypot(e.p[2*k]-tx,e.p[2*k+1]-tz);if(d<best){best=d;tr=e;}}}}
  if(!tr)return null;const goals=new Set([tr.a,tr.b]);
  const dist=new Float64Array(NN).fill(Infinity),prev=new Int32Array(NN).fill(-1),pe=new Int32Array(NN).fill(-1),pd=new Int8Array(NN);dist[start]=0;
  const heap=[[0,start]];const push=(c,n)=>{heap.push([c,n]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
  const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return t;};
  let goal=-1;while(heap.length){const [c,n]=pop();if(c>dist[n])continue;if(goals.has(n)){goal=n;break;}
    for(const o of dep[n]){const e=E[o.e];const to=o.dir>0?e.b:e.a;const nc=c+e.L*(e.t==='service'?1.8:e.t==='residential'?1.1:1);if(nc<dist[to]){dist[to]=nc;prev[to]=n;pe[to]=o.e;pd[to]=o.dir;push(nc,to);}}}
  if(goal<0)return null;const chain=[];for(let n=goal;n!==start;n=prev[n])chain.push([pe[n],pd[n]]);chain.reverse();
  const pts=[[player.x,player.z],[NX[2*start],NX[2*start+1]]];for(const [ei,dr] of chain){const e=E[ei];for(let k=1;k<e.n;k++){const q=dr>0?k:e.n-1-k;pts.push([e.p[2*q],e.p[2*q+1]]);}}pts.push([tx,tz]);return pts;}
// ruta por las calles cargadas solo si llega de verdad a la marca; si la marca queda lejos de ellas, la ruta es por carretera (OSRM)
function rutaLocal(tx,tz){const r=planRoute(tx,tz);if(!r||r.length<3)return null;const q=r[r.length-2];return Math.hypot(q[0]-tx,q[1]-tz)<80?r:null;}
function setDest(m){BM.dest=m;BM.route=m&&Math.hypot(m[0],m[1])<=LEJOS?rutaLocal(m[0],m[1]):null;BM.chk=0;BM.ext=false;if(m&&!BM.route&&Math.hypot(m[0]-player.x,m[1]-player.z)<60000&&Math.hypot(m[0],m[1])<=LEJOS*4)rutaLejana(m);}
// marca fuera de la zona cargada: la ruta por carretera la calcula OSRM (OpenStreetMap) y se dibuja igual en el minimapa y el mapa grande
let osrmT=0,osrmBusy=false;
async function rutaLejana(m){if(osrmBusy||(BM.osrmFor===m&&performance.now()-osrmT<8000))return;BM.osrmFor=m;osrmBusy=true;osrmT=performance.now();
  try{const [la1,lo1]=local2ll(player.x,player.z),[la2,lo2]=local2ll(m[0],m[1]);
    const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${lo1.toFixed(6)},${la1.toFixed(6)};${lo2.toFixed(6)},${la2.toFixed(6)}?overview=full&geometries=geojson`);
    const j=await r.json();const c=j.routes&&j.routes[0]&&j.routes[0].geometry.coordinates;
    if(!c||BM.dest!==m)throw new Error('sin ruta');
    const pts=[[player.x,player.z]];for(const [lo,la] of c){const q=ll2local(la,lo);pts.push([q[0],q[1]]);}pts.push([m[0],m[1]]);
    BM.route=pts;BM.ext=true;if(game.mapOpen)drawBigMap();}
  catch(e){if(BM.dest===m&&!BM.route)toast('Sin ruta','No encuentro un camino por carretera hasta esa marca.',true);}
  finally{osrmBusy=false;if(BM.dest&&BM.dest!==m&&!BM.route)rutaLejana(BM.dest);}}
// teletransporte a la marca elegida: el suelo se vuelve a medir cuando llega la ciudad de allí
const LEJOS=4000;
function saltoLejano(x,z){const [la,lo]=local2ll(x,z);try{sessionStorage.setItem('worldclaus-salto',JSON.stringify({lat:la,lon:lo,modo:game.modo||'libre'}));}catch(_){}
  saveMarks();toast('Viajando…','Cargando la ciudad de allí.',true);setTimeout(()=>{location.href=location.pathname+location.search;},250);}
function teleport(x,z,silencio){if(Math.hypot(x,z)>LEJOS){saltoLejano(x,z);return;}player.x=x;player.z=z;prevX=x;prevZ=z;player.vx=player.vz=0;player.speed=0;player.vy=0;
  // el plano del juego es tangente a la Tierra en el punto de salida: lejos, el suelo queda muy por debajo (d²/2R). Se estima y luego se mide
  const d=Math.hypot(x,z);player.gy=player.gyT=-(d*d)/(2*6371000);player.slope=player.slopeT=0;
  const y=groundAt(x,z,player.gy+3000,9000);if(y!==null)player.gy=player.gyT=y;player.snapPending=true;player.snapHit=false;player.snapT=0;player.snapN=0;
  const [la,lo]=local2ll(x,z);alturaSuelo(la,lo).then(h=>{if(player.snapPending&&!player.snapHit){player.gy=player.gyT=-(d*d)/(2*6371000)+(h-H0);player.y=player.gy+40;}});
  player.y=player.gy+40;setDest(null);if(game.mapOpen)closeMap();if(!silencio)toast('Teletransporte','Ya estás en la marca. La ciudad de allí tarda unos segundos en cargar.',true);}
function updateSnap(dt){if(!player.snapPending||!tiles)return;player.snapT+=dt;player.snapN=(player.snapN||0)+1;if(player.snapN%(LUZ.fase==='tunel'?3:10))return;
  const y=groundAt(player.x,player.z,player.gy+3000,9000);if(y!==null){player.snapHit=true;if(Math.abs(y-player.gy)>0.5){player.gy=player.gyT=y;if(LUZ.fase==='tunel'||player.y<y+3)player.y=y+40;}const st=tiles.stats||{};if(!(st.downloading>0||st.parsing>0||st.queued>0)||player.snapT>40){player.snapPending=false;player.snapHit=false;}}
  else if(player.snapT>60){player.snapPending=false;}}
function openMap(){if(!game.started)return;game.mapOpen=true;[BM.mx,BM.my]=local2m(player.x,player.z);if(!BM.opened){BM.S=0.9*M_POR_U;BM.opened=true;}$('bigmap').hidden=false;drawBigMap();}
function closeMap(){game.mapOpen=false;$('bigmap').hidden=true;canvas.focus();}
function toggleMap(){game.mapOpen?closeMap():openMap();}
bmc.addEventListener('wheel',e=>{e.preventDefault();const r=bmc.getBoundingClientRect(),mx=e.clientX-r.left-r.width/2,my=e.clientY-r.top-r.height/2;const wx=BM.mx+mx/BM.S,wy=BM.my+my/BM.S;
  BM.S=clamp(BM.S*Math.exp(-e.deltaY*0.0015),TILE_PX*3,TILE_PX*(1<<20));BM.mx=wx-mx/BM.S;BM.my=wy-my/BM.S;drawBigMap();},{passive:false});
bmc.addEventListener('pointerdown',e=>{BM.drag={x:e.clientX,y:e.clientY,mx:BM.mx,my:BM.my,moved:false};try{bmc.setPointerCapture(e.pointerId);}catch(_){}});
bmc.addEventListener('pointermove',e=>{const d=BM.drag;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.moved=true;if(d.moved){BM.mx=d.mx-dx/BM.S;BM.my=clamp(d.my-dy/BM.S,0,1);drawBigMap();}});
bmc.addEventListener('pointerup',e=>{const d=BM.drag;BM.drag=null;if(!d||d.moved)return;const r=bmc.getBoundingClientRect();const sx=e.clientX-r.left,sy=e.clientY-r.top;
  const hit=BM.markers.findIndex(m=>{const q=local2m(m[0],m[1]);return Math.hypot((q[0]-BM.mx)*BM.S+r.width/2-sx,(q[1]-BM.my)*BM.S+r.height/2-14-sy)<14;});
  if(hit>=0){const m=BM.markers[hit];if(BM.dest&&BM.dest[0]===m[0]&&BM.dest[1]===m[1]){BM.markers.splice(hit,1);setDest(null);}else setDest(m);}
  else{const mxp=BM.mx+(sx-r.width/2)/BM.S,myp=BM.my+(sy-r.height/2)/BM.S;let lo=mLon(mxp);lo=((lo+540)%360)-180;const q=ll2local(mLat(myp),lo);const m=[Math.round(q[0]*10)/10,Math.round(q[1]*10)/10];
    BM.markers.push(m);if(BM.markers.length>12)BM.markers.shift();setDest(m);}
  saveMarks();drawBigMap();});
$('bmClose').onclick=closeMap;$('bmGo').onclick=()=>{if(!BM.dest)return;closeMap();velocidadLuz();};$('bmClear').onclick=()=>{BM.markers=[];setDest(null);saveMarks();drawBigMap();};$('bmCenter').onclick=()=>{[BM.mx,BM.my]=local2m(player.x,player.z);drawBigMap();};
$('mmwrap').onclick=openMap;
// guía en el minimapa y seguimiento de la ruta mientras conduces
function drawGuide(PX){if(BM.route){mg.strokeStyle='rgba(61,170,255,.95)';mg.lineWidth=5;mg.lineJoin='round';mg.lineCap='round';mg.beginPath();BM.route.forEach((p,i)=>{const [x,y]=PX(p[0],p[1]);i?mg.lineTo(x,y):mg.moveTo(x,y);});mg.stroke();}
  for(const m of BM.markers){const act=BM.dest&&BM.dest[0]===m[0]&&BM.dest[1]===m[1];mg.fillStyle=act?'#3daaff':'#e0a526';mg.strokeStyle='#fff';mg.lineWidth=2;const [x,y]=PX(m[0],m[1]);mg.beginPath();mg.arc(x,y,act?7:5.5,0,7);mg.fill();mg.stroke();}}
function updateGuide(dt){$('bmGo').hidden=!BM.dest;if(game.mapOpen){drawBigMap();return;}if(!BM.dest||!BM.route){$('dest').hidden=true;return;}BM.chk+=dt;
  const dEnd=Math.hypot(player.x-BM.dest[0],player.z-BM.dest[1]);if(dEnd<22){toast('Has llegado','Estás en la marca.',true);setDest(null);$('dest').hidden=true;return;}
  if(BM.chk>1){BM.chk=0;// recorta lo ya recorrido y recalcula si te sales
    let bi=0,bd=1e9;for(let i=0;i<BM.route.length;i++){const d=Math.hypot(BM.route[i][0]-player.x,BM.route[i][1]-player.z);if(d<bd){bd=d;bi=i;}}
    if(bd>(BM.ext?120:35)){if(BM.ext){BM.route=[[player.x,player.z]].concat(BM.route.slice(bi));rutaLejana(BM.dest);}else{const r2=rutaLocal(BM.dest[0],BM.dest[1]);if(r2)BM.route=r2;else{BM.ext=true;rutaLejana(BM.dest);}}}else if(bi>0){BM.route=[[player.x,player.z]].concat(BM.route.slice(bi+1));}}
  $('dest').hidden=false;$('destTxt').textContent=fmtDist(routeLen());}
if(BM.markers.length)setTimeout(()=>{},0);


/* =========================================================
   PAPÁ NOEL A PIE: se baja del trineo con el saco, anda, salta, vuela con magia y vuelve a subir
   ========================================================= */
let PNPIE=null;
const PIE={x:0,z:0,y:0,h:0,vy:0,vel:0,gy:0,aire:false,giro:0,flota:false,pic:0,ang:1.2,impacto:0};
const SACO={enMano:false,espalda:false,padre:null,soltando:0};
// el saco a la espalda: tamaño, giro (la borla hacia fuera) y sitio respecto a los omóplatos
const SACO_ESP={esc:0.64,q:new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08,Math.PI,0)),pos:new THREE.Vector3(0,0.12,0.12)};
setTimeout(()=>modelLoader().load(import.meta.env.BASE_URL+'modelos/papanoel-de-pie.glb',gl=>{PNPIE=crearPapaNoelPie(prepararPapaNoelPie(gl.scene));PNPIE.grupo.visible=false;scene.add(PNPIE.grupo);},undefined,e=>console.warn('No se pudo cargar a Papá Noel de pie',e)),2500);
const ss01=(a,b,t)=>{const k=clamp((t-a)/(b-a),0,1);return k*k*(3-2*k);};
const _p1=new THREE.Vector3(),_p2=new THREE.Vector3(),_q1=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_s1=new THREE.Vector3(),_e1=new THREE.Euler();
const ASIENTO=[0,1.3,0.16],DETRAS=[0,1.3,-0.3],SALIDA=[0.36,1.3,-0.3];
// el saco cuelga de la mano, inclinado hacia la espalda y balanceándose al andar
function colgarSaco(dt){const sa=TRINEO.saco;if(!sa)return;
  if(SACO.enMano){sa.position.lerp(_p1.set(0,0,0),Math.min(1,dt*7));const pa=sa.parent;pa.updateWorldMatrix(true,false);pa.matrixWorld.decompose(_p2,_q1,_s1);
    PNPIE.grupo.getWorldQuaternion(_q2);const sw=Math.sin(simT*5.2)*0.08*clamp(Math.abs(PIE.vel)/3,0,1);_q2.multiply(_q3.setFromEuler(_e1.set(0.6+sw,0,sw*0.6)));
    sa.quaternion.slerp(_q1.invert().multiply(_q2),Math.min(1,dt*8));sa.scale.setScalar(TRINEO.sacoSitio.esc/_s1.x);}
  else if(SACO.espalda){const k=Math.min(1,dt*7);sa.position.lerp(SACO_ESP.pos,k);sa.parent.getWorldScale(_s1);sa.scale.setScalar(SACO_ESP.esc/_s1.x);
    // rebota un poco al andar y se queda atrás al caer
    const pasos=PIE.aire?0:clamp(Math.abs(PIE.vel)/3,0,1),bote=Math.sin(simT*(PIE.vel>5?11:7))*0.05*pasos,cae=PIE.aire&&!PARA.on?clamp(-PIE.vy/40,0,1)*0.25:0;
    _q2.copy(SACO_ESP.q).multiply(_q3.setFromEuler(_e1.set(bote-cae,0,Math.sin(simT*3.5)*0.03*pasos)));sa.quaternion.slerp(_q2,k);}
  else if(SACO.soltando>0){SACO.soltando-=dt;const k=Math.min(1,dt*6);sa.position.lerp(TRINEO.sacoSitio.pos,k);sa.quaternion.slerp(_q1.identity(),k);sa.scale.lerp(_s1.setScalar(TRINEO.sacoSitio.esc),k);}}
function cogerSaco(){const sa=TRINEO.saco;if(!sa||SACO.enMano)return;SACO.padre=SACO.padre||sa.parent;PNPIE.agarre.attach(sa);SACO.enMano=true;}
function alaEspalda(){const sa=TRINEO.saco;if(!sa)return;SACO.padre=SACO.padre||sa.parent;PNPIE.espalda.attach(sa);SACO.enMano=false;SACO.espalda=true;}
function deLaEspalda(){const sa=TRINEO.saco;if(!sa||!SACO.espalda)return;PNPIE.agarre.attach(sa);SACO.espalda=false;SACO.enMano=true;}
function dejarSaco(){const sa=TRINEO.saco;if(!sa||!SACO.enMano)return;SACO.padre.attach(sa);SACO.enMano=false;SACO.soltando=1.2;}
// F: bajarse o subirse
function pulsarF(){if(!game.started||game.pausa||game.secuencia||LUZ.activa)return;
  if(!PNPIE||!TRINEO.saco){toast('Un momento','Papá Noel se está preparando para bajar…',true);return;}
  if(!game.aPie){game.secuencia={tipo:'bajar',t:0,frenar:true};if(Math.abs(player.speed)>2)toast('Frenando','Papá Noel se baja en cuanto pare el trineo.',true);return;}
  const d=Math.hypot(player.x-PIE.x,player.z-PIE.z);
  if(d<4&&Math.abs(player.y-PIE.y)<1.6)empezarSubir();
  else{game.autopiloto={};toast('¡Trineo!','Los renos vienen a buscarte.',true);}}
function empezarSubir(){game.autopiloto=null;if(PARA.on)cerrarParacaidas();PIE.pic=0;pg.updateMatrixWorld(true);TRINEO.grupo.attach(PNPIE.grupo);const g=PNPIE.grupo;
  game.secuencia={tipo:'subir',t:0,p0:g.position.clone(),y0:g.rotation.y};}
// los renos vuelan solos hasta Papá Noel y aterrizan con él a la izquierda del trineo
function autopiloto(dt){const lx=Math.sin(PIE.h),lz=-Math.cos(PIE.h);const tx=PIE.x-2.4*lx,tz=PIE.z-2.4*lz;
  const dx=tx-player.x,dz=tz-player.z,d=Math.hypot(dx,dz);
  const v=Math.min(FLY.vmax*0.7,2+d*0.9);const hd=d>3?Math.atan2(dz,dx):PIE.h;const e=angDiff(player.h,hd);
  player.steer=lerp(player.steer,clamp(e*2,-1,1),Math.min(1,dt*4));player.h+=clamp(e,-2.2*dt,2.2*dt);
  const ty=d>35?Math.max(player.gy+14,PIE.y+14):PIE.y;player.vy=clamp((ty-player.y)*1.5,-12,12);player.y+=player.vy*dt;if(player.y<player.gy)player.y=player.gy;
  const st=Math.min(d,v*dt);player.x+=dx/(d||1)*st;player.z+=dz/(d||1)*st;player.speed=d>1?v:0;player.pitch=lerp(player.pitch,clamp(player.vy*0.02,-0.2,0.2),Math.min(1,dt*3));player.bank=lerp(player.bank,player.steer*0.25,Math.min(1,dt*3));
  if(d<0.5&&Math.abs(player.y-PIE.y)<0.4&&Math.abs(angDiff(player.h,PIE.h))<0.1){player.speed=0;player.vy=0;player.h=PIE.h;empezarSubir();}
  return player.speed;}
function ponerLocal(p,yaw){PNPIE.grupo.position.set(p[0],p[1],p[2]);PNPIE.grupo.rotation.set(0,yaw,0);}
const mezcla=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
function updateSecuencia(dt){const S=game.secuencia;if(!S||game.pausa||!PNPIE)return;const g=PNPIE.grupo;
  if(S.tipo==='bajar'){
    if(S.frenar){if(Math.abs(player.speed)>1)return;S.frenar=false;game.santaSentado=false;TRINEO.grupo.add(g);g.visible=true;ponerLocal(ASIENTO,0);}
    S.t+=dt;const t=S.t;const alt=player.y-player.gy;
    let pos=ASIENTO,yaw=0;const e={vel:0,agache:0,alcance:0,carga:SACO.enMano?1:0,aire:0};
    e.agache=1-ss01(0,0.5,t);
    if(t>0.5){const k=ss01(0.5,1.05,t);pos=mezcla(ASIENTO,DETRAS,k);yaw=k*Math.PI;e.vel=t<1.05?1.2:0;}
    if(t>1.1){e.agache=ss01(1.1,1.6,t)*(1-ss01(1.65,2.3,t));e.alcance=e.agache;if(t>=1.6&&!SACO.enMano&&!SACO.espalda)cogerSaco();e.carga=ss01(1.65,2.3,t);}
    // se lo echa a la espalda: lo tiene un momento por encima del hombro, lo suelta detrás y baja el brazo
    if(t>2.3){if(t>=2.5&&SACO.enMano)alaEspalda();e.carga=1-ss01(2.5,2.9,t);e.agache=0;e.alcance=0;}
    const u=t-0.6;
    if(u>2.3){yaw=Math.PI-ss01(2.3,2.6,u)*Math.PI/2;pos=mezcla(DETRAS,SALIDA,ss01(2.3,2.6,u));e.vel=u<2.6?1:0;}
    if(u>2.6){if(!S.salto){S.salto=true;sonar('salto');S.alto=alt<3;S.fin=S.alto?[2.2,(player.gy-player.y),-0.3]:[2.1,0.7,-0.3];S.dur=S.alto?0.7:0.45;}
      const k=clamp((u-2.6)/S.dur,0,1);const p=mezcla(SALIDA,S.fin,k);p[1]+=Math.sin(k*Math.PI)*0.9;pos=p;yaw=Math.PI/2;e.aire=k<1?1:0;
      if(k>=1){// ya está fuera: pasa a ser libre en el mundo
        g.updateWorldMatrix(true,false);g.getWorldPosition(_p1);const fw=g.getWorldDirection(_p2);scene.attach(g);
        PIE.x=_p1.x;PIE.z=_p1.z;PIE.y=_p1.y;PIE.h=Math.atan2(fw.z,fw.x);PIE.vy=S.alto?0:-2;PIE.vel=0;PIE.aire=!S.alto;PIE.gy=S.alto?_p1.y:player.gy;
        game.secuencia=null;game.aPie=true;camInit=false;
        toast('¡Con el saco a la espalda!','Anda con W A S D, Mayús para correr, Espacio para saltar (mantén en el aire para volar con magia). Si caes desde alto, Q abre el paracaídas. E deja un regalo, F llama al trineo.',true);return;}}
    ponerLocal(pos,yaw);PNPIE.animar(dt,e);return;}
  if(S.tipo==='subir'){S.t+=dt;const t=S.t;const e={vel:0,agache:0,alcance:0,carga:SACO.enMano?1:0,aire:0};let pos=[S.p0.x,S.p0.y,S.p0.z],yaw=S.y0;
    const haciaSalida=Math.atan2(SALIDA[0]-S.p0.x,SALIDA[2]-S.p0.z);
    yaw=S.y0+angDiff(S.y0,haciaSalida)*ss01(0,0.3,t);
    if(t>0.3){if(!S.salto){S.salto=true;sonar('salto');}const k=ss01(0.3,1.0,t);pos=mezcla(pos,SALIDA,k);pos[1]+=Math.sin(k*Math.PI)*0.8;e.aire=t<1.0?1:0;}
    if(t>1.0){yaw=haciaSalida+angDiff(haciaSalida,Math.PI)*ss01(1.0,1.3,t);pos=mezcla(SALIDA,DETRAS,ss01(1.0,1.3,t));e.vel=t<1.3?1:0;}
    // echa la mano por encima del hombro, coge el saco de la espalda y lo baja hasta su sitio
    if(t>1.3){e.carga=ss01(1.3,1.6,t);if(t>=1.55&&SACO.espalda)deLaEspalda();}
    if(t>1.65){e.carga=1-ss01(1.65,2.25,t);e.agache=ss01(1.75,2.25,t)*(1-ss01(2.3,2.75,t));e.alcance=e.agache;if(t>=2.25&&SACO.enMano)dejarSaco();}
    if(t>2.75){const k=ss01(2.75,3.25,t);yaw=Math.PI*(1-k);pos=mezcla(DETRAS,ASIENTO,k);e.vel=t<3.25?1.2:0;}
    if(t>3.25){e.agache=ss01(3.25,3.65,t)*0.9;}
    if(t>3.65){g.visible=false;scene.attach(g);game.santaSentado=true;game.aPie=false;game.secuencia=null;camInit=false;toast('¡Al trineo!','W para avanzar, Espacio para subir.',true);return;}
    ponerLocal(pos,yaw);PNPIE.animar(dt,e);}}
function updatePie(dt){if(!PNPIE)return;colgarSaco(dt);actualizarTela(dt);if(!game.aPie||game.secuencia)return;
  if(!game.pausa){
    const up=keys.KeyW||keys.ArrowUp||touch.G,down=keys.KeyS||keys.ArrowDown||touch.B,left=keys.KeyA||keys.ArrowLeft||touch.L,right=keys.KeyD||keys.ArrowRight||touch.R;
    if(PARA.on)volarParacaidas(dt,up,down,left,right);
    else{
    const corre=keys.ShiftLeft||keys.ShiftRight;const vmax=PIE.aire?(PIE.pic>0.5?14:7):(corre?8.5:3.4);
    PIE.vel+=clamp((up?vmax:0)-(down?2.2:0)-PIE.vel,-16*dt,9*dt);
    const st=clamp((right?1:0)-(left?1:0)+MANDO.sx,-1,1);PIE.h+=st*2.6*dt;PIE.giro=lerp(PIE.giro,st,Math.min(1,dt*6));
    const nx=PIE.x+Math.cos(PIE.h)*PIE.vel*dt,nz=PIE.z+Math.sin(PIE.h)*PIE.vel*dt;
    const top=calibrated?groundAt(nx,nz,PIE.y+80,300):null;
    if(top!==null&&top>PIE.y+0.75){PIE.vel*=0.2;}   // una pared: hay que saltar o volar
    else{PIE.x=nx;PIE.z=nz;if(top!==null)PIE.gy=top;}
    if(keys.Space&&!PIE.aire){PIE.vy=7.5;PIE.aire=true;sonar('salto');}
    PIE.flota=keys.Space&&PIE.aire&&PIE.vy<6&&PIE.y<PIE.gy+90;
    // caída libre: si cae deprisa y le queda altura, se pone en picado (cabeza por delante); cerca del suelo se endereza
    const alt=PIE.y-PIE.gy,picObj=PIE.aire&&!PIE.flota&&PIE.vy<-6&&alt>Math.max(5,-PIE.vy*0.4)?1:0;
    PIE.pic=lerp(PIE.pic,picObj,Math.min(1,dt*(picObj?2.2:5)));
    if(PIE.aire){if(PIE.flota)PIE.vy=lerp(PIE.vy,5.5,Math.min(1,dt*3));else PIE.vy-=20*dt;
      const term=corre?lerp(26,58,PIE.pic):lerp(10,42,PIE.pic);if(PIE.vy<-term)PIE.vy=lerp(PIE.vy,-term,Math.min(1,dt*3));}
    PIE.y+=PIE.vy*dt;
    if(PIE.y<=PIE.gy){PIE.y=PIE.gy;if(PIE.aire&&PIE.vy<-8){PIE.impacto=clamp(-PIE.vy/30,0.45,1);toast(PIE.vy<-30?'¡Menudo golpe!':'¡Aterrizaje!',PIE.vy<-30?'La próxima vez abre el paracaídas con Q.':'',true);}PIE.vy=0;PIE.aire=false;PIE.pic=0;}
    else if(!PIE.aire){if(PIE.y-PIE.gy<0.6)PIE.y=PIE.gy;else{PIE.aire=true;PIE.vy=0;}}
    if(PIE.flota)chispas(PNPIE.grupo.position,3,0xffe08a,1.2);}
    PIE.impacto=Math.max(0,PIE.impacto-dt*1.5);}
  // postura: de pie, en picado (inclinado según hacia dónde cae) o colgado del paracaídas, que lo balancea
  const g=PNPIE.grupo;let pitch=0,roll=0,piv=0.95;
  if(PARA.on){pitch=-PARA.sf*PARA.colg+PIE.pic*PIE.ang;roll=-PARA.sr*PARA.colg;piv=PIVOTE;}
  else{PIE.ang=lerp(PIE.ang,clamp(Math.atan2(-PIE.vy,Math.max(0.5,Math.abs(PIE.vel))),0.55,1.45),Math.min(1,dt*4));pitch=PIE.pic*PIE.ang;}
  g.quaternion.setFromEuler(_e1.set(pitch,Math.PI/2-PIE.h,roll,'YXZ'));_p1.set(0,piv,0).applyQuaternion(g.quaternion);g.position.set(PIE.x-_p1.x,PIE.y+piv-_p1.y,PIE.z-_p1.z);
  const imp=PIE.impacto>0?Math.sin(Math.min(1,PIE.impacto)*Math.PI*0.5):undefined;
  PNPIE.animar(dt,{vel:PIE.aire?0:PIE.vel,aire:PIE.aire&&!PARA.on,giro:PIE.giro,carga:SACO.enMano?1:0,picado:PIE.pic,colgado:PARA.on?PARA.colg:0,tiron:PARA.on?PARA.tiron:0,agache:imp});}

/* =========================================================
   PARACAÍDAS (Q mientras cae): sale de la boca del saco, se estiran las cuerdas y la vela se infla.
   Vuela como uno de verdad: sustentación y resistencia del aire sobre la vela (relativas al viento),
   planea hacia delante, A/D tiran de los mandos para girar, S frena (bien dado justo antes de tocar el suelo,
   aterriza suave), W baja más deprisa. Papá Noel cuelga debajo como un péndulo y se balancea con los tirones.
   ========================================================= */
const PIVOTE=1.42;                          // de dónde cuelga Papá Noel (los hombros)
const PARA={on:false,fase:'',t:0,v:new THREE.Vector3(),sf:0,sfv:0,sr:0,srv:0,giro:0,freno:0,acel:0,tiron:0,colg:0,grupo:null,tela:null,mats:[],cv:new THREE.Vector3(),cq:new THREE.Quaternion()};
const VIENTO={dir:Math.random()*Math.PI*2,base:2.5+Math.random()*3.5,v:new THREE.Vector3(),der:new THREE.Vector3()};
// viento: una dirección de fondo, rachas que suben y bajan y que gira un poco; arriba sopla más que a ras de suelo
function vientoEn(alt,out){const t=simT,r=1+0.35*Math.sin(t*0.31)+0.22*Math.sin(t*0.97+1.3)+0.12*Math.sin(t*2.3+0.4),d=VIENTO.dir+0.3*Math.sin(t*0.13)+0.12*Math.sin(t*0.71+2);
  const k=VIENTO.base*r*clamp(0.45+alt/120,0.45,1.5);return out.set(Math.cos(d)*k,0.4*Math.sin(t*1.7)*r,Math.sin(d)*k);}
setTimeout(()=>modelLoader().load(import.meta.env.BASE_URL+'modelos/paracaidas.glb',gl=>{const g=new THREE.Group(),t=new THREE.Group();t.add(gl.scene);g.add(t);
  gl.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material=o.material.clone();o.material.side=THREE.DoubleSide;PARA.mats.push(o.material);}});
  g.visible=false;scene.add(g);PARA.grupo=g;PARA.tela=t;},undefined,e=>console.warn('No se pudo cargar el paracaídas',e)),3000);
function abrirParacaidas(){if(!game.started||game.pausa||!game.aPie||game.secuencia||PARA.on)return;
  if(!PIE.aire){toast('Paracaídas','Solo se abre cuando vas cayendo.',true);return;}
  if(!PARA.grupo){toast('Un momento','El paracaídas aún se está cargando…',true);return;}
  if(PIE.y-PIE.gy<6){toast('¡Muy bajo!','Ya no da tiempo a abrir el paracaídas.',true);return;}
  PARA.on=true;PARA.fase='abriendo';PARA.t=0;PARA.v.set(Math.cos(PIE.h)*PIE.vel,PIE.vy,Math.sin(PIE.h)*PIE.vel);
  PARA.sf=0;PARA.sfv=0;PARA.sr=0;PARA.srv=0;PARA.giro=0;PARA.freno=0;PARA.acel=0;PARA.colg=0;PIE.flota=false;
  for(const m of PARA.mats){m.transparent=false;m.opacity=1;m.needsUpdate=true;}PARA.grupo.visible=true;sonar('para');
  toast('¡Paracaídas!','A D para girar, S para frenar (justo antes de tocar el suelo), W para bajar más rápido.',true);}
function cerrarParacaidas(){if(!PARA.on)return;PARA.on=false;PARA.fase='cerrando';PARA.t=0;PARA.cv.copy(PARA.v).multiplyScalar(0.35);PARA.cq.copy(PARA.grupo.quaternion);}
const _pw=new THREE.Vector3(),_pa=new THREE.Vector3(),_pac=new THREE.Vector3(),_pf=new THREE.Vector3(),_pr=new THREE.Vector3(),_pl=new THREE.Vector3();
const P_G=9.81,P_KS=P_G/100,P_GL=Math.atan(1/2.6);   // vela de 10 m/s de velocidad, planeo 2,6 : 1
function volarParacaidas(dt,up,down,left,right){const P=PARA;P.t+=dt;
  const ab=P.fase==='abriendo'?ss01(0.15,0.85,P.t):1,lf=P.fase==='abriendo'?ss01(0.6,1.5,P.t):1;if(P.fase==='abriendo'&&P.t>1.6)P.fase='abierto';
  P.colg=Math.min(1,P.colg+dt*(P.t>0.3?2.5:0));PIE.pic=lerp(PIE.pic,0,Math.min(1,dt*5));
  // los mandos tardan un poco en hacer efecto
  const st=clamp((right?1:0)-(left?1:0)+MANDO.sx,-1,1);P.giro=lerp(P.giro,st,Math.min(1,dt*2.5));P.freno=lerp(P.freno,down?1:0,Math.min(1,dt*3));P.acel=lerp(P.acel,up?1:0,Math.min(1,dt*2));
  P.tiron=clamp(Math.max(0,P.giro)+P.freno*0.8,0,1);PIE.giro=P.giro;
  PIE.h+=P.giro*0.7*ab*dt;
  const alt=PIE.y-PIE.gy;vientoEn(alt,_pw);
  _pf.set(Math.cos(PIE.h),0,Math.sin(PIE.h));_pr.set(-Math.sin(PIE.h),0,Math.cos(PIE.h));
  let af=0,ar=0,au=0;const n=4,h=dt/n;
  for(let i=0;i<n;i++){_pa.copy(P.v).sub(_pw);const V=Math.max(0.1,_pa.length());
    const kl=P_KS*Math.cos(P_GL)*ab*lf*Math.min(1,(12/V)**2)*(1+0.55*P.freno-0.12*P.acel-0.15*Math.abs(P.giro));
    const kd=P_KS*Math.sin(P_GL)*ab*(1+1.5*P.freno-0.08*P.acel+0.2*Math.abs(P.giro))+0.0045*(1-ab)+0.0004;
    _pac.copy(_pa).multiplyScalar(-kd*V);                                   // resistencia
    _pl.crossVectors(_pr,_pa).multiplyScalar(kl*V);_pac.add(_pl);            // sustentación (perpendicular al aire, hacia arriba y adelante)
    const lat=_pa.dot(_pr);_pac.addScaledVector(_pr,-0.08*ab*lat*Math.abs(lat)); // la vela no deja que derrape de lado
    const m=_pac.length();if(m>34)_pac.multiplyScalar(34/m);                 // el tirón de la apertura, como mucho unos 3,5 g
    af+=_pac.dot(_pf)/n;ar+=_pac.dot(_pr)/n;au+=_pac.y/n;
    P.v.addScaledVector(_pac,h);P.v.y-=P_G*h;}
  // Papá Noel cuelga como un péndulo: se queda atrás cuando la vela tira, sale hacia fuera en los giros
  const Lp=4.5;P.sfv+=((-Math.max(2,au)*Math.sin(P.sf)-af*Math.cos(P.sf))/Lp-1.6*P.sfv)*dt;P.sf=clamp(P.sf+P.sfv*dt,-1,1);
  P.srv+=((-Math.max(2,au)*Math.sin(P.sr)-ar*Math.cos(P.sr))/Lp-1.6*P.srv)*dt;P.sr=clamp(P.sr+P.srv*dt,-1,1);
  PIE.x+=P.v.x*dt;PIE.z+=P.v.z*dt;PIE.y+=P.v.y*dt;PIE.vy=P.v.y;PIE.vel=P.v.x*_pf.x+P.v.z*_pf.z;
  const top=calibrated?groundAt(PIE.x,PIE.z,PIE.y+25,400):null;if(top!==null)PIE.gy=top;
  if(PIE.y<=PIE.gy)aterrizarParacaidas();}
function aterrizarParacaidas(){const vy=-PARA.v.y,vh=PARA.v.x*Math.cos(PIE.h)+PARA.v.z*Math.sin(PIE.h);
  PIE.y=PIE.gy;PIE.aire=false;PIE.vy=0;PIE.pic=0;PIE.vel=clamp(vh,0,6);   // corre unos pasos para frenar
  const duro=vy>5.2;PIE.impacto=duro?clamp((vy-3)/5,0.5,1):0.3;
  toast(duro?'¡Aterrizaje duro!':'¡Aterrizaje perfecto!',duro?'Frena con S justo antes de tocar el suelo.':'',true);cerrarParacaidas();}
// lo que se ve de la vela: apertura desde el saco, respiración con el viento, y al aterrizar se cae hacia delante y se recoge
function actualizarTela(dt){const P=PARA;if(!P.grupo||!P.grupo.visible)return;const g=P.grupo,T=P.tela;
  if(P.on){if(SACO.espalda&&TRINEO.saco)TRINEO.saco.getWorldPosition(_p1);else PNPIE.espalda.getWorldPosition(_p1);
    g.position.copy(_p1);g.quaternion.copy(PNPIE.grupo.quaternion);
    if(PIE.pic>0.01)g.quaternion.multiply(_q3.setFromEuler(_e1.set(-PIE.pic*PIE.ang,0,0)));
    const t=P.t,sy=lerp(0.05,1,ss01(0.05,0.5,t)),sz=lerp(0.05,0.35,ss01(0.05,0.5,t))+0.65*ss01(0.5,1.0,t),k=clamp((t-0.5)/0.6,0,1);
    const sx=t<0.5?lerp(0.05,0.18,ss01(0.05,0.5,t)):0.18+0.82*(1+2.2*Math.pow(k-1,3)+1.2*Math.pow(k-1,2));   // se infla con un pequeño rebote
    const resp=1+Math.sin(simT*2.3)*0.012+Math.sin(simT*5.1)*0.006*(1+P.freno);
    T.scale.set(sx*resp,sy,sz/resp);T.rotation.set(-0.1*P.freno+0.05*P.acel,0,Math.sin(t*9)*0.18*(1-ss01(0.4,1.4,t))+P.giro*0.08);}
  else if(P.fase==='cerrando'){P.t+=dt;const t=P.t;P.cv.multiplyScalar(Math.max(0,1-dt*1.5));g.position.addScaledVector(P.cv,dt);
    const c=ss01(0,1.3,t);g.quaternion.copy(P.cq).multiply(_q3.setFromEuler(_e1.set(c*1.4,0,0)));g.position.y-=dt*0.9*c*(g.position.y>PIE.gy+0.3?1:0);
    T.scale.set(lerp(T.scale.x,0.85,Math.min(1,dt*2)),lerp(1,0.3,c),lerp(T.scale.z,0.6,Math.min(1,dt*2)));
    if(t>1.4){const o=1-ss01(1.4,2.2,t);for(const m of P.mats){if(!m.transparent){m.transparent=true;m.needsUpdate=true;}m.opacity=o;}}
    if(t>2.2){g.visible=false;P.fase='';}}}
function actualizarViento(dt){vientoEn(Math.max(0,camera.position.y-(game.aPie?PIE.gy:player.gy)),VIENTO.v);VIENTO.der.addScaledVector(VIENTO.v,dt*0.8);nieveU.uDer.value.copy(VIENTO.der);}

/* ---------- chispas: estela de los regalos, magia al volar y fuegos al entregar ---------- */
const CH_N=1500;const chGeo=new THREE.BufferGeometry();const chP=new Float32Array(CH_N*3),chC=new Float32Array(CH_N*3),chV=new Float32Array(CH_N*3),chT=new Float32Array(CH_N);let chI=0;
chGeo.setAttribute('position',new THREE.BufferAttribute(chP,3));chGeo.setAttribute('color',new THREE.BufferAttribute(chC,3));
const chMat=new THREE.PointsMaterial({size:0.35,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,map:haloTex,toneMapped:false});
const chPts=new THREE.Points(chGeo,chMat);chPts.frustumCulled=false;scene.add(chPts);for(let i=0;i<CH_N;i++)chP[3*i+1]=-1e6;
const _cc=new THREE.Color();
function chispas(p,n,col,vel){_cc.setHex(col);for(let k=0;k<n;k++){const i=chI;chI=(chI+1)%CH_N;chP[3*i]=p.x+(Math.random()-0.5)*0.5;chP[3*i+1]=p.y+Math.random()*0.5;chP[3*i+2]=p.z+(Math.random()-0.5)*0.5;
  chV[3*i]=(Math.random()-0.5)*vel;chV[3*i+1]=(Math.random()-0.2)*vel;chV[3*i+2]=(Math.random()-0.5)*vel;chT[i]=1;const b=1.5+Math.random();chC[3*i]=_cc.r*b;chC[3*i+1]=_cc.g*b;chC[3*i+2]=_cc.b*b;}}
function updateChispas(dt){for(let i=0;i<CH_N;i++){if(chT[i]<=0)continue;chT[i]-=dt*0.9;if(chT[i]<=0){chP[3*i+1]=-1e6;continue;}chV[3*i+1]-=dt*1.5;chP[3*i]+=chV[3*i]*dt;chP[3*i+1]+=chV[3*i+1]*dt;chP[3*i+2]+=chV[3*i+2]*dt;const f=Math.min(1,chT[i]*2)*0.985;chC[3*i]*=f>0.98?1:0.985;chC[3*i+1]*=f>0.98?1:0.985;chC[3*i+2]*=f>0.98?1:0.985;}
  chGeo.attributes.position.needsUpdate=true;chGeo.attributes.color.needsUpdate=true;}

/* ---------- regalos: E lanza uno (desde el trineo o desde el saco) ---------- */
const VOLANDO=[];let regaloT=0;
function nuevoRegalo(){const pl=TRINEO.plantillasRegalo;let m;if(pl&&pl.length){m=pl[Math.floor(Math.random()*pl.length)].clone();m.scale.setScalar(1.3);m.traverse(o=>{if(o.isMesh&&o.material&&!o.material.userData.brilla){o.material=o.material.clone();o.material.userData.brilla=true;if(o.material.color){o.material.emissive=o.material.color.clone();o.material.emissiveIntensity=0.25;}}});}
  else{m=new THREE.Mesh(new THREE.BoxGeometry(0.35,0.3,0.35),new THREE.MeshStandardMaterial({color:'#c3171f',roughness:0.5}));}
  const g=new THREE.Group();g.add(m);g.traverse(o=>{if(o.isMesh)o.castShadow=true;});scene.add(g);return g;}
// el regalo sale del saco con la velocidad del que lo lanza y cae con gravedad; si hay una casa del reparto cerca,
// se calcula el tiro para que caiga justo en su tejado. Rebota un par de veces y se queda quieto en el suelo
const GRAV=18,_gv=new THREE.Vector3(),_gp=new THREE.Vector3();
function lanzarRegalo(){if(!game.started||game.pausa||game.secuencia||LUZ.activa||regaloT>0)return;regaloT=0.3;
  const p0=new THREE.Vector3();if(TRINEO.saco)TRINEO.saco.getWorldPosition(p0);else p0.set(player.x,player.y+2,player.z);p0.y+=0.6;
  const a=game.aPie?PIE:player,fx=Math.cos(a.h),fz=Math.sin(a.h);
  const ob=REP.activo&&!REP.fin?objetivoCerca():null;const v=new THREE.Vector3();
  if(ob){const t=new THREE.Vector3(ob.cx,(ob.techo??player.gy+6)+0.4,ob.cz);const T=clamp(p0.distanceTo(t)/20,0.8,1.8);
    v.copy(t).sub(p0).divideScalar(T);v.y+=0.5*GRAV*T;}
  else if(game.aPie){v.set(fx*(7+Math.max(0,PIE.vel)),6.5+Math.max(0,PIE.vy),fz*(7+Math.max(0,PIE.vel)));}
  else{v.set(player.vx*0.85-fx*2,player.vy+2.5,player.vz*0.85-fz*2);}
  const g=nuevoRegalo();g.position.copy(p0);
  VOLANDO.push({g,v,ob,quieto:false,vida:12,giro:new THREE.Vector3((Math.random()-0.5)*8,(Math.random()-0.5)*8,(Math.random()-0.5)*8),bote:0,sueloT:0,suelo:null});sonar('lanzar');}
function updateRegalos(dt){regaloT-=dt;for(let i=VOLANDO.length-1;i>=0;i--){const r=VOLANDO[i],g=r.g;
  if(!r.quieto){r.v.y-=GRAV*dt;r.v.multiplyScalar(1-0.08*dt);g.position.addScaledVector(r.v,dt);g.rotation.x+=r.giro.x*dt;g.rotation.y+=r.giro.y*dt;g.rotation.z+=r.giro.z*dt;
    if((r.n=(r.n||0)+1)%2===0)chispas(g.position,1,0xffd36b,0.35);
    r.sueloT-=dt;if(r.sueloT<=0){r.sueloT=0.06;const y=calibrated?groundAt(g.position.x,g.position.z,g.position.y+3,400):null;r.suelo=y!==null?y:(game.aPie?PIE.gy:player.gy);}
    const fondo=r.suelo+0.22;
    if(g.position.y<=fondo&&r.v.y<0){g.position.y=fondo;
      if(r.ob&&!r.ob.hecho&&Math.hypot(g.position.x-r.ob.cx,g.position.z-r.ob.cz)<40)entregar(r.ob,g.position);
      r.bote++;r.v.y=-r.v.y*0.32;r.v.x*=0.45;r.v.z*=0.45;r.giro.multiplyScalar(0.4);chispas(g.position,6,0xffffff,1.5);
      if(r.v.y<1.6||r.bote>3){r.quieto=true;r.v.set(0,0,0);}}}
  else{// se asienta derecho en el suelo
    g.rotation.x=lerp(g.rotation.x,Math.round(g.rotation.x/(Math.PI/2))*(Math.PI/2),Math.min(1,dt*8));g.rotation.z=lerp(g.rotation.z,Math.round(g.rotation.z/(Math.PI/2))*(Math.PI/2),Math.min(1,dt*8));
    r.vida-=dt;if(r.vida<1)g.scale.setScalar(Math.max(0.001,r.vida));if(r.vida<=0){scene.remove(g);VOLANDO.splice(i,1);}}}
  while(VOLANDO.length>40){const r=VOLANDO.shift();scene.remove(r.g);}}

/* =========================================================
   MODO REPARTO: 5 minutos para dejar regalos en casas de distintas zonas
   ========================================================= */
const REP={activo:false,t:0,dur:300,obj:[],hechos:0,fin:false,techoT:0,ultSeg:-1};
const balizaGeo=new THREE.CylinderGeometry(2.6,2.6,1,20,1,true).translate(0,0.5,0);
const balizaMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uT:{value:0}},
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform float uT;varying vec2 vU;void main(){float a=(1.0-vU.y)*(0.55+0.45*sin(vU.y*40.0-uT*6.0));a*=0.5+0.5*abs(sin(vU.x*3.14159*2.0));gl_FragColor=vec4(vec3(1.0,0.78,0.3)*a*1.6,a*0.55);}'});
function crearBaliza(o){const g=new THREE.Group();const haz=new THREE.Mesh(balizaGeo,balizaMat);haz.scale.set(1,160,1);g.add(haz);
  const ic=nuevoRegalo();scene.remove(ic);ic.scale.setScalar(2.6);ic.position.y=7;ic.traverse(x=>{if(x.isMesh){x.material=x.material.clone();x.material.emissive=new THREE.Color('#ffb84d');x.material.emissiveIntensity=0.22;}});g.add(ic);g.userData.icono=ic;
  scene.add(g);o.baliza=g;colocarBaliza(o);}
function colocarBaliza(o){const y=o.techo??(player.gy+8);o.baliza.position.set(o.cx,y,o.cz);}
function elegirObjetivos(n){const cx0=player.x,cz0=player.z;
  const cand=[];for(const b of blds){const cx=(b.minx+b.maxx)/2,cz=(b.minz+b.maxz)/2,area=(b.maxx-b.minx)*(b.maxz-b.minz),d=Math.hypot(cx-cx0,cz-cz0);if(area>40&&area<5000&&d>110&&d<1150)cand.push({b,cx,cz,d,a:Math.atan2(cz-cz0,cx-cx0)});}
  const zonas=new Map();for(const c of cand){const k=Math.floor((c.a+Math.PI)/(Math.PI/4))+'_'+(c.d<550?0:1);if(!zonas.has(k))zonas.set(k,[]);zonas.get(k).push(c);}
  let out=[...zonas.values()].map(L=>L[Math.floor(Math.random()*L.length)]);
  for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  out=out.slice(0,n);let tries=0;while(out.length<n&&cand.length&&tries++<400){const c=cand[Math.floor(Math.random()*cand.length)];if(out.every(o=>Math.hypot(o.cx-c.cx,o.cz-c.cz)>140))out.push(c);}
  return out.map(c=>({...c,techo:null,hecho:false,baliza:null}));}
function empezarReparto(){acabarReparto(true);REP.activo=true;REP.t=0;REP.hechos=0;REP.fin=false;REP.obj=elegirObjetivos(15);REP.obj.forEach(crearBaliza);REP.ultSeg=-1;
  $('rep').hidden=false;$('fin').hidden=true;document.body.classList.add('reparto');game.modo='reparto';pintarRep();
  toast('¡Reparto de regalos!',`Tienes 5 minutos para dejar ${REP.obj.length} regalos en las casas con luz dorada, repartidas por toda la zona. Acércate y pulsa E.`,true);}
function acabarReparto(silencio){for(const o of REP.obj)if(o.baliza)scene.remove(o.baliza);REP.obj=[];REP.activo=false;$('rep').hidden=true;document.body.classList.remove('reparto');$('flecha').hidden=true;$('aviso').hidden=true;if(!silencio)game.modo='libre';}
function objetivoCerca(){const a=game.aPie?PIE:player;let best=null,bd=1e9;for(const o of REP.obj){if(o.hecho)continue;const q=closestOnPoly(o.b.p,a.x,a.z);const dh=inPoly(o.b.p,a.x,a.z)?0:q.d;const dy=a.y-(o.techo??a.y);
  if(dh<26&&dy<80&&dy>-12&&dh<bd){bd=dh;best=o;}}return best;}
function entregar(o,p){if(o.hecho)return;o.hecho=true;REP.hechos++;sonar('entrega');for(let k=0;k<8;k++)chispas(p,25,[0xff4d5e,0xffd25a,0x3fe08a,0x6fb6ff][k%4],5);
  if(o.baliza){scene.remove(o.baliza);}
  toast('¡Regalo entregado!',`${REP.hechos} de ${REP.obj.length}`,true);pintarRep();if(REP.hechos>=REP.obj.length)terminarReparto(true);}
const fmtT=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
function pintarRep(){$('repN').textContent=REP.hechos+' / '+REP.obj.length;$('repT').textContent=fmtT(REP.dur-REP.t);$('rep').classList.toggle('prisa',REP.dur-REP.t<30);}
function terminarReparto(todo){if(REP.fin)return;REP.fin=true;sonar('fin');const quedan=REP.dur-REP.t;
  $('finT').textContent=todo?'¡Todos los regalos entregados!':'¡Se acabó el tiempo!';
  $('finTxt').innerHTML=todo?`Has repartido los <b>${REP.obj.length}</b> regalos con <b>${fmtT(quedan)}</b> de sobra.`:`Has entregado <b>${REP.hechos}</b> de ${REP.obj.length} regalos.`;
  const est=todo?3:REP.hechos>=REP.obj.length*0.66?2:REP.hechos>=REP.obj.length*0.33?1:0;$('finEst').textContent='★'.repeat(est)+'☆'.repeat(3-est);
  for(const o of REP.obj)if(o.baliza)scene.remove(o.baliza);$('flecha').hidden=true;$('aviso').hidden=true;
  setTimeout(()=>{$('fin').hidden=false;},900);}
const _fl=new THREE.Vector3();
function updateReparto(dt){if(!REP.activo)return;balizaMat.uniforms.uT.value+=dt;
  for(const o of REP.obj)if(o.baliza&&!o.hecho){const ic=o.baliza.userData.icono;ic.rotation.y+=dt*1.5;ic.position.y=7+Math.sin(simT*2+o.cx)*0.6;}
  if(REP.fin)return;
  if(!game.pausa&&game.started){REP.t+=dt;const seg=Math.ceil(REP.dur-REP.t);if(seg!==REP.ultSeg){REP.ultSeg=seg;pintarRep();if(seg<=10&&seg>0)sonar('tic');}if(REP.t>=REP.dur){REP.t=REP.dur;pintarRep();terminarReparto(false);return;}}
  // altura de los tejados cuando llega la ciudad
  REP.techoT-=dt;if(REP.techoT<0&&calibrated){REP.techoT=1.5;for(const o of REP.obj){if(o.hecho)continue;const y=groundAt(o.cx,o.cz,player.gy+500,1200);if(y!==null&&(o.techo===null||Math.abs(y-o.techo)>0.5)){o.techo=y;colocarBaliza(o);}}}
  // flecha hacia el regalo pendiente más cercano y aviso para entregar
  const a=game.aPie?PIE:player;let best=null,bd=1e9;for(const o of REP.obj){if(o.hecho)continue;const d=Math.hypot(o.cx-a.x,o.cz-a.z);if(d<bd){bd=d;best=o;}}
  if(best){_fl.set(best.cx,best.techo??a.y,best.cz).project(camera);const ang=Math.atan2(best.cz-a.z,best.cx-a.x)-((camRig.yaw+look.yaw)||a.h);
    $('flecha').hidden=false;$('flechaI').style.transform=`rotate(${ang*180/Math.PI}deg)`;$('flechaD').textContent=fmtDist(bd);}
  const cerca=objetivoCerca();$('aviso').hidden=!cerca;}

/* =========================================================
   VELOCIDAD DE LA LUZ (L): se abre un portal delante, el trineo entra, viaja por el túnel y sale por otro portal
   en la marca del mapa, junto al siguiente regalo o en otra zona de la ciudad
   ========================================================= */
const LUZ={activa:false,fase:null,t:0,dest:null,portal:null,salida:null,vel:0};
let TUNEL=null;
function destinoLuz(){let d=null;if(BM.dest)d={x:BM.dest[0],z:BM.dest[1],txt:'a la marca del mapa'};
  else if(REP.activo&&!REP.fin){let best=null,bd=1e9;for(const o of REP.obj){if(o.hecho)continue;const dd=Math.hypot(o.cx-player.x,o.cz-player.z);if(dd<bd){bd=dd;best=o;}}if(best){const a=Math.atan2(player.z-best.cz,player.x-best.cx);d={x:best.cx+Math.cos(a)*90,z:best.cz+Math.sin(a)*90,mira:[best.cx,best.cz],txt:'al siguiente regalo'};}}
  if(!d){for(let k=0;k<40&&!d;k++){const b=blds[Math.floor(Math.random()*blds.length)];if(!b)break;const cx=(b.minx+b.maxx)/2,cz=(b.minz+b.maxz)/2;const dd=Math.hypot(cx-player.x,cz-player.z);if(dd>450&&dd<1200)d={x:cx,z:cz,txt:'otra parte de la ciudad',pre:'a '};}}
  if(!d){const a=player.h;d={x:player.x+Math.cos(a)*800,z:player.z+Math.sin(a)*800,txt:'800 m de aquí',pre:'a '};}return d;}
function velocidadLuz(){if(!game.started||game.pausa||LUZ.activa||game.secuencia)return;if(game.aPie){toast('Sube al trineo','La velocidad de la luz solo funciona con el trineo (F para llamarlo).',true);return;}
  if(!TUNEL)TUNEL=crearTunel();
  LUZ.activa=true;LUZ.fase='entrada';LUZ.t=0;LUZ.dest=destinoLuz();LUZ.vel=Math.max(player.speed,20);
  const p=crearPortal();const fx=Math.cos(player.h),fz=Math.sin(player.h);p.grupo.position.set(player.x+fx*85,Math.max(player.y,player.gy+12)+2,player.z+fz*85);p.grupo.rotation.y=Math.PI/2-player.h;
  scene.add(p.grupo);LUZ.portal=p;zumbido(AUD.ctx,AUD.fx,true);}
function destello(){const f=$('destello');f.style.transition='none';f.style.opacity='1';requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transition='opacity .7s ease-out';f.style.opacity='0';}));}
let pgPadre=null;
function updateLuz(dt){if(!LUZ.activa)return;LUZ.t+=dt;
  if(LUZ.fase==='entrada'){const p=LUZ.portal;p.actualizar(dt,clamp(LUZ.t/0.6,0,1));
    LUZ.vel=Math.min(140,LUZ.vel+dt*90);const dx=p.grupo.position.x-player.x,dy=p.grupo.position.y-1.5-player.y,dz=p.grupo.position.z-player.z;
    const fx=Math.cos(player.h),fz=Math.sin(player.h);const delante=dx*fx+dz*fz;
    player.speed=LUZ.vel;player.vy=clamp(dy*2,-20,20);player.steer=lerp(player.steer,0,Math.min(1,dt*5));player.bank=lerp(player.bank,0,Math.min(1,dt*5));
    if(delante<2||LUZ.t>4){destello();LUZ.fase='tunel';LUZ.t=0;scene.remove(p.grupo);LUZ.portal=null;
      pgPadre=pg.parent;TUNEL.escena.add(pg);pg.position.set(0,0,0);pg.rotation.set(0,0,0);TRINEO.grupo.rotation.set(0,0,0);
      const d=LUZ.dest;teleport(d.x,d.z,true);player.h=d.mira?Math.atan2(d.mira[1]-d.z,d.mira[0]-d.x):player.h;player.y=player.gy+60;
      if(renderPass){renderPass.scene=TUNEL.escena;renderPass.camera=TUNEL.camara;}}
    return;}
  if(LUZ.fase==='tunel'){const v=clamp(LUZ.t/0.5,0.4,1)*(LUZ.t>2.2&&(!player.snapPending||player.snapHit)?1+Math.min(1,(LUZ.t-2.6))*2:1);TUNEL.actualizar(dt,v,innerWidth/innerHeight);
    TRINEO.grupo.rotation.set(Math.sin(LUZ.t*2.1)*0.05,0,Math.sin(LUZ.t*1.4)*0.12);TRINEO.animar(dt,45,Math.sin(LUZ.t*1.4)*0.4);
    if(LUZ.t>2.8&&(!player.snapPending||(player.snapHit&&player.snapT>0.8)||LUZ.t>9)){destello();zumbido(AUD.ctx,AUD.fx,false);LUZ.fase='salida';LUZ.t=0;(pgPadre||scene).add(pg);if(renderPass){renderPass.scene=scene;renderPass.camera=camera;}
      const p=crearPortal();const fx=Math.cos(player.h),fz=Math.sin(player.h);p.grupo.position.set(player.x-fx*6,player.y+2,player.z-fz*6);p.grupo.rotation.y=Math.PI/2-player.h;scene.add(p.grupo);LUZ.salida=p;
      player.speed=90;player.vy=0;camInit=false;camRig.yaw=player.h;}
    return;}
  if(LUZ.fase==='salida'){const p=LUZ.salida;p.actualizar(dt,clamp(1-LUZ.t/1.4,0,1));player.speed=lerp(player.speed,keys.KeyW||keys.ArrowUp?FLY.vmax:20,Math.min(1,dt*1.2));
    if(LUZ.t>1.4){scene.remove(p.grupo);LUZ.salida=null;LUZ.activa=false;LUZ.fase=null;toast('¡Velocidad de la luz!','Has llegado '+(LUZ.dest.pre||'')+LUZ.dest.txt+'.',true);}}}

/* =========================================================
   MENÚ DE PAUSA (Esc): partida, controles, audio y gráficos
   ========================================================= */
function abrirPausa(){if(!game.started||game.pausa)return;if(game.mapOpen)closeMap();game.pausa=true;$('pausa').hidden=false;pintarAjustes();for(const k in keys)keys[k]=false;}
function cerrarPausa(){game.pausa=false;$('pausa').hidden=true;canvas.focus();}
function pintarAjustes(){for(const el of document.querySelectorAll('#pausa [data-aj]')){const k=el.dataset.aj;if(el.type==='checkbox')el.checked=!!AJ[k];else el.value=AJ[k];const o=el.parentElement.querySelector('output');if(o)o.textContent=fmtAj(k,AJ[k]);}
  document.querySelectorAll('#pausa [data-calidad]').forEach(b=>b.classList.toggle('sel',+b.dataset.calidad===qi));document.querySelectorAll('#pausa [data-nieve]').forEach(b=>b.classList.toggle('sel',+b.dataset.nieve===AJ.nieve));
  document.querySelectorAll('#pausa [data-modo]').forEach(b=>b.classList.toggle('sel',b.dataset.modo===(game.modo||'libre')));$('kVmax').textContent=AJ.vmax;$('pSon').checked=AUD.on;}
const fmtAj=(k,v)=>k==='sens'?(+v).toFixed(1)+'×':k==='fov'?v+'°':k==='vmax'?v+' km/h':v+'%';
for(const el of document.querySelectorAll('#pausa [data-aj]'))el.addEventListener('input',()=>{const k=el.dataset.aj;AJ[k]=el.type==='checkbox'?el.checked:+el.value;guardarAjustes();aplicarAjustes();const o=el.parentElement.querySelector('output');if(o)o.textContent=fmtAj(k,AJ[k]);});
document.querySelectorAll('#pausa [data-calidad]').forEach(b=>b.onclick=()=>{qi=+b.dataset.calidad;dyn=1;try{localStorage.setItem(PFX+'g-calidad',String(qi));}catch(_){}applyQuality();pintarAjustes();});
document.querySelectorAll('#pausa [data-nieve]').forEach(b=>b.onclick=()=>{AJ.nieve=+b.dataset.nieve;guardarAjustes();aplicarNieve();pintarAjustes();});
document.querySelectorAll('#pausa [data-modo]').forEach(b=>b.onclick=()=>{cerrarPausa();if(b.dataset.modo==='reparto')empezarReparto();else{acabarReparto();toast('Modo libre','Vuela por donde quieras.',true);}});
document.querySelectorAll('#pausa .tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#pausa .tabs button').forEach(x=>x.classList.toggle('sel',x===b));document.querySelectorAll('#pausa .panel').forEach(p=>p.hidden=p.id!==b.dataset.tab);});
$('pSon').onchange=()=>{if(AUD.on!==$('pSon').checked)toggleSound();};
$('pSeguir').onclick=cerrarPausa;$('pSalir').onclick=()=>{location.href=location.pathname;};
$('bMenu').onclick=()=>abrirPausa();
$('finOtra').onclick=()=>{$('fin').hidden=true;empezarReparto();};$('finLibre').onclick=()=>{$('fin').hidden=true;acabarReparto();toast('Modo libre','Vuela por donde quieras.',true);};$('finSalir').onclick=()=>{location.href=location.pathname;};
function aplicarAjustes(){FLY.vmax=AJ.vmax/3.6;FLY.acc=Math.max(20,FLY.vmax/10);$('fps').hidden=!AJ.fps;}
aplicarAjustes();

/* ---------- render con resplandor (bloom) en las luces ---------- */
composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType}));
renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),0.38,0.5,0.9);composer.addPass(bloom);composer.addPass(new OutputPass());
function tamComposer(){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);}
addEventListener('resize',tamComposer);tamComposer();


/* ---------- el gran árbol de Navidad: en el parque o la plaza más cercana a la salida ---------- */
let ARBOL=null;
function plantarArbolNavidad(){if(ARBOL)return;let best=null,bd=1e9;
  for(const a of D.areas||[]){if(a.k!=='green'||a.p.length<6)continue;let cx=0,cz=0;const n=a.p.length/2;for(let i=0;i<n;i++){cx+=a.p[2*i];cz+=a.p[2*i+1];}cx/=n;cz/=n;
    if(!inPoly(a.p,cx,cz))continue;let ar=0;for(let i=0;i<n;i++){const j=(i+1)%n;ar+=a.p[2*i]*a.p[2*j+1]-a.p[2*j]*a.p[2*i+1];}ar=Math.abs(ar/2);if(ar<1800)continue;
    const d=Math.hypot(cx-player.x,cz-player.z)-Math.sqrt(ar)*0.5;if(d<bd&&d<700){bd=d;best=[cx,cz];}}
  if(!best)return;const [x,z]=best;let y=calibrated&&tiles?lowAt(x,z):null;if(y===null)y=calibrated?(groundAt(x,z,player.gy+300,800)??player.gy):player.gy;
  const g=new THREE.Group();g.position.set(x,y,z);
  const verde=new THREE.MeshStandardMaterial({color:'#0f3d26',roughness:0.85});ponerNoche(verde,true);
  for(let k=0;k<7;k++){const r=7-k*0.9,h=5.2-k*0.35;const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,28,1),verde);c.position.y=2.5+k*3.1+h/2;c.castShadow=true;g.add(c);}
  const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.8,3,12),new THREE.MeshStandardMaterial({color:'#3a2618',roughness:0.9}));tr.position.y=1.5;g.add(tr);
  // bolas y luces
  const cols=[new THREE.Color(3,0.3,0.3),new THREE.Color(3,2.2,0.4),new THREE.Color(0.4,2.4,0.8),new THREE.Color(0.6,1.1,3),new THREE.Color(2.6,2.6,2.6)];
  const N=420,im=new THREE.InstancedMesh(new THREE.SphereGeometry(0.22,10,8),new THREE.MeshBasicMaterial({toneMapped:false}),N);const m4=new THREE.Matrix4();
  for(let i=0;i<N;i++){const t=i/N,hh=2.6+t*22,r=Math.max(0.6,(1-t)*7.2)*0.93,a=i*2.399;m4.makeTranslation(Math.cos(a)*r,hh-((hh-2.5)%3.1)*0.35,Math.sin(a)*r);im.setMatrixAt(i,m4);im.setColorAt(i,cols[i%5]);}
  g.add(im);
  const est=new THREE.Mesh(new THREE.OctahedronGeometry(1.3),new THREE.MeshBasicMaterial({color:new THREE.Color(3.5,2.8,1.0),toneMapped:false}));est.position.y=26.8;g.add(est);
  scene.add(g);ARBOL={g,est,im,t:0};}
function updateArbol(dt){if(!ARBOL){if(calibrated&&game.started)plantarArbolNavidad();return;}ARBOL.t+=dt;ARBOL.est.rotation.y+=dt*0.8;ARBOL.est.scale.setScalar(1+Math.sin(ARBOL.t*3)*0.08);}

const spdEl=$('spd');const clock=new THREE.Clock();let simT=0,hudT=0,slowT=0,fpsN=0,fpsT0=performance.now(),warm=0;
// el ratón se suelta en el mapa, en los ajustes y en los resultados; si lo suelta el navegador (Esc), se abre el menú de pausa
let soltandoRaton=false,pausaPorRaton=0;
function soltarRaton(){if(document.pointerLockElement){soltandoRaton=true;document.exitPointerLock();}}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)return;MANDO.activo=false;MANDO.sx=0;MANDO.sy=0;
  if(!soltandoRaton&&game.started&&!game.pausa&&!game.mapOpen&&$('fin').hidden){pausaPorRaton=performance.now();abrirPausa();}soltandoRaton=false;});
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),0.1);simT+=dt;warm+=dt;
  if(document.pointerLockElement&&(game.pausa||game.mapOpen||!$('fin').hidden||!game.started))soltarRaton();
  const fs=stepPlayer(dt);updateGround(dt);updateRoads(dt);placePlayerMesh(dt);updateSecuencia(dt);updatePie(dt);actualizarViento(dt);updateRegalos(dt);updateChispas(dt);updateReparto(dt);updateLuz(dt);updateArbol(dt);
  updateLamps(simT);groundStops();updatePlaque(dt);updateCamera(dt,fs);updateNoche(dt);updateSonido(dt,game.aPie||game.secuencia?0:fs,game.aPie&&PIE.aire?(PARA.on?_pa.length():Math.hypot(PIE.vy,PIE.vel)*1.3):0);
  if(tiles){camera.updateMatrixWorld();tiles.update();tryCalibrate();}
  slowT+=dt;if(slowT>1){slowT=0;updateAttribution();}
  hudT+=dt;if(hudT>0.05){hudT=0;$('kmh').textContent=LUZ.fase==='tunel'?'∞':Math.round(Math.abs(game.aPie?PIE.vel:fs)*3.6);spdEl.style.setProperty('--v',Math.min(1,Math.abs(fs)*3.6/AJ.vmax).toFixed(3));$('gear').textContent=game.aPie?(PIE.aire?'A PIE · '+Math.max(0,Math.round(PIE.y-PIE.gy))+' m':'A PIE'):'ALT '+Math.max(0,Math.round(player.y-player.gy))+' m';drawMinimap();}
  updateGuide(dt);updateSnap(dt);
  fpsN++;const now=performance.now();if(now-fpsT0>=1000){const fps=Math.round(fpsN*1000/(now-fpsT0));fpsN=0;fpsT0=now;$('fps').textContent=fps+' FPS';
    if(warm>6){if(fps<40&&dyn>0.6){dyn=Math.max(0.6,+(dyn-0.1).toFixed(2));setPR();}else if(fps>57&&dyn<1){dyn=Math.min(1,+(dyn+0.05).toFixed(2));setPR();}}}
  if(AJ.brillo&&!isTouch)composer.render();else if(LUZ.fase==='tunel')renderer.render(TUNEL.escena,TUNEL.camara);else renderer.render(scene,camera);}
resize();frame();
/* =========================================================
   ARRANQUE: clave de Google
   ========================================================= */
const envKey=(import.meta.env&&import.meta.env.VITE_GOOGLE_API_KEY)||'';
let savedKey='';try{savedKey=localStorage.getItem('nervion-google-key')||'';}catch(_){}
const cesiumEnv=(import.meta.env&&import.meta.env.VITE_CESIUM_TOKEN)||'';
$('apikey').value=cesiumEnv||envKey||savedKey;
function begin(key){key=(key||'').trim();if(!key){$('loadTxt').textContent='No se ha podido cargar el mapa.';return;}
  try{localStorage.setItem('nervion-google-key',key);}catch(_){}$('keyRow').hidden=true;$('loadTxt').textContent='Cargando '+CFG.name+' desde Google…';setupTiles(key);applyQuality();
  setTimeout(()=>{if(!calibrated){$('loadTxt').textContent='Está tardando un poco… puedes arrancar igualmente.';$('start').disabled=false;}},25000);}
$('loadKey').onclick=()=>begin($('apikey').value);
if(cesiumEnv||envKey||savedKey)begin(cesiumEnv||envKey||savedKey);
$('start').onclick=()=>{$('intro').hidden=true;game.started=true;document.body.classList.add('jugando');camInit=false;camRig.yaw=player.h;canvas.focus();iniciarSonido();
  if(game.modo==='reparto')empezarReparto();else toast('¡A volar!',`Sales sobre ${lastStreet||CFG.name}. W para avanzar, Espacio para subir. Esc abre el menú.`,true);};
function llegadaPortal(){if(!TUNEL)TUNEL=crearTunel();destello();zumbido(AUD.ctx,AUD.fx,false);const p=crearPortal();const fx=Math.cos(player.h),fz=Math.sin(player.h);
  player.y=player.gy+50;p.grupo.position.set(player.x-fx*6,player.y+2,player.z-fz*6);p.grupo.rotation.y=Math.PI/2-player.h;scene.add(p.grupo);
  LUZ.activa=true;LUZ.fase='salida';LUZ.t=0;LUZ.salida=p;LUZ.dest={txt:CFG.name,pre:'a '};player.speed=90;camInit=false;camRig.yaw=player.h;}
// tras un salto lejano la partida empieza sola en cuanto la ciudad está lista
if(CFG.sinCalles){const iv=setInterval(()=>{if(game.started){clearInterval(iv);setTimeout(()=>toast('Sin calles por ahora','Los servidores de mapas de OpenStreetMap están saturados: la ciudad se ve igual y puedes volar, pero sin nombres de calles ni GPS.',true),3500);}},500);}
if(CFG.auto){const iv=setInterval(()=>{if(game.started){clearInterval(iv);return;}if(!$('start').disabled){clearInterval(iv);$('start').click();llegadaPortal();dispatchEvent(new Event('worldclaus-llegada'));}},300);}
// el sonido necesita un gesto del usuario: se reanuda con la primera tecla o clic
const reanudar=()=>{if(AUD.ctx&&AUD.ctx.state==='suspended')AUD.ctx.resume();};addEventListener('keydown',reanudar);addEventListener('pointerdown',reanudar);
if(location.search.includes('debug'))window.__wc={game,PIE,PARA,VIENTO,player,REP,LUZ,SACO,keys,renderer,scene,sun,AJ,get composer(){return composer;},get arbol(){return ARBOL;},get pn(){return PNPIE;}};
