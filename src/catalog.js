import * as T from 'three';
import {makeKit,batch} from './materials.js';
import {casework} from './case.js';
import {soft} from './soft.js';
import {kidsBed} from './kids-bed.js';
import {kidsStudy} from './kids-study.js';

// A separate, transparent product stage. No live room objects are reparented.
const W=420,H=250,cache=new Map();
let stage,queue=Promise.resolve();
function product(key,kit){
  const {w,d,h}=FURN[key],g=new T.Group();
  if(key==='bedKids'){
    const drawers=kidsBed(g,w,d,h,kit,-1);
    drawers[1].position.x-=.18;
  }else if(key.startsWith('child'))kidsStudy(g,key,w,d,h,kit);
  else if(/^(bed|sofa|armchair|rug)/.test(key))soft(g,key,w,d,h,kit);
  else casework(g,key,w,d,h,kit);
  batch(g);
  return g;
}

function studio(){
  const rd=new T.WebGLRenderer({alpha:true,antialias:true});
  rd.setSize(W,H,false);
  rd.setClearColor(0,0);
  rd.toneMapping=T.ACESFilmicToneMapping;
  rd.toneMappingExposure=.99;
  rd.shadowMap.enabled=true;
  rd.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);
  const key=new T.DirectionalLight(0xfff2de,2.82);
  key.position.set(1.5,7,2.7);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(512);
  key.shadow.radius=5;
  key.shadow.bias=-.00026;
  const rim=new T.DirectionalLight(0xe6f0ff,1.14);
  rim.position.set(-3,2,-4);
  scene.add(key,key.target,rim,new T.HemisphereLight(0xfffcf7,0xd7bfa5,1.88));
  const ground=new T.Mesh(new T.PlaneGeometry(10,10),
    new T.ShadowMaterial({opacity:.13,color:0x47352b,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;
  ground.receiveShadow=true;
  scene.add(ground);

  // Feathered contact under the footprint complements the directional shadows.
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=128;
  const ctx=sheet.getContext('2d'),v=ctx.createRadialGradient(64,64,0,64,64,64);
  v.addColorStop(0,'rgba(56,37,24,.29)');
  v.addColorStop(.61,'rgba(56,37,24,.16)');
  v.addColorStop(1,'rgba(56,37,24,0)');
  ctx.fillStyle=v;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(sheet);
  tex.colorSpace=T.SRGBColorSpace;
  const contact=new T.Mesh(new T.PlaneGeometry(),
    new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
  contact.rotation.x=-Math.PI/2;
  scene.add(contact);
  return {rd,scene,camera,key,ground,contact,materials:new Set()};
}

function frame(key,g,camera){
  const bed=key.startsWith('bed'),rug=key==='rug';
  const angle=key==='bedKids'?1.08:bed?.73:rug?.3:.53;
  const elevation=rug ? .82 : bed ? .38 : FURN[key].h>1.3 ? .21 : .34;
  camera.position.setFromSphericalCoords(10,Math.PI/2-elevation,-angle);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  // Project the actual silhouette. Raised lamps and wispy leaves can extend far
  // beyond a nominal footprint, while the box corners are often empty.
  const bounds=new T.Box3(),p=new T.Vector3();
  for(const mesh of g.children){
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      bounds.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(camera.matrixWorldInverse));
    }
  }
  if(bounds.isEmpty())throw Error('Empty model '+key);
  const center=bounds.getCenter(p),size=bounds.getSize(new T.Vector3());
  const h=Math.max(size.x*H/W/.88,size.y/.86)/2,w=h*W/H;
  const y=center.y-h*.028;
  Object.assign(camera,{left:center.x-w,right:center.x+w,top:y+h,bottom:y-h});
  camera.updateProjectionMatrix();
}

function draw(key,style){
  const s=stage??=studio();
  const {rd,scene,camera,key:light,ground,contact,materials}=s;
  if(rd.getContext().isContextLost())throw Error('Product renderer unavailable');
  if(s.style!==style){
    const {p,floor,wall,pattern}=studioDoc();
    for(const mat of materials)mat.dispose();
    materials.clear();
    s.kit=makeKit(p,floor,wall,pattern);
    s.style=style;
  }
  const g=product(key,s.kit);
  scene.add(g);
  try{
    frame(key,g,camera);
    const {w,d,h}=FURN[key],r=Math.hypot(w,d,h)*.63;
    const sc=light.shadow.camera;
    Object.assign(sc,{left:-r,right:r,top:r,bottom:-r,near:.1,far:13});
    sc.updateProjectionMatrix();
    light.target.position.y=h*.42;
    light.shadow.normalBias=.003*r;
    const minY=new T.Box3().setFromObject(g).min.y;
    ground.position.y=minY-.002;
    contact.position.y=minY-.001;
    contact.scale.set(w*1.59,d*1.65,1);
    rd.render(scene,camera);
    return rd.domElement.toDataURL('image/png');
  }finally{
    scene.remove(g);
    for(const mesh of g.children){
      mesh.geometry.dispose();
      materials.add(mesh.material);
    }
  }
}

function palette(){return [S.style,S.woodTone,S.fabricTone].join('/')}
function idle(){
  return new Promise(resolve=>{
    if(window.requestIdleCallback)window.requestIdleCallback(resolve,{timeout:90});
    else setTimeout(resolve,16);
  });
}
// Deduplicate concurrent requests. Yield between models, including on a cold start.
export function thumbnail(key){
  const style=palette(),id=style+'/'+key;
  if(cache.has(id))return cache.get(id);
  const result=queue.then(async()=>{
    if(style===palette())await idle();
    if(style!==palette())throw Error('Palette changed');
    return draw(key,style);
  });
  // A failed or stale request must not stall later cards.
  queue=result.then(()=>{},()=>cache.delete(id));
  cache.set(id,result);
  if(cache.size>72)cache.delete(cache.keys().next().value);
  return result;
}
