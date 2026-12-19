// Metres, X east and Y south in the plan. bedKids has a reversible three-drawer base.
function kidsOpenings(w,d){
  const width=w>=2.3?.8:.7,win=w>=2.35?1.2:.9;
  return [{id:'o1',type:'door',wall:w<2.16?'e':'s',pos:r2((w<2.16?d:w)-.12-width/2),width},
    {id:'o2',type:'window',wall:'n',pos:r2(w-.1-win/2),width:win}];
}
function defaultKidsOpenings(){
  const ops=kidsOpenings(S.room.w,S.room.d);
  return S.openings.length===2&&ops.every(a=>S.openings.some(b=>a.wall===b.wall&&a.type===b.type&&Math.abs(a.width-b.width)<.001&&Math.abs(a.pos-b.pos)<.001))
}
function kidsSign(it){
  const r=rectOf(it),a=modelSide(it);
  const v=({n:S.room.w/2-r.x-r.w/2,s:r.x+r.w/2-S.room.w/2,e:S.room.d/2-r.y-r.d/2,w:r.y+r.d/2-S.room.d/2})[a];
  return v>=0?1:-1
}
function kidsSpaces(it,list=S.furniture){
  const a=modelSide(it),r=rectOf(it),bed=it.key==='bedKids',step=.40;
  if(!bed&&it.key!=='childSeat')return [];
  const [vx,vy]=({n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]})[a];
  const sign=bed?kidsSign(it):0;
  const dx=bed?vy*sign:-vx,dy=bed?-vx*sign:-vy;
  const run=bed?(FURN.bedKids.d-.12)/3:itemW(it);
  const cx=r.x+r.w/2+dx*((bed?itemW(it):FURN.childSeat.d)+step)/2;
  const cy=r.y+r.d/2+dy*((bed?itemW(it):FURN.childSeat.d)+step)/2;
  const w=dx?step:run,d=dx?run:step;
  return Array.from({length:bed?3:1},(_,index)=>{
    const t=bed?(index-1)*run:0;
    const box={x:cx+vx*t-w/2,y:cy+vy*t-d/2,w,d};
    let reason='',blocker=null;
    if(!insideRoom(box))reason='墙面';
    else if(S.openings.some(o=>o.type==='door'&&intersects(box,doorSwingRect(o),.0001)))reason='开门区';
    else{
      blocker=list.find(f=>f!==it&&f.id!==it.id&&f.key!=='rug'&&intersects(box,rectOf(f),.0001));
      if(blocker)reason=FURN[blocker.key].name;
    }
    return {...box,dx,dy,reason,blocked:!!reason,other:blocker?.id}
  })
}
function kidsChecks(list){
  const checks=[];
  for(const i of list.filter(i=>['bedKids','childSeat'].includes(i.key))){
    const zones=kidsSpaces(i,list),hits=zones.filter(z=>z.blocked),bed=i.key==='bedKids';
    const msg=hits.length?[...new Set(hits.map(z=>z.reason))].join('、'):'';
    checks.push({lv:hits.length?'warn':'ok',t:bed?(hits.length?hits.length+' 个床下抽屉受阻':'床下三抽屉可拉开'):(hits.length?'座椅后退受阻':'座椅可后退'),
      d:hits.length?'40 cm 活动范围内有'+msg:bed?'抽屉向过道拉出 40 cm':'椅后预留 40 cm，避开门扇',
      items:[i.id,...hits.map(h=>h.other).filter(Boolean)],fix:hits.length?{moves:[],text:'调整'+(bed?'床侧家具或床的位置':'座椅位置')+'，让出活动区'}:null})
  }
  return checks
}
function kidsRun(list){
  const drawers=list.filter(i=>i.key==='bedKids').length;
  const cabinets=list.filter(i=>['wardrobe','wardrobeS','childTower','bookshelf','tvcab','sideboard','dresser'].includes(i.key)).reduce((a,i)=>a+itemW(i),0);
  return {drawers,cabinets}
}
// Enumerate actual clearances after rotating the whole arrangement to each wall.
// Drawers and the chair must be usable together, with the door sweep reserved.
function compactKids(variant=0){
  const {w,d}=S.room;
  const options=[],doors=S.openings.filter(o=>o.type==='door').map(doorSwingRect);
  const windows=S.openings.filter(o=>o.type==='window');
  let serial=0;
  for(const [q,side] of ['n','e','s','w'].entries()){
    const W=q%2?d:w,D=q%2?w:d;
    if(D<1.98||W<.98)continue;
    const item=(key,x,y,local,ow)=>{
      const k=(q+local+4)%4,a=['n','e','s','w'][k];
      const f=fp(key,local*90,ow);
      const [px,py]=[[x,y],[w-y-f.d,x],[w-x-f.w,d-y-f.d],[y,d-x-f.w]][q];
      return {id:'trial'+(++serial),key,x:r2(px),y:r2(py),rot:k*90,wall:a,faceLock:true,...(ow?{w:ow}:{})}
    };
    const ok=(i,list)=>{
      const a=rectOf(i);return insideRoom(a)&&!doors.some(b=>intersects(a,b,.0001))&&!list.some(o=>intersects(a,rectOf(o),.0001))&&
        !(FURN[i.key].h>=1.3&&blocksWindow(i.key,i.x,i.y,a))
    };
    const good=list=>{
      const zones=list.flatMap(i=>kidsSpaces(i,list));
      return zones.every((z,j)=>!z.blocked&&zones.slice(j+1).every(v=>!intersects(z,v,.0001)))
    };
    for(const flip of [false,true]){
      const left=(x,dim)=>flip?W-dim-x:x;
      const sideWall=flip?1:3;
      const poses=[.04,...(D>2.1?[D-1.94]:[])];
      for(const by of poses){
        const bed=item('bedKids',left(W<2.16?.02:.04,.9),by,0,.9);
        if(!ok(bed,[])||!good([bed]))continue;
        const choices=[{part:[],rank:-10}];
        for(const [num,wall] of [0,flip?3:1,2].entries()){
          const near=wall===0,back=wall===2;
          let desk,seat;
          if(near||back){
            const dw=Math.min(1,Math.max(.7,Math.floor((W-1.389)*10)/10));
            const x=W-dw-Math.max(.04,Math.min(.14,W-dw-1.35));
            desk=item('childDesk',left(x,dw),near?.08:D-.58,wall,dw);
            seat=item('childSeat',left(x+(dw-.4)/2,.4),near?.65:D-1.05,near?2:0);
          }else{
            desk=item('childDesk',left(W-.54,.5),.08,wall);
            seat=item('childSeat',left(W-1.0,.4),.38,(wall+2)%4);
          }
          const parts=[bed,desk,seat];
          if(!ok(desk,[bed])||!ok(seat,[bed,desk])||!good(parts))continue;
          const r=rectOf(desk),v='ns'.includes(desk.wall)?r.x+r.w/2:r.y+r.d/2;
          const aligned=windows.some(o=>o.wall===desk.wall&&Math.abs(o.pos-v)<o.width/2);
          choices.push({part:[desk,seat],rank:80+(aligned?34:0)-num*4})
        }
        for(const {part,rank} of choices){
          const pieces=[bed,...part],cabCandidates=[
            item('childTower',left(.04,.44),D-.46,sideWall),
            item('childTower',left(.04,.44),.04,sideWall),
            item('childTower',left(W-.48,.44),D-.46,flip?3:1),
            item('childTower',left(W-.48,.44),1.14,flip?3:1),
            item('childTower',left(.52,.44),D-.46,sideWall)
          ];
          let withShelf=false;
          for(const [idx,cab] of cabCandidates.entries()){
            if(!ok(cab,pieces)||!good([...pieces,cab]))continue;
            const r=rectOf(cab),access={...r,...({w:{x:r.x+r.w,w:.42},e:{x:r.x-.42,w:.42},n:{y:r.y+r.d,d:.42},s:{y:r.y-.42,d:.42}})[cab.wall]};
            if(!insideRoom(access)||pieces.some(i=>intersects(access,rectOf(i),.002))||doors.some(b=>intersects(access,b,.001)))continue;
            withShelf=true;
            options.push({list:[...pieces,cab],score:rank+20-idx*1.2-q*.5-(flip?1:0)-(by>.05?3:0)})
          }
          if(!withShelf)options.push({list:pieces,score:rank-q*.5-(flip?1:0)-(by>.05?3:0)})
        }
      }
    }
  }
  options.sort((a,b)=>b.score-a.score);
  if(!options.length)return [];
  const best=options.filter(o=>o.list.length>=options[0].list.length&&o.score>=options[0].score-28);
  const seen=new Set(),unique=best.filter(({list})=>{
    const key=list.map(i=>[i.key,i.x,i.y,i.wall].join('/')).join('|');
    if(seen.has(key))return false;seen.add(key);return true
  });
  const answer=unique[variant%unique.length].list;
  return answer.map(i=>({...i,id:nid()}))
}
function setupKids(keepName=false){
  const title=keepName?S.room.name:'儿童房';
  S.room={name:title,type:'kids',w:2.4,d:2.5,h:2.7};
  S.openings=kidsOpenings(2.4,2.5);S.variant=0;S.woodTone=1;S.fabricTone=1;
  setStyle('japan');S.furniture=compactKids(0);S.layoutSig=roomSig();
  selId=null;selOp=null;delUndo=null;
}
