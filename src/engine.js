import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import {sky,release} from './materials.js';
import {world,illum} from './room.js';
const {sin,cos,atan2,hypot,max,min,PI}=Math;
export const keyNear=(k,v,lo,hi)=>Math.min(hi,Math.max(lo,v+k));
export class Engine {
  constructor(canvas){
    this.cv=canvas;this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(55,1.5,.024,72);
    this.camera.rotation.order='YXZ';this.mode='inside';this.period=0;this.idx=0;this.fov=55;
    this.az=.56;this.el=.64;this.zoom=1;
    this.lightweight=matchMedia('(max-width:800px)').matches;
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
    if(!gl)return;
    const rd=this.rd=new T.WebGLRenderer({canvas,context:gl,antialias:true,preserveDrawingBuffer:true});
    this.scene.environment=sky;
    this.scene.backgroundRotation.y=1.1;this.scene.environmentRotation.y=1.1;
    rd.toneMapping=T.ACESFilmicToneMapping;
    rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFShadowMap;rd.shadowMap.autoUpdate=false;
    if(gl.getExtension('EXT_color_buffer_float')){
      const composer=this.composer=new EffectComposer(rd);
      composer.addPass(new RenderPass(this.scene,this.camera));
      const ao=this.ao=new GTAOPass(this.scene,this.camera,480,320);
      ao.updateGtaoMaterial({radius:.59,thickness:.54,distanceExponent:1.35,distanceFallOff:1.35,scale:1.36,samples:16});
      ao.updatePdMaterial({lumaPhi:5,depthPhi:2,normalPhi:3,radius:5,samples:10});
      ao.blendIntensity=.96;composer.addPass(ao);composer.addPass(new OutputPass());
      this.fxaa=new ShaderPass(FXAAShader);composer.addPass(this.fxaa)
    }
  }
  use(doc,reset=true){
    if(this.model){this.model.root.removeFromParent();release(this.model.root)}
    this.doc=doc;this.r=doc.r;this.model=world(doc);this.scene.add(this.model.root);
    this.boxes=doc.items.filter(o=>o.key!=='rug');
    this.lights();if(reset)this.preset(0)
  }
  lights(){
    if(!this.rd)return;
    const orbit=this.mode==='orbit';
    illum(this.scene,this.model,this.r,this.period,orbit,this.lightweight);
    this.scene.background=orbit?new T.Color('#e9e7df'):sky;
    this.rd.toneMappingExposure=orbit?.94:this.period===2?.95:1.01;
    this.rd.shadowMap.needsUpdate=true;
  }
  valid(x,z,r=.18){
    const R=this.r;if(x<r||x>R.w-r||z<r||z>R.d-r)return false;
    return this.boxes.every(o=>hypot(max(0,Math.abs(o.x-x)-o.rw/2),max(0,Math.abs(o.z-z)-o.rd/2))>=r)
  }
  free(x,z,r=.18){
    if(this.valid(x,z,r))return [x,z];
    let best=Infinity,p=null;
    for(let i=r;i<this.r.w-r+.001;i+=.085)for(let j=r;j<this.r.d-r+.001;j+=.085){
      let l=(x-i)**2+(z-j)**2;
      if(l<best&&this.valid(i,j,r)){best=l;p=[i,j]}
    }return p
  }
  preset(idx){
    this.idx=(idx+4)%4;
    const {w,d}=this.r;
    const item=this.doc.items.find(o=>/^(bed|sofa|table4|desk)/.test(o.key));
    let tx=item?.x??w/2,tz=item?.z??d/2;
    const pts=[[w*.57,d-.2],[w-.25,d-.25],[.28,.28],[w-.26,.28]];
    if(item){
      const a={n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]}[item.side];
      pts[0]=[a[0]>0?w-.2:a[0]<0?.2:w*.58,a[1]>0?d-.2:a[1]<0?.2:d*.58];
      pts[1]=[a[0]>0?w-.25:.26,a[1]>0?d-.25:.26];
      pts[2]=[a[0]<0?.25:w-.22,a[1]<0?.25:d-.22];
      pts[3]=[a[0]>0?.25:w-.25,a[1]>0?.25:d-.25];
    }
    if(this.suite){
      if(this.idx===0){pts[0]=[2.7,3.91];tx=2.12;tz=.22}
      if(this.idx===1){pts[1]=[.43,3.31];tx=2.21;tz=.33}
      if(this.idx===2)pts[2]=[3.9,2.69];
      if(this.idx===3)pts[3]=[.64,.32];
    }
    const pt=this.free(...pts[this.idx],.08)||pts[this.idx];
    this.x=pt[0];this.z=pt[1];this.y=this.idx===0&&this.suite?1.16:1.42;
    if(this.idx!==0&&!(this.idx===1&&this.suite)){tx=tx*.56+w*.22;tz=tz*.56+d*.22}
    this.angle=atan2(tx-this.x,this.z-tz);this.tilt=this.idx===0&&this.suite?-.093:-.155;
    this.fov=this.idx===0&&this.suite?55:64;this.az=.56;this.el=.64;this.zoom=1;this.pristine=true;
    if(this.idx===1&&this.suite){this.fov=38;this.tilt=-.013;this.y=1.11}
    if(this.isKids){
      // The two sample viewpoints sit behind the open door. Stay on the room
      // side of its full sweep, even while the leaf is moving.
      const door=this.model.motion.doors.find(o=>o.goal||o.amount);
      const views=[[2.306,1.23,2.436,.87,.726,.73,68],[2.33,.94,2.28,.85,.15,1.21,56],[1.23,1.17,1.94,1.82,.95,.19,47],[2.22,1.15,.76,.49,1.03,1.91,59]];
      if(door){
        views[0]=[door.zone.x-.10,1.32,2.42,1,.74,.66,70];
        views[1]=[2.33,1.47,door.zone.y-.08,1.06,.30,1.14,62];
      }
      const [x,y,z,cx,cy,cz,fov]=views[this.idx];
      [this.x,this.z]=this.free(x,z,.05)||[x,z];this.y=y;this.angle=atan2(cx-this.x,this.z-cz);this.tilt=atan2(cy-y,hypot(cx-this.x,this.z-cz));this.fov=fov
    }
  }
  switch(mode){
    if(mode==='walk'){
      const point=this.free(this.x,this.z);
      if(!point)return false;
      [this.x,this.z]=point;this.y=1.57;this.fov=66;this.tilt=-.1;this.pristine=false;
    }
    if(mode==='inside')this.preset(this.idx);
    if(mode==='orbit'){this.az=.56;this.el=.64;this.zoom=1}
    this.mode=mode;this.lights();return true
  }
  move(forward,right,steps){
    const len=max(hypot(forward,right),1),n=Math.ceil(steps/.038);
    const dx=(forward*sin(this.angle)+right*cos(this.angle))*steps/(len*n);
    const dz=(-forward*cos(this.angle)+right*sin(this.angle))*steps/(len*n);
    let changed=false;
    for(let j=0;j<n;j++){
      if(dx&&this.valid(this.x+dx,this.z)){this.x+=dx;changed=true}
      if(dz&&this.valid(this.x,this.z+dz)){this.z+=dz;changed=true}
    }return changed
  }
  rotate(dx,dy){
    if(this.mode==='orbit'){
      this.az-=dx*.006;this.el=keyNear(dy*.005,this.el,.14,1.535);
    }else{
      this.angle+=dx*.004;this.tilt=keyNear(-dy*.004,this.tilt,-1.28,1.27);
    }this.pristine=false
  }
  wheel(by){
    if(this.mode==='orbit')this.zoom=keyNear(by*.0009,this.zoom,.42,2.15);
    else this.fov=keyNear(by*.037,this.fov,34,91);this.pristine=false
  }
  pose(aspect){
    const {w,d,h}=this.r,cam=this.camera;
    const orbit=this.mode==='orbit';
    cam.aspect=aspect;this.model.ceiling.visible=!orbit;
    if(orbit){
      cam.fov=39;
      const distance=hypot(w,d,h*.75)*1.77*this.zoom/max(.42,min(aspect,1));
      cam.position.set(w/2+sin(this.az)*distance*cos(this.el),h*.34+sin(this.el)*distance,d/2+cos(this.az)*distance*cos(this.el));
      cam.lookAt(w/2,h*.34,d/2)
    }else{
      cam.fov=max(this.fov,min(90,this.fov+(1.05-aspect)*24));
      cam.position.set(this.x,this.y,this.z);cam.rotation.set(this.tilt,-this.angle,0,'YXZ');
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    for(const [k,g] of Object.entries(this.model.walls)){
      const value=!orbit||({n:cam.position.z>=0,e:cam.position.x<=w,w:cam.position.x>=0,s:cam.position.z<=d})[k];
      if(g.visible!==value){g.visible=value;if(this.rd)this.rd.shadowMap.needsUpdate=true}
    }
    for(const op of this.model.motion.doors)op.node.visible=this.model.walls[op.side].visible||!!op.amount;
  }
  frame(fast=false,width=0,height=0){
    if(!this.rd||!this.model)return;
    let w=this.cv.clientWidth,h=this.cv.clientHeight;
    if(!width&&(!w||!h))return;
    const px=min(devicePixelRatio||1,fast?1:1.5,Math.sqrt((fast?1.1e6:2.6e6)/(w*h)));
    const W=width||Math.round(w*px),H=height||Math.round(h*px);
    this.pose(W/H);
    const rd=this.rd;
    if(this.cv.width!==W||this.cv.height!==H)rd.setSize(W,H,false);
    if(this.composer&&!fast){
      if(this.w!==W||this.h!==H){
        this.w=W;this.h=H;this.composer.setSize(W,H);this.fxaa.uniforms.resolution.value.set(1/W,1/H)
      }
      this.composer.render();
    }else rd.render(this.scene,this.camera)
  }
}
