import {icons} from './icons.js';
import {initAtelier} from './atelier.js';
import {Engine} from './engine.js';
import {loadMaps} from './materials.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {objBlob} from './obj.js';
import {renderKit} from './export-render.js';
import {toggle,advance,stateMotion,motionUI,curatedKey} from './kids-actions.js';
const stage=$('#stage'),cv=$('#room3d'),still=$('#still'),status=$('#status3d'),exportDialog=$('#stExport');
let engine,loaded=false,dirty=true,interacting=false,active=false,signature='',geoSig='',timer,rendering=false;
const keys=new Set(),pointers=new Map(),joy={x:0,y:0};
const mobile=matchMedia('(max-width:900px)');
const root=$('#view-studio');
const tick=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
icons();root.classList.toggle('closed',mobile.matches);
mobile.addEventListener('change',()=>root.classList.toggle('closed',mobile.matches));
if(window.MAPS.childHero)still.src=window.MAPS.childHero;
function stateKeys(doc=studioDoc()){
  return [doc,JSON.stringify([doc.r.w,doc.r.d,doc.r.h,doc.openings.map(o=>[o.wall,o.type,o.pos,o.width]),doc.items.map(i=>[i.key,i.x,i.z,i.side,i.w])])];
}
const originalGeo=stateKeys(masterDoc)[1],kidsGeo=stateKeys()[1];
const printKids=new Image();
if(window.MAPS.childOpen)printKids.src=window.MAPS.childOpen;
function isOriginalFinish(){
  return S.style==='japan'&&S.woodTone===1&&S.fabricTone===1&&S.floorMat==='oakNatural'&&S.wallMat==='paintSand'
}
window.roomStorageShot=()=>isOriginalFinish()&&S.room.type==='kids'&&stateKeys()[1]===kidsGeo&&printKids.naturalWidth?printKids:null;
function mkButton(parent,title,txt,fn,on){
  const b=document.createElement('button');b.type='button';b.title=title;b.setAttribute('aria-label',title);
  b.classList.toggle('lit',!!on);b.setAttribute('aria-pressed',String(!!on));b.textContent=txt;
  b.onclick=fn;parent.append(b);return b
}
function styles(){
  const pal=curFurnPalette();
  $('#suiteName').textContent=S.room.name;$('#sStyleName').textContent=pal.name;
  $('#suiteInfo').textContent=(S.room.w*S.room.d).toFixed(1)+' ㎡　·　'+S.room.w+' × '+S.room.d+' m　·　'+S.furniture.length+' 件家具';
  const st=$('#sStyles');st.replaceChildren();
  for(const k of STYLE_KEYS){
    const name=STYLES[k].name;
    const b=mkButton(st,name,name,()=>{if(k!==S.style){setStyle(k);histPush('更换风格');openScene()}},k===S.style);
    const i=new Image();i.src=styleThumbSrc(k);i.alt='';b.prepend(i)
  }
  const tones=$('#tones');tones.replaceChildren();
  for(const [field,kind,label] of [['woodTone','wood','木色'],['fabricTone','soft','布色']]){
    const div=document.createElement('div');tones.append(div);
    const l=document.createElement('span');l.className='label';l.textContent=label+'　'+(kind==='wood'?pal.woodName:pal.softName);div.append(l);
    for(let i=0;i<3;i++){
      const p=curFurnPalette(S.style,i,i);
      const b=mkButton(div,label+' · '+(kind==='wood'?p.woodName:p.softName),'',()=>{S[field]=i;histPush('调整'+label);openScene()},S[field]===i);
      b.style.background=p[kind]
    }
  }
  const sur=$('#surfaces');sur.replaceChildren();
  for(const [field,kind,name] of [['floorMat','floor','地板'],['wallMat','wall','墙面']]){
    const f=kind==='floor'?curFloor():curWall();
    const b=mkButton(sur,'点击更换'+name+' · '+f.name,'',()=>{
      const list=matList(kind);S[field]=list[(list.indexOf(S[field])+1)%list.length];histPush('更换'+name);openScene()
    });
    b.innerHTML='<i></i><div><span>'+name+'　↻</span>'+esc(f.name)+'</div>';
    b.querySelector('i').style.backgroundImage='url("'+matUrl(f.key)+'")'
  }
}
function freeKeys(){
  keys.clear();pointers.clear();joy.x=joy.y=0;$('#sJoy div').style.transform='';interacting=false;
}
function flags(){
  if(!engine)return;
  const mode=engine.mode;
  stage.dataset.mode=mode;
  $$('[data-view3]').forEach(b=>{b.classList.toggle('lit',b.dataset.view3===mode);b.setAttribute('aria-pressed',String(b.dataset.view3===mode))});
  $$('[data-time]').forEach(b=>{b.classList.toggle('lit',+b.dataset.time===engine.period);b.setAttribute('aria-pressed',String(+b.dataset.time===engine.period))});
  $('#sCamera').textContent='机位 0'+(engine.idx+1);
  $('.camset').hidden=mode!=='inside';$('#help3d').hidden=mode==='inside';
  $('#help3d').textContent=mode==='orbit'?'拖动旋转 · 滚轮或双指缩放':matchMedia('(pointer:coarse),(max-width:660px)').matches?'左侧摇杆移动 · 右侧滑动环顾':'W A S D 移动　·　拖动环顾　·　Esc 退出';
  $('#sMap').hidden=mode==='orbit';
  if(!engine.rd)$('#sMap').hidden=true;
  motionUI(engine);
  const shotKey=curatedKey(engine);
  const shot=window.MAPS[shotKey];
  const isStill=!!shot&&mode==='inside'&&engine.pristine&&engine.period===0&&isOriginalFinish();
  if(isStill&&still.dataset.idx!==shotKey){
    still.alt=S.room.name+' · 三维模型光追渲染';still.src=shot;still.dataset.idx=shotKey;
  }
  still.hidden=!isStill;
  $('#sMark').textContent=isStill?(engine.rd?'光追样片 · 拖动进入实时视图':'光追样片 · 当前浏览器不支持三维'):(mode==='orbit'?'鸟瞰模型':mode==='walk'?'第一人称 · 1.57 m':'实时渲染 · 拖动环顾');
  if(!engine.rd){status.hidden=isStill;status.textContent='此浏览器未启用 WebGL 2。请在开启硬件加速的 Chrome 或 Edge 中打开。仍可编辑布局和导出模型。'}
}
function mini(){
  drawPlan($('#miniMap'),{pad:11,colorOf:it=>furnColor(it)});pin()
}
function pin(){
  if(!engine||engine.mode==='orbit')return;
  const c=$('#miniPin'),g=prepCanvas(c);if(!g)return;
  const cam=planCam(c,11),pt=cam.P(engine.x,engine.z);
  g.save();g.translate(pt.x,pt.y);g.rotate(engine.angle);g.beginPath();g.moveTo(0,0);g.arc(0,0,30,-2.28,-.86);
  g.closePath();g.fillStyle='rgba(22,104,79,.36)';g.fill();
  g.beginPath();g.arc(0,0,4.3,0,Math.PI*2);g.fillStyle='#22634d';g.fill();g.strokeStyle='#fff';g.lineWidth=1.6;g.stroke();g.restore()
}
function openScene(){
  styles();if(!loaded)return;
  const sig=docSig(),[doc,gkey]=stateKeys();
  if(sig!==signature||!engine.model){
    const reset=gkey!==geoSig;geoSig=gkey;engine.suite=geoSig===originalGeo;engine.isKids=geoSig===kidsGeo;
    if(reset)engine.mode='inside';
    engine.use(doc,reset);
    signature=sig
  }
  flags();mini();dirty=true
}
function mode(k){
  if(!engine?.rd){toast('请启用浏览器硬件加速以使用三维浏览');return}
  if(!engine.switch(k)){toast('这间房没有足够的落脚空间，请先调整布局');return}
  freeKeys();dirty=true;flags();mini();if(mobile.matches)root.classList.add('closed')
}
function update(fast=false){
  if(!engine?.model)return;
  dirty=true;flags();
  if(fast){interacting=true;clearTimeout(timer);timer=setTimeout(()=>{interacting=false;dirty=true},145)}
}
function main(t){
  const dt=Math.min(.064,(t-(main.last||t))/1000);main.last=t;
  requestAnimationFrame(main);
  if(!active||!engine?.model||!engine.rd||rendering||document.hidden)return;
  const animated=advance(engine,dt);
  if(animated){flags();dirty=true}
  const moving=engine.mode==='walk'&&(keys.size||joy.x||joy.y);
  if(moving){
    const k=(a,b)=>Number(keys.has(a)||keys.has(b));
    const f=k('KeyW','ArrowUp')-k('KeyS','ArrowDown')-joy.y,r=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+joy.x;
    dirty=engine.move(f,r,dt*1.64)||dirty
  }
  if(dirty){
    dirty=false;
    if(still.hidden)engine.frame(interacting||!!moving||animated);
    if(animated)dirty=true;
    pin()
  }
}
function hideFull(){
  stage.classList.remove('immersive');if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});
}
window.studioRoute=route=>{active=route==='studio';freeKeys();if(!active)hideFull()};
window.studioOpen=openScene;
let lastView='',lastKey='';
window.roomVisual=()=>{
  if(!loaded||!engine)return '';
  try{
    if(signature!==docSig())openScene();
    if(advance(engine,1,true))flags();
    const k=JSON.stringify([signature,engine.mode,engine.idx,engine.angle,engine.tilt,engine.x,engine.z,engine.fov,engine.period,engine.az,engine.el,engine.zoom,still.hidden,stateMotion(engine)]);
    if(lastView&&k===lastKey)return lastView;
    const target=document.createElement('canvas');target.width=1600;target.height=900;
    const ctx=target.getContext('2d');
    if(!still.hidden&&still.complete&&still.naturalWidth)ctx.drawImage(still,0,0,1600,900);
    else if(engine.rd){engine.frame(false,1600,900);ctx.drawImage(cv,0,0);dirty=true}
    else return '';
    lastKey=k;lastView=target.toDataURL('image/jpeg',.93);return lastView
  }catch(e){console.warn('方案书使用体块视图',e);return ''}
};
window.studioThumb=()=>{
  const c=document.createElement('canvas');c.width=480;c.height=270;
  if(!still.hidden&&still.naturalWidth)c.getContext('2d').drawImage(still,0,0,c.width,c.height);
  else if(engine?.rd){engine.frame();c.getContext('2d').drawImage(cv,0,0,c.width,c.height)}
  else return '';
  return c.toDataURL('image/jpeg',.84)
};
$('#sPanel').onclick=()=>root.classList.toggle('closed');
for(const b of $$('[data-motion]'))b.onclick=()=>{
  if(!engine?.model||!engine.rd)return;
  freeKeys();toggle(engine,b.dataset.motion,toast);
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)advance(engine,1,true);
  update();mini()
};
$('#sFull').onclick=async()=>{
  if(stage.classList.contains('immersive')||document.fullscreenElement===stage){hideFull();return}
  try{await stage.requestFullscreen()}catch{stage.classList.add('immersive')}
};
$('#sReset').onclick=()=>{if(engine?.model){engine.preset(0);mode(engine.mode)}};
for(const b of $$('[data-view3]'))b.onclick=()=>mode(b.dataset.view3);
for(const b of $$('[data-time]'))b.onclick=()=>{
  if(!engine?.model)return;
  engine.period=+b.dataset.time;engine.lights();update()
};
for(const [sel,by] of [['#sPrev',-1],['#sNext',1]])$(sel).onclick=()=>{if(engine?.model){engine.preset(engine.idx+by);update()}};
$('#sMap').onclick=e=>{
  if(!engine?.rd)return;
  const rect=$('#miniPin').getBoundingClientRect(),cam=planCam($('#miniPin'),11);
  let loc=engine.free((e.clientX-rect.left-cam.ox)/cam.s,(e.clientY-rect.top-cam.oy)/cam.s);
  if(!loc){toast('当前没有可站立的位置');return}
  [engine.x,engine.z]=loc;mode('walk')
};
cv.addEventListener('pointerdown',e=>{
  if(!engine?.rd)return;
  if(mobile.matches)root.classList.add('closed');
  cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
});
cv.addEventListener('pointermove',e=>{
  const init=pointers.get(e.pointerId);if(!init)return;
  const x=e.clientX,y=e.clientY;
  if(pointers.size===1){engine.rotate(x-init[0],y-init[1])}
  else{
    const other=Array.from(pointers.values()).find(v=>v!==init);
    engine.wheel((Math.hypot(other[0]-init[0],other[1]-init[1])-Math.hypot(other[0]-x,other[1]-y))*3)
  }
  pointers.set(e.pointerId,[x,y]);update(true)
});
cv.onlostpointercapture=e=>{pointers.delete(e.pointerId);update(true)};
cv.addEventListener('wheel',e=>{e.preventDefault();if(engine?.rd){engine.wheel(e.deltaY);update(true)}},{passive:false});
const stick=$('#sJoy');
function dragStick(e){
  const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,k=Math.max(30,Math.hypot(dx,dy));
  joy.x=dx/k;joy.y=dy/k;stick.firstElementChild.style.transform='translate('+joy.x*30+'px,'+joy.y*30+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);dragStick(e)};
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))dragStick(e)};
stick.onlostpointercapture=()=>{joy.x=joy.y=0;stick.firstElementChild.style.transform='';dirty=true};
window.addEventListener('keydown',e=>{
  if(!active||!engine?.rd||e.ctrlKey||e.metaKey||e.altKey||exportDialog.open)return;
  if(e.key==='Escape'){hideFull();if(engine.mode!=='inside')mode('inside');return}
  if(!['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;
  e.preventDefault();e.stopImmediatePropagation();if(engine.mode!=='walk')mode('walk');keys.add(e.code)
},true);
window.addEventListener('keyup',e=>{if(keys.delete(e.code))dirty=true});
window.addEventListener('blur',freeKeys);document.addEventListener('visibilitychange',freeKeys);
new ResizeObserver(()=>{if(active){dirty=true;mini()}}).observe(stage);
$('#sSave').onclick=()=>{if(loaded&&saveCurrentProject())toast('已保存到「我的方案」')};
function dialog(){
  freeKeys();
  if(!engine?.model){toast('房间仍在加载中');return}
  if(advance(engine,1,true))update();
  $('#exportSub').textContent=S.room.name+' · '+STYLES[S.style].name+' · '+S.furniture.length+' 件家具';
  $('#exState').textContent='';exportDialog.showModal()
}
$('#sExport').onclick=dialog;$('#sPhoto').onclick=()=>{hideFull();dialog()};
$('#sClose').onclick=()=>exportDialog.close();
exportDialog.addEventListener('cancel',e=>{if(rendering)e.preventDefault()});
exportDialog.onclick=e=>{if(e.target===exportDialog&&!rendering)exportDialog.close()};
async function outputPhoto(){
  if(!engine.rd)throw Error('请使用支持 WebGL 2 的浏览器导出图片');
  try{
    engine.frame(false,3840,2160);
    if(engine.rd.getContext().isContextLost())throw Error('显卡显存不足，请关闭其他三维页面再试');
    return await new Promise(ok=>cv.toBlob(ok,'image/png'))
  }finally{engine.frame()}
}
async function exportFile(kind){
  if(kind==='cycles')return [await renderKit(engine,(await exportFile('glb'))[0]),'-光追渲染包.zip'];
  if(kind==='photo')return [await outputPhoto(),'-效果图.png'];
  if(kind==='obj')return [await objBlob(engine.model.root),'-OBJ.zip'];
  if(kind==='glb'){
    const data=await new GLTFExporter().parseAsync(engine.model.root,{binary:true,onlyVisible:false});
    return [new Blob([data],{type:'model/gltf-binary'}),'.glb']
  }
}
async function createExport(kind){
  if(rendering)return;
  if(kind==='json'){exportDialog.close();exportCurrent();return}
  if(kind==='pdf'){exportDialog.close();$('#exportPdf').click();return}
  const label=$('#exState');rendering=true;label.textContent=kind==='photo'?'正在生成 4K 图片…':'正在打包模型与纹理，请稍候…';
  $$('#stExport button').forEach(b=>b.disabled=true);
  try{
    await tick();const [data,suffix]=await exportFile(kind);
    if(!data?.size)throw Error('浏览器未能生成文件');
    const url=URL.createObjectURL(data),a=document.createElement('a');a.href=url;a.download=safeName(S.room.name)+'-'+STYLES[S.style].name+suffix;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000);
    label.textContent=kind==='cycles'?'解压后双击 preview.cmd 试渲染，或用 render-4K.cmd 生成 4K 图片。':'文件已生成 · '+(data.size/1048576).toFixed(1)+' MB';
  }catch(e){label.textContent='导出失败，'+e.message;console.error(e)}
  finally{rendering=false;$$('#stExport button').forEach(b=>b.disabled=false);dirty=true}
}
for(const b of $$('[data-ex]'))b.onclick=()=>createExport(b.dataset.ex);
async function start(){
  const ready=initAtelier();
  go('layout');
  try{
    if(window.MAPS.childHero){still.hidden=false;status.hidden=true}
    await loadMaps(window.MAPS);
    engine=new Engine(cv);loaded=true;status.hidden=true;
    ready();if(active)openScene();
    requestAnimationFrame(main);
    if(active&&!still.hidden&&engine.rd)requestAnimationFrame(()=>engine.frame());
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();status.textContent='三维画面暂时中断，正在恢复…';status.hidden=false;freeKeys()});
    cv.addEventListener('webglcontextrestored',()=>{status.hidden=true;engine.lights();dirty=true});
  }catch(e){console.error(e);status.textContent='三维视图加载失败，仍可使用建房与布局功能。'+e.message;status.hidden=false;ready(false)}
}
start();
