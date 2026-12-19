import * as T from 'three';

const V=T.Vector3, clamp=t=>Math.max(0,Math.min(1,t));
function ease(t){t=clamp(t);return t*t*t*(10+t*(6*t-15))}

// batch() merges components by material. Reconnect coincident vertices at
// normal/UV seams so cabinet boards, legs and cushions remain rigid pieces.
function parts(mesh,owned){
  const geo=mesh.geometry, p=geo.attributes.position, ix=geo.index?.array;
  const whole=()=>[{geometry:geo,box:new T.Box3().setFromBufferAttribute(p)}];
  if(!ix || p.count<40 || p.count>85000 || !/^(wood|cloth|stone|metal)/.test(mesh.name))return whole();
  const parent=new Uint32Array(p.count),seen=new Map();
  function find(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i
  }
  for(let i=0;i<p.count;i++){
    const key=(Math.round(p.getX(i)*10000)*150001+Math.round(p.getY(i)*10000))*150001+Math.round(p.getZ(i)*10000);
    const old=seen.get(key);
    parent[i]=old??i;
    if(old===undefined)seen.set(key,i);
  }
  for(let i=0;i<ix.length;i+=3){
    const root=find(ix[i]);parent[find(ix[i+1])]=root;parent[find(ix[i+2])]=root;
  }
  const buckets=new Map();
  for(let i=0;i<ix.length;i+=3){
    const root=find(ix[i]);
    if(!buckets.has(root))buckets.set(root,[]);
    buckets.get(root).push(ix[i],ix[i+1],ix[i+2]);
    if(buckets.size>30)return whole();
  }
  if(buckets.size===1)return whole();
  // Private GPU buffers backed by read-only source arrays. Disposing them
  // never disposes an attribute, geometry or material owned by the room.
  const attrs=Object.entries(geo.attributes).map(([k,a])=>[k,new T.BufferAttribute(a.array,a.itemSize,a.normalized)]);
  const v=new V();
  return [...buckets.values()].map(indices=>{
    const box=new T.Box3(),geometry=new T.BufferGeometry();
    for(const i of indices)box.expandByPoint(v.fromBufferAttribute(p,i));
    for(const [k,a] of attrs)geometry.setAttribute(k,a);
    geometry.setIndex(indices);geometry.boundingBox=box;
    geometry.boundingSphere=box.getBoundingSphere(new T.Sphere());
    owned.add(geometry);
    return {geometry,box};
  })
}

export function assembly(engine){
  const layer=new T.Group(),owned=new Set(),hidden=[],pieces=[],sparks=[];
  const root=engine.model.root,room=engine.doc.r,items=engine.doc.items;
  let dead=false,seed=393;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  root.updateWorldMatrix(true,true);
  const map=new Map(root.children.map(g=>[g.name,g]));
  const span=Math.max(1,Math.hypot(room.w,room.d));
  for(const item of items){
    const original=map.get(item.key+'_'+item.id);
    if(!original?.visible||item.key==='rug')continue;
    const g=new T.Group();
    original.matrixWorld.decompose(g.position,g.quaternion,g.scale);
    layer.add(g);
    const lead=.46*(item.x+item.z)/(room.w+room.d);
    const height=Math.max(.35,item.h);
    const offset=Math.min(.48,span*.075);
    const key=item.key,bed=/^bed/.test(key);
    for(const src of original.children){
      if(!src.visible)continue;
      const drawer=src.isGroup&&src.name.startsWith('Drawer_');
      if(!src.isMesh&&!drawer)continue;
      const sets=drawer?[{box:new T.Box3().setFromCenterAndSize(new V(0,.16,0),new V(.5,.25,.55))}]:parts(src,owned);
      for(const part of sets){
        const mesh=drawer?src.clone(true):new T.Mesh(part.geometry,src.material);
        if(!drawer){
          mesh.position.copy(src.position);mesh.quaternion.copy(src.quaternion);mesh.scale.copy(src.scale);
          mesh.castShadow=src.castShadow;mesh.receiveShadow=src.receiveShadow;
        }
        g.add(mesh);
        const c=part.box.getCenter(new V()).add(mesh.position),size=part.box.getSize(new V());
        const n=clamp(c.y/height),a=Math.min(1,c.y/2);
        const unit=(v,s)=>Math.sign(v)*Math.min(1,Math.abs(v)*2/Math.max(s,.2));
        const drift=new V(unit(c.x,item.w)*offset*.72,.09+n*.53+a*.17,unit(c.z,item.d)*offset*.60);
        if(drawer)drift.set((item.sign||1)*.52,.076,0);
        else if(key==='bedKids'&&c.y>.57&&c.y<1.04&&Math.abs(c.z)<.36&&size.length()<.44){
          drift.set(0,.96,-.04); // Carry the stitched toy as a whole.
        }else if((key==='desk'||key==='childDesk'||key==='night')&&c.y>height+.015){
          drift.set(0,.95,.05);
        }else if(key==='plant')drift.set(0,.46,0);
        else if(bed&&size.x>item.w*.6&&size.z>item.d*.55)drift.x=drift.z=0;
        const k=drawer?.28:clamp((drift.y-.06)/.92);
        const t0=lead+.19*(1-k),t1=1.60+lead+k*1.03+(drawer?.28:0);
        pieces.push({mesh,base:mesh.position.clone(),c,drift,t0,t1,g,
          guide:drawer||size.length()>.33});
      }
    }
    if(!g.children.length)continue;
    hidden.push(original);
    const count=Math.max(4,Math.min(12,Math.floor(68/Math.max(1,items.length))));
    for(let j=0;j<count;j++){
      const angle=rand()*Math.PI*2;
      const at=new V((rand()-.5)*item.w,Math.min(1.24,height)*(.38+rand()*.62),(rand()-.5)*item.d).applyQuaternion(g.quaternion).add(g.position);
      sparks.push({at,angle,t:2.62+lead+rand()*.7,spin:rand()*8,star:j%3===0})
    }
  }

  // One draw call for all alignment lines, one for the little brass shavings.
  const lines=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array(pieces.length*6),3);
  lines.setAttribute('position',vertices.setUsage(T.DynamicDrawUsage));
  const gold=new T.LineBasicMaterial({color:0xe6a343,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const guides=new T.LineSegments(lines,gold);guides.frustumCulled=false;layer.add(guides);
  const chip=new T.OctahedronGeometry(1,0),glint=new T.MeshBasicMaterial({color:0xffd078,toneMapped:false});
  const flecks=new T.InstancedMesh(chip,glint,Math.max(1,sparks.length*2));
  flecks.frustumCulled=false;flecks.count=0;layer.add(flecks);
  for(const r of [lines,gold,chip,glint,flecks])owned.add(r);
  const tmp=new T.Object3D(),p=new V(),q=new V();
  engine.scene.add(layer);
  for(const g of hidden)g.visible=false;
  function dispose(){
    if(dead)return;
    dead=true;
    layer.removeFromParent();
    for(const g of hidden)g.visible=true;
    for(const obj of owned)obj.dispose();
    if(engine.rd)engine.rd.shadowMap.needsUpdate=true;
  }
  function update(t){
    if(dead)return false;
    if(t>=4.65||!pieces.length||engine.model.root!==root){dispose();return false}
    let n=0;
    for(const b of pieces){
      const up=ease((t-b.t0)/1.14),down=ease((t-b.t1)/.94),factor=up*(1-down);
      b.mesh.position.copy(b.base).addScaledVector(b.drift,factor);
      if(!b.guide||factor<.01)continue;
      p.copy(b.c).applyQuaternion(b.g.quaternion).add(b.g.position);
      q.copy(b.drift).applyQuaternion(b.g.quaternion).multiplyScalar(factor).add(p);
      vertices.setXYZ(n++,p.x,p.y,p.z);vertices.setXYZ(n++,q.x,q.y,q.z);
    }
    vertices.needsUpdate=true;lines.setDrawRange(0,n);
    gold.opacity=.7*ease(t/.8)*(1-ease((t-2.48)/1.31));
    let j=0;
    for(const b of sparks){
      const u=(t-b.t)/.88;
      if(u<=0||u>=1)continue;
      const size=Math.sin(u*Math.PI),r=u*.26;
      tmp.position.copy(b.at);
      tmp.position.x+=Math.cos(b.angle)*r;tmp.position.z+=Math.sin(b.angle)*r;
      tmp.position.y+=u*(.87-.96*u);
      if(b.star){
        tmp.quaternion.copy(engine.camera.quaternion);tmp.rotateZ(.13*Math.sin(u*3));
        tmp.scale.set(.011,.073,.009).multiplyScalar(size);tmp.updateMatrix();
        flecks.setMatrixAt(j++,tmp.matrix);tmp.rotateZ(Math.PI/2);tmp.scale.y*=.72;
      }else{
        tmp.rotation.set(b.spin+u*4,u*5,b.angle+u*3);
        tmp.scale.set(.010,.033,.005).multiplyScalar(size);
      }
      tmp.updateMatrix();flecks.setMatrixAt(j++,tmp.matrix);
    }
    flecks.count=j;flecks.instanceMatrix.needsUpdate=true;
    if(engine.rd)engine.rd.shadowMap.needsUpdate=true;
    return true
  }
  return {update,dispose};
}

