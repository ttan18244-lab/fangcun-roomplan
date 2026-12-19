import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {makeKit,batch} from './materials.js';
import {casework} from './case.js';
import {soft} from './soft.js';
import {kidsBed} from './kids-bed.js';
import {kidsStudy,kidsWall} from './kids-study.js';
export const yaw={n:0,w:Math.PI/2,s:Math.PI,e:-Math.PI/2};
const axis={n:[0,1],w:[1,0],s:[0,-1],e:[-1,0]};
function group(parent,name,x=0,y=0,z=0,angle=0){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);return g
}
function put(g,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o}
function box(g,m,x,y,z,w,h,d,r=0){
  if(Math.min(w,h,d)<=.00001)return;
  return put(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
function curtain(g,m,x,top,bottom,wd,mirror,reach){
  const geo=new T.PlaneGeometry(wd,top-bottom,64,30),attr=geo.attributes.position;
  for(let i=0;i<attr.count;i++){
    let u=geo.attributes.uv.getX(i), v=1-geo.attributes.uv.getY(i);
    let a=u*26.8+.42*Math.sin(v*3+u*5)+.16*Math.sin(u*15+v*3);
    const xx=mirror*(u-.5)*wd*(.84+.16*v)+.008*Math.cos(7*v+u*11);
    attr.setXYZ(i,xx,-v*(top-bottom)+.015*Math.pow(v,6)*(Math.cos(a)+1),.041*Math.sin(a)+.008*Math.sin(2*a)+.012*Math.sin(v*5+u*6));
  }geo.computeVertexNormals();put(g,geo,m,x,top,reach)
}
export function world(doc){
  const {r:R,openings,items,p,floor,wall,pattern}=doc;
  const {w,d,h}=R,root=new T.Group();root.name='RoomPlan';
  const kit=makeKit(p,floor,wall,pattern),{mat}=kit;
  const plaster=mat('wall'),oak=mat('wood',p.wood),trim=mat('plain','#eae5da'),slate=mat('metal','#564b3e'),light=mat('Light','#fff1ce');
  const floorGroup=group(root,'Floor');
  box(floorGroup,mat('floor'),w/2,-.067,d/2,w+.22,.134,d+.22);batch(floorGroup);
  const ceiling=group(root,'Ceiling');box(ceiling,mat('stone','#f5f3ee'),w/2,h+.049,d/2,w+.2,.098,d+.2);
  for(let x of [.19*w,.81*w])for(let z of [.23*d,.77*d]){
    put(ceiling,new T.CylinderGeometry(.067,.065,.009,32),trim,x,h-.004,z);
    put(ceiling,new T.CylinderGeometry(.05,.05,.01,32),slate,x,h-.006,z);
    put(ceiling,new T.CylinderGeometry(.042,.042,.005,32),light,x,h-.01,z)
  }batch(ceiling);
  const walls={},suns=[],lamps=[],motion={drawers:[],chairs:[],doors:[]};
  for(const side of ['n','e','s','w']){
    const horiz='ns'.includes(side),len=horiz?w:d,rev='sw'.includes(side);
    const g=walls[side]=group(root,'Wall_'+side,'es'.includes(side)?w:0,0,rev?d:0,yaw[side]);
    const holes=openings.filter(o=>o.wall===side).map(o=>({...o,at:rev?len-o.pos:o.pos})).sort((a,b)=>a.at-b.at);
    function panel(l,r,b,t){
      box(g,plaster,(l+r)/2,(t+b)/2,-.06,r-l,t-b,.12);
      if(!b)box(g,trim,(l+r)/2,.041,.009,r-l,.082,.018,.002)
    }
    let last=0;
    for(const op of holes){
      const a=op.at,v=op.width,l=a-v/2,r=a+v/2,isWin=op.type==='window';
      const bot=isWin?1:0,top=Math.min(isWin?2.15:2.05,h-(isWin?.3:.1));
      panel(last,l,0,h);panel(l,r,top,h);last=r;
      if(isWin){
        panel(l,r,0,bot);
        const win=mat('plain','#e5e0d6',.33);
        for(let x of [l+.024,r-.024])box(g,win,x,(bot+top)/2,-.062,.048,top-bot,.094,.004);
        for(let y of [bot+.027,top-.027])box(g,win,a,y,-.062,v,.054,.094,.003);
        box(g,trim,a,bot+.008,-.03,v+.064,.027,.205,.005);
        let count=Math.max(1,Math.round(v/.88));
        for(let i=1;i<count;i++)box(g,win,l+i*v/count,(bot+top)/2,-.066,.042,top-bot-.08,.084,.004);
        put(g,new T.PlaneGeometry(v-.076,top-bot-.075),mat('Glass'),a,(top+bot)/2,-.085);
        const fold=mat('Drapes','#e8decd');
        const rodH=Math.min(h-.06,top+.37);
        const crowded=items.some(o=>{
          let dist={n:o.z-o.rd/2,s:d-o.z-o.rd/2,w:o.x-o.rw/2,e:w-o.x-o.rw/2}[side];
          return dist<.17&&Math.abs((horiz?o.x:o.z)-op.pos)<(v+(horiz?o.rw:o.rd))/2+.1
        });
        box(g,trim,a,rodH,.073,v+.08,.023,.055,.006);
        const cw=Math.min(.36,v*.18);
        for(let k of [-1,1])curtain(g,fold,a+k*(v/2-cw*.39),rodH-.012,crowded?1.04:.012,cw,k,.094);
        for(let i=0;i<4;i++){box(g,mat('wood','#d5c1a3'),a,top-.086-i*.036,-.008,v-.11,.005,.041,.001)?.rotateX(.26)}
        let pt=new T.Vector3(a,(top+bot)/2,0).applyEuler(g.rotation).add(g.position);
        suns.push({normal:axis[side],pt,width:v})
      }else{
        for(let x of [l+.013,r-.013])box(g,oak,x,top/2,-.035,.068,top+.016,.118,.004);
        box(g,oak,a,top-.011,-.035,v+.043,.064,.118,.004);
        const node=group(root,'Door_'+op.id);
        box(node,oak,(v-.074)/2,top/2-.014,-.03,v-.074,top-.064,.052,.006);
        box(node,slate,v-.17,1,.009,.05,.105,.023,.009);
        box(node,slate,v-.221,1.023,.037,.14,.021,.032,.006);
        batch(node);node.rotation.y=yaw[side];
        node.position.copy(new T.Vector3(l+.037,0,-.018).applyEuler(g.rotation).add(g.position));
        motion.doors.push({node,side,angle:yaw[side],zone:op.zone});
        box(g,oak,a,.007,-.052,v,.011,.13,.003)
      }
    }
    panel(last,len,0,h);
    // Keep artwork attached to a free wall behind upholstered furniture.
    const subjects=items.filter(i=>i.side===side&&(/^(bed|sofa)/.test(i.key)));
    for(const i of subjects){
      const center=horiz?i.x:i.z,a=rev?len-center:center,aw=Math.min(.77,i.w*.44),y=Math.min(h-.54,1.72);
      if(holes.some(o=>Math.abs(o.at-a)<(aw+o.width)/2+.06))continue;
      if(items.some(j=>j.h>1.1&&Math.abs(center-(horiz?j.x:j.z))<(aw+(horiz?j.rw:j.rd))/2&&({n:j.z,s:d-j.z,w:j.x,e:w-j.x}[side])<.65))continue;
      box(g,mat('wood','#755a42'),a,y,.024,aw,aw*1.16,.042,.004);
      box(g,trim,a,y,.046,aw-.034,aw*1.16-.034,.005);
      put(g,new T.PlaneGeometry(aw*.8,aw*.94),mat('art'),a,y,.049)
    }
    const ledges=[];
    for(const i of items.filter(j=>j.key==='bedKids')){
      const center=horiz?i.x:i.z,a=rev?len-center:center;
      const near=({n:i.z-i.rd/2,s:d-i.z-i.rd/2,w:i.x-i.rw/2,e:w-i.x-i.rw/2})[side];
      if(near>.12||(horiz?i.rw:i.rd)<1.8||a<.66||a>len-.66||h<1.95)continue;
      if(holes.some(o=>Math.abs(o.at-a)<.7+o.width/2)||ledges.some(x=>Math.abs(a-x)<1.34))continue;
      if(items.some(j=>j.h>1.1&&Math.abs(center-(horiz?j.x:j.z))<.68+(horiz?j.rw:j.rd)/2&&({n:j.z-j.rd/2,s:d-j.z-j.rd/2,w:j.x-j.rw/2,e:w-j.x-j.rw/2}[side])<.11))continue;
      kidsWall(group(g,'Reading rail',a,1.4),kit);ledges.push(a)
    }
    batch(g);
  }
  for(const i of items){
    const fg=group(root,i.key+'_'+i.id,i.x,0,i.z,yaw[i.side]);
    if(i.key==='bedKids'){
      const parts=kidsBed(fg,i.w,i.d,i.h,kit,i.sign);
      fg.remove(...parts);batch(fg);
      parts.forEach((node,j)=>{batch(node);fg.add(node);motion.drawers.push({node,sign:i.sign,zone:i.spaces[j]})});
      continue
    }
    if(i.key.startsWith('child'))kidsStudy(fg,i.key,i.w,i.d,i.h,kit);
    else if(/^(bed|sofa|armchair|rug)/.test(i.key))soft(fg,i.key,i.w,i.d,i.h,kit);
    else casework(fg,i.key,i.w,i.d,i.h,kit);
    fg.traverse(o=>{
      if(!o.isMesh)return;
      if(o.name==='Bedside glow'||o.name==='Desk glow'){
        o.material.name='LampShade_'+i.key;
        if(i.key==='childDesk'){lamps.push(o.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,-.035,0)));return}
        const v=i.key==='night'?new T.Vector3(-.085,i.h+.23,-.05):new T.Vector3(-i.w*.345,i.h+.335,-.145);
        lamps.push(v.applyEuler(fg.rotation).add(fg.position))
      }
    });batch(fg)
    if(i.key==='childSeat')motion.chairs.push({node:fg,x:i.x,z:i.z,id:i.id,zone:i.spaces[0]})
  }
  root.updateMatrixWorld(true);
  return {root,walls,ceiling,suns,lamps,motion}
}
export function illum(scene,model,r,period,orbit,lightweight){
  const old=scene.getObjectByName('Lighting');
  if(old){old.traverse(o=>o.shadow?.dispose());old.removeFromParent()}
  const L=group(scene,'Lighting'),{suns,lamps}=model,n=suns.length;
  const dusk=period===1,night=period===2;
  scene.environmentIntensity=night?.078:orbit?.45:.28;
  scene.backgroundIntensity=night?.014:dusk?1.4:3.6;
  scene.backgroundBlurriness=night?.21:.037;
  L.add(new T.HemisphereLight(night?0xb6c5ec:dusk?0xffe8ca:0xfff8ef,night?0x9e8862:0xe2c4a2,night?.36:orbit?1.78:n?1.2:1.83));
  if(n&&!night){
    const sun=new T.DirectionalLight(dusk?0xffbc7b:0xffedd0,dusk?3.7:4.06),s=[...suns].sort((a,b)=>b.width-a.width)[0];
    const [x,z]=s.normal,reach=Math.max(r.w,r.d,r.h)*.85+1;
    sun.target.position.set(r.w/2,r.h*.43,r.d/2);
    sun.position.copy(sun.target.position).add(new T.Vector3(-x+z*.29,dusk?.34:.60,-z-x*.29).multiplyScalar(reach*1.85));
    sun.castShadow=true;sun.shadow.mapSize.setScalar(lightweight?1024:2048);
    const sc=sun.shadow.camera;Object.assign(sc,{left:-reach,right:reach,bottom:-reach,top:reach,near:.05,far:reach*5});sc.updateProjectionMatrix();
    sun.shadow.bias=-.00018;sun.shadow.normalBias=.009;sun.shadow.radius=4;sun.shadow.blurSamples=12;
    L.add(sun,sun.target);
    for(const q of suns.slice(0,5)){
      const a=new T.PointLight(dusk?0xffdaba:0xe2f1ff,(dusk?1.9:3.6)*q.width/Math.sqrt(n),Math.max(r.w,r.d)*1.6,1.67);
      a.position.copy(q.pt).add(new T.Vector3(-q.normal[0],.28,-q.normal[1]).multiplyScalar(.95));L.add(a)
    }
  }
  const ceiling=new T.PointLight(night?0xffca85:0xffe2b7,night?(lamps.length?2.05:4.6):n?.65:4.4,10,1.4);
  ceiling.position.set(r.w/2,r.h-.35,r.d/2);L.add(ceiling);
  for(const p of lamps.slice(0,6)){
    const bulb=new T.PointLight(0xffbb70,night?.54:dusk?.25:.105,1.95,1.65);bulb.position.copy(p);L.add(bulb)
  }
}
