import * as T from 'three';
import {Engine} from './engine.js';
import {thumbnail} from './catalog.js';
import {assembly} from './surprise.js';
import {findSpot} from './placement.js';
const symbols=[
'M4 19h16L18 9a6 6 0 0 0-12 0zm4 0v2m8-2v2M5 10h14M9 7v3m6-3v3M7 14h10',
'M3 17V6h18v11m-18-6h18M3 17h18M5 17v3m14-3v3M6 11V8h5v3m2 0V8h5v3',
'M4 3h16v17H4zM12 3v17M9 10v3m6-3v3M6 20v1m12-1v1',
'M3 9h18v3H3zM5 12v8m14-8v8m-8-8v5h8M7 9V4h5v5',
'M5 11V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M5 19v2m14-2v2M2 12a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v6H2z',
'M7 14h10l-1 7H8zm5-1V7m0 5C4 12 3 9 3 5c5 0 9 2 9 7zm0-2c0-6 4-8 9-8 0 5-4 8-9 8z'];
const icon=s=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+s+'"/></svg>';
const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
function current(){return S.furniture.find(i=>i.id===selId)}
export function initAtelier(){
  const root=$('#view-layout'),board=$('#workbench'),cv=$('#atelierCanvas'),shelf=$('#libBox'),panel=$('#aCheckDialog');
  const live=()=>currentRoute==='layout', flat=()=>root.dataset.space==='plan';
  let loaded=false,group=0,page=0,stamp='',msgTimer,styleSig='',roomType='',sceneKey='',engine,selected,fit=1,zoom=1,px=0,py=0,az=.57,el=.68;
  let fallback=false,dragMode=false,raf=0,settle,drop,film,tween,lastHit,focused=null,glow;
  const points=new Map(),ray=new T.Raycaster();
  function say(msg){
    const n=$('#aMessage');n.textContent=msg;n.classList.add('on');clearTimeout(msgTimer);
    msgTimer=setTimeout(()=>n.classList.remove('on'),2600)
  }
  const groups=LIB.map((g,i)=>{
    const b=document.createElement('button');b.type='button';b.innerHTML=icon(symbols[i])+'<span>'+g.g+'</span>';
    b.onclick=()=>{group=i;page=0;library()};$('#aTypes').append(b);return b
  });
  function library(){
    if(!live())return;
    if(roomType!==S.room.type){
      roomType=S.room.type;
      group=({kids:0,bedroom:1,living:4,study:3,dining:3})[roomType]??0;
      page=0
    }
    const pg=LIB[group],pages=Math.ceil(pg.items.length/4),key=[group,page,S.style,S.woodTone,S.fabricTone,loaded].join('/');
    if(styleSig!==key){
      styleSig=key;
      groups.forEach((b,i)=>b.setAttribute('aria-pressed',String(group===i)));
      $('#aPager>div').hidden=pages<2;$('#aBack').disabled=!page;$('#aNext').disabled=page+1>=pages;
      $('#aPage').textContent=(page+1)+' / '+pages;
      shelf.replaceChildren();
      for(const k of pg.items.slice(page*4,page*4+4)){
        const f=FURN[k],b=document.createElement('button'),w=Math.round(f.w*100),d=Math.round(f.d*100);
        b.type='button';b.className='aCard';b.dataset.item=k;
        b.setAttribute('aria-label','添加'+f.name+'，'+w+' × '+d+' 厘米');
        b.innerHTML='<span class="ac-art"></span><span class="ac-title"><strong>'+f.name+'</strong><small>'+w+' × '+d+' cm</small></span><span aria-hidden="true" class="ac-plus">+</span>';
        const art=b.firstChild;
        const vector=()=>{art.innerHTML=icon(symbols[group]);art.firstChild.style.cssText='width:42%;color:#a08963;max-height:70%'};
        vector();
        if(loaded&&!fallback)thumbnail(k).then(url=>{
          if(!b.isConnected)return;
          const im=new Image();im.alt='';im.src=url;art.replaceChildren(im)
        }).catch(vector);
        b.onclick=()=>add(k,b);shelf.append(b)
      }
    }
    for(const b of shelf.children)b.classList.toggle('selected',current()?.key===b.dataset.item);
  }
  $('#aBack').onclick=()=>{if(page){page--;library()}};
  $('#aNext').onclick=()=>{if((page+1)*4<LIB[group].items.length){page++;library()}};
  function add(k,b){
    if(!loaded){say('正在准备房间，请稍候');return}
    stopFilm();finishDrop();
    const {item,reason}=findSpot(k);
    if(!item){
      if(!reduce.matches)b.animate([{transform:'translateX(0)'},{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'translateX(0)'}],{duration:230});
      say(reason);return
    }
    if(delMode)setDelMode(false);
    if(flat())view(false);
    S.furniture.push(item);selId=item.id;hideNotice();delUndo=null;
    const prior={az,el,zoom,px,py};
    home(false);renderLayout();histPush('添加「'+FURN[k].name+'」');
    say(reason);
    if(!fallback&&!reduce.matches){
      const obj=piece(item);
      if(obj){
        const r=rectOf(item),cx=r.x+r.w/2,cz=r.y+r.d/2;
        const toAz=({n:.58,s:2.42,e:-.68,w:.8})[modelSide(item)];
        const da=Math.atan2(Math.sin(toAz-prior.az),Math.cos(toAz-prior.az));
        const shelves=['wardrobe','wardrobeS','childTower','bookshelf','sideboard','dresser','tvcab'];
        const spin=shelves.includes(k)||k.startsWith('sofa')||k.startsWith('bed');
        const arc=spin?da:0,lead=Math.abs(arc)>.7?390:prior.zoom>1.4?270:70;
        drop={obj,y:obj.position.y,angle:obj.rotation.y,start:0,prior,lead,arc,width:r.w,depth:r.d};
        glow.position.set(cx,.035,cz);glow.visible=false;
        if(selected)selected.visible=false;
        draw()
      }
    }
  }
  function piece(it){return it&&engine?.model?.root.getObjectByName(it.key+'_'+it.id)}
  function finishDrop(){
    if(drop){drop.obj.position.y=drop.y;drop.obj.rotation.y=drop.angle;drop.obj.scale.setScalar(1);drop=null;glow.visible=false;if(selected)selected.visible=true;engine.rd.shadowMap.needsUpdate=true}
  }
  function stopFilm(){
    if(!film)return;
    film.fx.dispose();az=film.az;el=film.el;zoom=film.zoom;px=film.x;py=film.y;
    film=null;board.classList.remove('film');$('#aFilm').hidden=true;
    syncSelection();draw()
  }
  $('#woodMark').onclick=()=>{
    if(film){stopFilm();return}
    if(!S.furniture.length){say('先挑一件家具，再轻敲小木椅');return}
    if(!loaded||fallback){say('请启用浏览器硬件加速来观看装配');return}
    if(flat())view(false);
    finishDrop();tween=null;
    if(reduce.matches){say('小木椅藏着一段装配动画，关闭系统的减少动态效果后可观看');return}
    film={fx:assembly(engine),start:0,az,el,zoom,x:px,y:py};
    board.classList.add('film');$('#aFilm').hidden=false;$('#aMessage').classList.remove('on');$('#aMoreMenu').hidden=true;
    if(selected)selected.visible=false;draw()
  };
  function camera(aspect){
    const e=engine,{w,d,h}=e.r,c=e.camera,W=cv.clientWidth||800,H=cv.clientHeight||600;
    const span=Math.hypot(w,d),distance=Math.max(span+h,4)*2;
    const dir=new T.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
    const center=new T.Vector3(w/2,h*.41,d/2);
    c.clearViewOffset();c.aspect=aspect;c.fov=26;c.far=Math.max(80,distance*2);c.zoom=1;
    c.position.copy(center).addScaledVector(dir,distance);c.lookAt(center);c.updateProjectionMatrix();c.updateMatrixWorld();
    e.model.ceiling.visible=false;
    const show={n:c.position.z>=0,e:c.position.x<=w,s:c.position.z<=d,w:c.position.x>=0};
    for(const [side,node] of Object.entries(e.model.walls)){
      if(node.visible!==show[side]){node.visible=show[side];e.rd.shadowMap.needsUpdate=true}
    }
    for(const op of e.model.motion.doors)op.node.visible=show[op.side];
    const bounds=new T.Box3();
    for(const x of [0,w])for(const z of [0,d])for(const y of [-.14,h]){
      if(y===h&&!show[x?'e':'w']&&!show[z?'s':'n'])continue;
      bounds.expandByPoint(new T.Vector3(x,y,z).project(c))
    }
    const size=bounds.getSize(new T.Vector3()),ctr=bounds.getCenter(new T.Vector3());
    const availableW=W<520?.9:.86,availableH=board.classList.contains('wide')?.83:H<435?.69:H<590?.72:.745;
    fit=Math.min(availableW*2/size.x,availableH*2/size.y);
    c.zoom=zoom*fit;
    c.setViewOffset(W,H,ctr.x*c.zoom*W/2-px,-ctr.y*c.zoom*H/2-py+H*(H<500?.015:.036),W,H);
    c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  function makeEngine(){
    engine=new Engine(cv);
    if(!engine.rd)throw Error('WebGL 2 unavailable');
    engine.mode='orbit';engine.pose=camera;engine.lightweight=true;
    glow=new T.Mesh(new T.RingGeometry(.466,.5,80),new T.MeshBasicMaterial({transparent:true,color:0xf4bc65,depthWrite:false,toneMapped:false,side:T.DoubleSide}));
    glow.rotation.x=-Math.PI/2;glow.visible=false;engine.scene.add(glow);
    cv.oncontextmenu=e=>e.preventDefault();
    cv.addEventListener('webglcontextrestored',()=>{sceneKey='';refresh()})
  }
  function syncSelection(){
    const it=current(),panel=$('#aSelection');
    panel.hidden=!it||delMode;
    $('#aPiece').textContent=it?furnName(it)+' · '+Math.round(itemW(it)*100)+' × '+Math.round(FURN[it.key].d*100)+' cm':'';
    $('#aEdit').hidden=flat();$('#aFocus').hidden=flat()||fallback;
    $('#aHint').hidden=!panel.hidden||delMode;
    $('#aHint').textContent=flat()?'拖动摆放 · 双击旋转 · 选中后可改尺寸':fallback?'拖动旋转 · 滚轮缩放':'拖动旋转 · 滚轮缩放 · 双击家具看细节';
    if(selected){selected.removeFromParent();selected.geometry.dispose();selected.material.dispose();selected=null}
    if(!it||!engine?.model||flat()||fallback)return;
    const r=rectOf(it),m=.022,x=r.x-m,z=r.y-m,w=r.w+2*m,d=r.d+2*m,a=Math.min(w,d,.34)*.23;
    const pts=[];for(const [cx,cz,dx,dz] of [[x,z,1,1],[x+w,z,-1,1],[x+w,z+d,-1,-1],[x,z+d,1,-1]]){
      pts.push(cx+dx*a,.022,cz,cx,.022,cz,cx,.022,cz,cx,.022,cz+dz*a)
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    selected=new T.LineSegments(g,new T.LineBasicMaterial({color:0x326047,depthTest:false,transparent:true,opacity:.94}));
    selected.renderOrder=9;engine.scene.add(selected)
  }
  function refresh(){
    if(!live())return;
    $('#aName').textContent=S.room.name;$('#aSize').textContent=(S.room.w*S.room.d).toFixed(1)+' ㎡';
    $('#aCount').innerHTML='已摆入 <b>'+S.furniture.length+'</b> 件';
    const count=$$('#checkList .check:not(.ok)').length;
    $('#aChecks span').textContent=count?count+' 项待看':'布局通过';$('#aChecks').classList.toggle('warn',!!count);
    if(!loaded)return;
    if(!flat()&&!fallback){
      const key=docSig();
      if(key!==sceneKey||!engine?.model){
        finishDrop();stopFilm();tween=null;
        const dims=S.room.type+'-'+roomSig();
        if(dims!==stamp){stamp=dims;home(false)}
        engine.use(studioDoc(),false);sceneKey=key;
        engine.scene.background=new T.Color('#f2f0e9');engine.rd.toneMappingExposure=.98;
        const L=engine.scene.getObjectByName('Lighting');
        for(const lamp of L.children)if(lamp.isDirectionalLight){
          lamp.position.copy(lamp.target.position).add(new T.Vector3(3.7,11,4.5));lamp.intensity=1.7;
          lamp.shadow.radius=7;lamp.shadow.normalBias=.006
        }
        engine.scene.environmentIntensity=.39;
      }
    }
    syncSelection();draw()
  }
  function draw(){
    if(!live()||!loaded||flat())return;
    if(!raf)raf=requestAnimationFrame(frame)
  }
  function frame(t){
    raf=0;if(!live()||flat())return;
    if(fallback){$('#prevCanvas').style.transform='translate('+px+'px,'+py+'px) scale('+zoom+')';$('#aScale').textContent=Math.round(zoom*100)+'%';return}
    if(!engine?.model)return;
    if(tween){
      const a=1-(1-bound((t-tween.t)/340,0,1))**3;
      zoom=T.MathUtils.lerp(tween.z,tween.nz,a);px=T.MathUtils.lerp(tween.x,tween.nx,a);py=T.MathUtils.lerp(tween.y,tween.ny,a);
      if(a>=1)tween=null
    }
    if(drop){
      if(!drop.start)drop.start=t;
      const time=t-drop.start;
      const v=bound((time-drop.lead)/740,0,1),u=bound(v/.63,0,1),p=drop.prior;
      const a=1-(1-bound(time/(drop.lead+280),0,1))**3;
      az=p.az+drop.arc*a;el=T.MathUtils.lerp(p.el,.79,a);zoom=T.MathUtils.lerp(p.zoom,1,a);px=p.px*(1-a);py=p.py*(1-a);
      const lift=v<.63?(1-u*u)*.89:Math.sin((v-.63)/.37*Math.PI)*.082;
      drop.obj.position.y=drop.y+lift;drop.obj.rotation.y=drop.angle+(1-u)*.18;
      drop.obj.scale.setScalar(.03+.97*(1-(1-bound(v/.31,0,1))**3));
      const pulse=bound((v-.58)/.42,0,1);
      glow.visible=pulse>0;glow.material.opacity=.94*(1-pulse);
      glow.scale.set((.6+drop.width)*(1+pulse*.48),(.6+drop.depth)*(1+pulse*.48),1);
      engine.rd.shadowMap.needsUpdate=true;
      if(v===1)finishDrop()
    }
    if(film){
      if(!film.start)film.start=t;
      const s=(t-film.start)/1000,f=Math.sin(Math.PI*Math.min(1,s/4.65));
      const ease=bound(f*2.3,0,1);
      az=film.az+f*.38;el=T.MathUtils.lerp(film.el,.79,ease);zoom=T.MathUtils.lerp(film.zoom,.91,ease);px=film.x*(1-ease);py=film.y*(1-ease);
      if(!film.fx.update(s))stopFilm()
    }
    $('#aScale').textContent=Math.round(zoom*100)+'%';
    board.classList.toggle('closeup',zoom>1.035||Math.abs(px)+Math.abs(py)>10);
    const fast=!!(drop||film||tween||points.size||settle);
    engine.scene.background.set(fast?'#efede7':'#fffcf4');
    engine.frame(fast);
    if(drop||film||tween)draw()
  }
  function home(redraw=true){
    finishDrop();tween=null;zoom=1;px=py=0;az=.57;el=.68;focused=null;
    if(fallback){prevOrbit=0;paintPrev()}
    if(redraw)draw()
  }
  function changeZoom(factor,x=0,y=0){
    stopFilm();finishDrop();tween=null;focused=null;
    const newZ=bound(zoom*factor,.54,5),ratio=newZ/zoom;
    px=x-(x-px)*ratio;py=y-(y-py)*ratio;zoom=newZ;draw()
  }
  function focus(it){
    const obj=piece(it);if(!obj||fallback)return;
    stopFilm();finishDrop();
    if(focused===it.id){home();return}
    home(false);focused=it.id;
    const b=new T.Box3().setFromObject(obj),sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
    const dir=modelSide(it);
    if(dir==='e')az=-.71;if(dir==='s')az=2.62;if(dir==='w')az=1.02;
    if(it.key==='bedKids')az=({n:1.02,e:-.48,w:.5,s:2.12})[dir]+(kidsSign(it)<0?-1.82:0);
    el=.52;
    const W=cv.clientWidth,H=cv.clientHeight;
    camera(W/H);
    const v=c.project(engine.camera);
    const r=bound(Math.min(S.room.w,S.room.d)*1.48/Math.max(sz.x,sz.y,sz.z),1.5,4.7);
    const nx=-v.x*W*.5*r,ny=(v.y-(H<500?.03:.072))*H*.5*r-H*.045;
    if(reduce.matches){zoom=r;px=nx;py=ny}
    else tween={t:performance.now(),x:0,y:0,z:1,nz:r,nx,ny};
    draw()
  }
  function hit(x,y){
    const rect=cv.getBoundingClientRect();
    ray.setFromCamera({x:(x-rect.left)/rect.width*2-1,y:1-(y-rect.top)/rect.height*2},engine.camera);
    const nodes=S.furniture.map(piece).filter(Boolean);
    const first=ray.intersectObjects(nodes,true)[0];
    if(!first)return null;
    let obj=first.object;
    while(obj.parent&&obj.parent!==engine.model.root)obj=obj.parent;
    return S.furniture.find(i=>piece(i)===obj)
  }
  function pan(dX,dY){
    px=bound(px+dX,-board.clientWidth*zoom,board.clientWidth*zoom);
    py=bound(py+dY,-board.clientHeight*zoom,board.clientHeight*zoom)
  }
  const surface=$('#aScene');
  surface.onpointerdown=e=>{
    if(!loaded)return;
    stopFilm();finishDrop();tween=null;
    if(fallback&&e.button===0&&!dragMode&&e.pointerType!=='touch')return;
    surface.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,pan:e.button!==0||e.shiftKey||dragMode,move:false});
    if(points.size>1)for(const p of points.values())p.move=true
  };
  surface.onpointermove=e=>{
    const p=points.get(e.pointerId);if(!p)return;
    const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
    if(Math.hypot(x-p.sx,y-p.sy)>4)p.move=true;
    if(points.size===2){
      const q=Array.from(points.values()).find(o=>o!==p),b=surface.getBoundingClientRect();
      changeZoom(Math.max(1,Math.hypot(x-q.x,y-q.y))/Math.max(1,Math.hypot(p.x-q.x,p.y-q.y)),(x+q.x)/2-b.left-b.width/2,(y+q.y)/2-b.top-b.height/2);
      pan(dx/2,dy/2)
    }else if(p.move){
      focused=null;
      if(p.pan)pan(dx,dy);
      else if(fallback){prevOrbit+=dx*.55;paintPrev()}
      else{az-=dx*.006;el=bound(el+dy*.005,.15,1.54)}
    }
    p.x=x;p.y=y;draw()
  };
  surface.onpointerup=e=>{
    const p=points.get(e.pointerId);points.delete(e.pointerId);
    if(p&&!p.move&&!p.pan&&!fallback&&engine?.model){
      const it=hit(e.clientX,e.clientY),now=performance.now();
      if(delMode){if(it)deleteFurn(it);return}
      if(it&&lastHit?.id===it.id&&now-lastHit.at<450){focus(it);lastHit=null}
      else{
        if(!it&&lastHit?.id===null&&now-lastHit.at<430)home();
        selId=it?.id||null;lastHit={id:selId,at:now};
        syncSelection();library();renderFurnEditor()
      }
    }
    draw()
  };
  surface.onlostpointercapture=surface.onpointercancel=e=>{points.delete(e.pointerId);draw()};
  surface.addEventListener('wheel',e=>{
    e.preventDefault();const b=surface.getBoundingClientRect();
    changeZoom(Math.exp(-bound(e.deltaY*(e.deltaMode===1?16:1),-260,260)*.0019),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
    clearTimeout(settle);settle=setTimeout(()=>{settle=null;draw()},135)
  },{passive:false});
  function view(plan){
    stopFilm();finishDrop();points.clear();tween=null;
    root.dataset.space=plan?'plan':'3d';
    $('#aScene').hidden=plan;$('#aPlan').hidden=!plan;$('#aControl').hidden=plan;
    for(const b of [$('#seeFlat'),$('#see3d')]){
      const on=plan===(b.id==='seeFlat');b.classList.toggle('a-on',on);b.setAttribute('aria-pressed',String(on))
    }
    renderLayout()
  }
  function expand(){
    const on=board.classList.toggle('wide');
    $('#aFull').title=on?'退出全屏':'全屏预览';$('#aFull').setAttribute('aria-label',$('#aFull').title);
    if(flat())renderLayout();else draw()
  }
  $('#see3d').onclick=()=>view(false);$('#seeFlat').onclick=window.atelierFlat=()=>view(true);
  $('#aFull').onclick=expand;
  $('#aFit').onclick=$('#aScale').onclick=()=>home();
  $('#aPlus').onclick=()=>changeZoom(1.25);$('#aLess').onclick=()=>changeZoom(.8);
  $('#aPan').onclick=()=>{
    dragMode=!dragMode;cv.classList.toggle('pan',dragMode);$('#aPan').classList.toggle('a-on',dragMode);$('#aPan').setAttribute('aria-pressed',String(dragMode))
  };
  $('#aFocus').onclick=()=>focus(current());
  $('#aEdit').onclick=()=>view(true);
  $('#aRotate').onclick=()=>{const f=current();if(f&&rotateItem(f)){renderLayout();histPush('旋转'+furnName(f))}};
  $('#aDelete').onclick=()=>{if(current())deleteFurn(current())};
  $('#aClear').onclick=()=>{selId=null;renderLayout()};
  $('#aChecks').onclick=()=>panel.showModal();
  $('#aChecksClose').onclick=()=>panel.close();
  panel.addEventListener('click',e=>{if(e.target===panel||e.target.closest('[data-loc]'))panel.close()});
  const menu=$('#aMoreMenu');
  function hideMenu(){menu.hidden=true;$('#aMore').setAttribute('aria-expanded','false')}
  $('#aMore').onclick=()=>{menu.hidden=!menu.hidden;$('#aMore').setAttribute('aria-expanded',String(!menu.hidden))};
  document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest('#aMore'))hideMenu()});
  document.addEventListener('keydown',e=>{
    if(!live()||panel.open||$('#lookWrap').classList.contains('on'))return;
    if(e.key==='Escape'){
      if(film)stopFilm();else if(!menu.hidden)hideMenu();else if(board.classList.contains('wide'))expand();else if(delMode)setDelMode(false);else{selId=null;renderLayout()}
    }
  });
  window.atelierUpdate=refresh;window.atelierLibrary=library;
  window.leaveAtelier=route=>{
    if(route==='layout')return;
    stopFilm();finishDrop();hideMenu();points.clear();board.classList.remove('wide');$('#aFull').title='全屏预览';$('#aFull').setAttribute('aria-label','全屏预览');if(panel.open)panel.close()
  };
  window.atelierThumb=()=>{
    if(flat()||!engine?.model||fallback||film)return '';
    finishDrop();engine.frame();
    const shot=document.createElement('canvas');shot.width=480;shot.height=270;
    const c=shot.getContext('2d'),scale=Math.min(480/cv.width,270/cv.height);
    c.fillStyle='#f2f0e9';c.fillRect(0,0,480,270);c.drawImage(cv,(480-cv.width*scale)/2,(270-cv.height*scale)/2,cv.width*scale,cv.height*scale);
    return shot.toDataURL('image/jpeg',.86)
  };
  new ResizeObserver(()=>{if(live()){if(flat())renderLayout();else draw()}}).observe(board);
  return function ready(ok=true){
    loaded=true;
    try{
      if(!ok)throw Error('Textures unavailable');
      makeEngine();if(live()){library();refresh()}
    }catch(e){
      console.warn('使用简化房间预览',e);fallback=window.atelierFallback=true;
      cv.hidden=true;$('#prevCanvas').hidden=false;if(live())renderLayout()
    }
    $('#aLoading').hidden=true
  }
}
