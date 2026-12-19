import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const maps = {}, shared = new Set();
export let sky;
const tex = (img,raw=false) => {
  const t = new T.CanvasTexture(img);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=6;
  if(!raw)t.colorSpace=T.SRGBColorSpace;
  return t;
};
function sheet(w,h=w) {const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export async function loadMaps(src){
  await Promise.all(['oak','floor','cloth','skies'].map(async k=>{
    if(k==='skies'){
      sky=await new HDRLoader().loadAsync(src.skies);
      sky.mapping=T.EquirectangularReflectionMapping;return;
    }
    const img=new Image();img.src=src[k];await img.decode();
    let c=sheet(img.width,img.height),a=c.getContext('2d');a.drawImage(img,0,0);
    if(k!=='cloth'){
      const p=a.getImageData(0,0,c.width,c.height), d=p.data;
      let avg=0;
      for(let i=0;i<d.length;i+=4)avg+=(d[i]*.33+d[i+1]*.55+d[i+2]*.12);
      avg=avg*4/d.length;
      for(let i=0;i<d.length;i+=4){
        const v=Math.min(255,218+(d[i]*.33+d[i+1]*.55+d[i+2]*.12-avg)*(k==='oak'?1.65:1.23));
        d[i]=v+1;d[i+1]=v;d[i+2]=v-3
      }
      a.putImageData(p,0,0);
    }
    maps[k]=tex(c,k==='cloth');shared.add(maps[k]);
  }));
  let s=17,rand=()=>((s=Math.imul(48271,s)>>>0)/4294967296);
  const c=sheet(512),gx=c.getContext('2d'),p=gx.createImageData(512,512);
  for(let i=0;i<p.data.length;i+=4){
    p.data[i]=128+(rand()-.5)*58;p.data[i+1]=128+(rand()-.5)*58;
    p.data[i+2]=252;p.data[i+3]=255;
  }gx.putImageData(p,0,0);maps.grit=tex(c,true);shared.add(maps.grit);
}
function painting(seed){
  const c=sheet(768,900),a=c.getContext('2d');let s=31;
  const rand=()=>((s=Math.imul(48271,s)>>>0)/4294967296);
  a.fillStyle='#eee4d3';a.fillRect(0,0,768,900);
  a.fillStyle=seed?'#965f40':'#b97950';a.beginPath();a.arc(471,310,155,0,7);a.fill();
  for(const [y,b,clr,offset] of [[480,100,'#c4ad8f',1],[520,88,'#a79176',4],[615,83,'#5c655a',2],[750,105,'#2d3833',-1]]){
    a.fillStyle=clr;a.beginPath();a.moveTo(0,900);
    for(let x=0;x<=768;x+=2)a.lineTo(x,y+b*Math.sin(x/192+offset)+Math.sin(x/81)*10+rand()*5);
    a.lineTo(768,900);a.fill()
  }
  a.globalAlpha=.18;
  for(let i=0;i<72000;i++){a.fillStyle=rand()>.5?'#f8f2dd':'#2b2619';a.fillRect(rand()*768,rand()*900,rand()*4,rand()*2)}
  return tex(c)
}
export function makeKit(p,floor,wall,pattern){
  const cache=new Map();
  function mat(kind,color='#ffffff',rough){
    const id=[kind,color,rough].join('|');
    if(cache.has(id))return cache.get(id);
    const m=new T.MeshStandardMaterial({color,roughness:rough??.68});
    m.name=kind+'-'+m.color.getHexString()+'-'+cache.size;
    const normal=(t,n)=>{m.normalMap=t;m.normalScale.setScalar(n)};
    if(kind==='wood'){m.map=maps.oak;m.color.multiplyScalar(1.24);m.roughness=rough??.46;m.userData.meters=1.28;normal(maps.grit,.07)}
    if(kind==='cloth'||kind==='rug'){normal(maps.cloth,kind==='rug'?.88:.42);m.roughness=rough??.94;m.userData.meters=kind==='rug'?.58:.42}
    if(kind==='metal') {m.metalness=.79;m.roughness=rough??.28}
    if(kind==='stone') {normal(maps.grit,.25);m.userData.meters=.31}
    if(kind==='floor'||kind==='wall'){
      const f=kind==='floor'?floor:wall;
      m.color.set(f.c);m.roughness=kind==='floor'?.52:.89;
      if(f.kind==='plank'){
        m.map=maps.floor;m.color.multiplyScalar(1.23);m.userData.meters=2.9;normal(maps.grit,.08);
      }else if(f.kind!=='paint'){
        m.color.setScalar(1);m.map=tex(pattern(f));m.userData.meters=({herring:1.4,tilewood:1.55,marble:1.9,terrazzo:1.6,micro:1.25,stripe:.54,floral:.55,panel:.93,grille:.64})[f.kind]||1;
        if(f.kind==='marble')m.roughness=.24;
        normal(maps.grit,.15)
      }else{normal(maps.grit,.19);m.userData.meters=.67}
    }
    if(kind==='art'){m.map=painting(false);m.roughness=.97}
    if(kind==='Glass'){m.name='Glass';m.transparent=true;m.opacity=.12;m.color.set('#dcecf4');m.roughness=.09;m.depthWrite=false;m.metalness=.12}
    if(kind==='Drapes'){m.side=T.DoubleSide;normal(maps.cloth,.26);m.userData.meters=.35;m.roughness=.99}
    if(kind==='Light'){m.emissive.set('#ffe6b8');m.emissiveIntensity=1.25}
    cache.set(id,m);return m
  }
  return {p,mat}
}
// Match texture scale to real metres. Every furniture item stays a separate editable group.
function meterUV(geo,step,seed,kind){
  const pos=geo.attributes.position,n=geo.attributes.normal,u=new Float32Array(pos.count*2);
  geo.computeBoundingBox();
  const span=geo.boundingBox.getSize(new T.Vector3()),vertical=kind.startsWith('wood')&&span.y>Math.max(span.x,span.z)*.78;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    let a=nx>nz?z:x,b=y;
    if(ny>=nx&&ny>=nz){a=x;b=z}
    u[2*i]=(vertical?b:a)/step+seed;u[2*i+1]=(vertical?a:b)/step+seed*.4;
  }geo.setAttribute('uv',new T.BufferAttribute(u,2))
}
export function batch(g){
  g.updateWorldMatrix(true,true);
  const inv=g.matrixWorld.clone().invert(),buckets=new Map();
  g.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!buckets.has(m))buckets.set(m,[]);
    const geo=o.geometry.clone();
    if(!geo.attributes.normal)geo.computeVertexNormals();
    for(const a in geo.attributes)if(!['position','normal','uv','color'].includes(a))geo.deleteAttribute(a);
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
    if(m.userData.meters)meterUV(geo,m.userData.meters,0,m.name);
    if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*geo.attributes.position.count),2));
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
    buckets.get(m).push(geo)
  });
  g.clear();
  buckets.forEach((geos,m)=>{
    const geo=geos.length===1?geos[0]:mergeGeometries(geos);
    const mesh=new T.Mesh(geo,m);mesh.name=m.name;
    mesh.castShadow=!m.transparent&&!m.name.startsWith('Light')&&!m.name.startsWith('LampShade');mesh.receiveShadow=true;
    g.add(mesh);
  })
}
export function release(obj){
  const mats=new Set();
  obj.traverse(o=>{
    if(o.isMesh){o.geometry.dispose();mats.add(o.material)}
    if(o.shadow)o.shadow.dispose()
  });
  mats.forEach(m=>{
    for(const t of [m.map,m.normalMap,m.bumpMap])if(t&&!shared.has(t))t.dispose();
    m.dispose()
  })
}
