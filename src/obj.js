import { Matrix3, Vector3 } from 'three';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

const decimal=n=>Math.round(n*1e6)*1e-6;
const triple=v=>decimal(v.x)+' '+decimal(v.y)+' '+decimal(v.z);
const rgb=(c,k=1)=>[c.r*k,c.g*k,c.b*k].map(decimal).join(' ');
const ref=n=>n+'/'+n+'/'+n;
const safe=s=>(s||'part').replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,64);
const bytes=new TextEncoder();

// Some MTL readers discard Kd whenever map_Kd exists. Bake the multiplier in
// linear light, then encode the final albedo as sRGB to keep the chosen finish.
function channel(gain){
  const lut=new Uint8ClampedArray(256);
  for(let i=0;i<256;i++){
    const s=i/255, l=gain*(s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4));
    lut[i]=255*(l<=.0031308?12.92*l:1.055*Math.pow(l,1/2.4)-.055);
  }
  return lut;
}
async function png(image,color){
  const c=document.createElement('canvas');
  c.width=image.width; c.height=image.height;
  try{
    const ctx=c.getContext('2d',{willReadFrequently:true});
    if(image.data){
      const pixels=ctx.createImageData(c.width,c.height);
      pixels.data.set(image.data);ctx.putImageData(pixels,0,0);
    }else ctx.drawImage(image,0,0);
    if(color.r!==1||color.g!==1||color.b!==1){
      const pixels=ctx.getImageData(0,0,c.width,c.height), data=pixels.data;
      const r=channel(color.r),g=channel(color.g),b=channel(color.b);
      for(let i=0;i<data.length;i+=4){
        data[i]=r[data[i]];data[i+1]=g[data[i+1]];data[i+2]=b[data[i+2]];
      }
      ctx.putImageData(pixels,0,0);
    }
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('材质贴图写入失败');
    return new Uint8Array(await blob.arrayBuffer());
  }finally{
    c.width=c.height=1;
  }
}

export async function objBlob(root){
  const chunks=[], materials=new Map(), maps=new Map(), names=new Set();
  const zip=new Zip((err,chunk)=>{
    if(err)throw err;
    chunks.push(chunk);
  });
  const obj=new ZipDeflate('RoomPlan.obj',{level:3});
  zip.add(obj);
  let text='# RoomPlan | metres | Y up\nmtllib RoomPlan.mtl\n',base=1,last=performance.now();
  // Stream the large text file straight into the deflater. Only the compressed
  // chunks, one small block of text and one image at a time are retained.
  async function flush(){
    obj.push(bytes.encode(text),false);text='';
    if(performance.now()-last>38){
      await new Promise(resolve=>setTimeout(resolve,0));last=performance.now();
    }
  }
  function register(m){
    if(!materials.has(m))materials.set(m,'m'+(materials.size+1)+'_'+safe(m.name));
    return materials.get(m);
  }
  const v=new Vector3(), transform=new Matrix3();
  async function writeMesh(mesh){
    const geo=mesh.geometry, pos=geo.attributes.position, uv=geo.attributes.uv;
    if(!pos?.count)return;
    const indices=geo.index, count=indices?indices.count:pos.count;
    let normals=geo.attributes.normal;
    if(!normals){
      const copy=geo.clone();
      copy.computeVertexNormals();normals=copy.attributes.normal;
    }
    const world=mesh.matrixWorld, flip=world.determinant()<0;
    transform.getNormalMatrix(world);
    const ranges=Array.isArray(mesh.material)&&geo.groups.length?geo.groups:[{start:0,count,materialIndex:0}];
    const material=r=>Array.isArray(mesh.material)?mesh.material[r.materialIndex]:mesh.material;
    const map=material(ranges[0]).map;
    if(map?.matrixAutoUpdate)map.updateMatrix();
    const t=map?.matrix.elements;
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(world);
      text+='v '+triple(v)+'\n';
      if(text.length>131072)await flush();
    }
    for(let i=0;i<pos.count;i++){
      const x=uv?uv.getX(i):0, y=uv?uv.getY(i):0;
      const u=t?t[0]*x+t[3]*y+t[6]:x, w=t?t[1]*x+t[4]*y+t[7]:y;
      text+='vt '+decimal(u)+' '+decimal(map?.flipY===false?1-w:w)+'\n';
      if(text.length>131072)await flush();
    }
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(normals,i).applyNormalMatrix(transform);
      if(v.lengthSq()<.5)v.set(0,1,0);
      text+='vn '+triple(v)+'\n';
      if(text.length>131072)await flush();
    }
    for(const range of ranges){
      text+='usemtl '+register(material(range))+'\n';
      const end=Math.min(count,range.start+range.count);
      for(let i=range.start;i+2<end;i+=3){
        const a=base+(indices?indices.getX(i):i);
        const b=base+(indices?indices.getX(i+1):i+1);
        const c=base+(indices?indices.getX(i+2):i+2);
        text+='f '+ref(a)+' '+ref(flip?c:b)+' '+ref(flip?b:c)+'\n';
        if(text.length>131072)await flush();
      }
    }
    base+=pos.count;
  }

  root.updateWorldMatrix(true,true);
  // traverse() deliberately includes the walls hidden in cutaway preview.
  for(const part of root.children){
    const meshes=[];
    part.traverse(child=>{if(child.isMesh)meshes.push(child)});
    if(!meshes.length)continue;
    const prefix=safe(part.name);let name=prefix,index=1;
    while(names.has(name))name=prefix+'_'+(++index);
    names.add(name);
    text+='\no '+name+'\ng '+name+'\n';
    for(const mesh of meshes)await writeMesh(mesh);
  }
  obj.push(bytes.encode(text),true);
  let mtl='# RoomPlan | albedo maps in sRGB\n';
  for(const [m,name] of materials){
    const rough=m.roughness??.7, metal=m.metalness??0, spec=decimal(.04+.7*metal);
    mtl+='\nnewmtl '+name+'\nillum 2\n';
    mtl+='Kd '+(m.map?'1 1 1':rgb(m.color))+'\n';
    mtl+='Ks '+spec+' '+spec+' '+spec+'\n';
    mtl+='Ns '+decimal(Math.max(0,Math.min(1000,2/Math.max(.001,rough*rough)-2)))+'\n';
    mtl+='Pr '+decimal(rough)+'\nPm '+decimal(metal)+'\nd '+decimal(m.opacity??1)+'\n';
    if(m.emissive)mtl+='Ke '+rgb(m.emissive,m.emissiveIntensity??1)+'\n';
    if(m.map){
      const id=m.map.uuid+':'+rgb(m.color);
      if(!maps.has(id)){
        const path='textures/albedo_'+(maps.size+1)+'.png';
        const pixels=await png(m.map.image,m.color);
        const file=new ZipPassThrough(path);
        zip.add(file);file.push(pixels,true);maps.set(id,path);
      }
      mtl+='map_Kd '+maps.get(id)+'\n';
    }
  }
  const file=new ZipDeflate('RoomPlan.mtl',{level:3});
  zip.add(file);file.push(bytes.encode(mtl),true);
  zip.end();
  return new Blob(chunks,{type:'application/zip'});
}
