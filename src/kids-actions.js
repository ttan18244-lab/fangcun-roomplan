// Test operating clearance in plan coordinates, with the same limits as the editor.
const kinds=['drawers','chairs','doors'];
const labels={drawers:['拉开抽屉','收起抽屉'],chairs:['拉出椅子','推回椅子'],doors:['试开房门','关上房门']};
const overlap=(a,b)=>a.x<b.x+b.w-.001&&b.x<a.x+a.w-.001&&a.y<b.y+b.d-.001&&b.y<a.y+a.d-.001;
const touches=(z,x,y)=>Math.hypot(Math.max(z.x-x,0,x-z.x-z.w),Math.max(z.y-y,0,y-z.y-z.d))<.18;
const union=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.max(a.x+a.w,b.x+b.w)-Math.min(a.x,b.x),d:Math.max(a.y+a.d,b.y+b.d)-Math.min(a.y,b.y)});
const chairBase=o=>({x:o.x-.2,y:o.z-.2,w:.4,d:.4});
const sweep=(o,k)=>k==='chairs'?union(chairBase(o),o.zone):o.zone;
const convert=z=>({x:z.x+z.w/2,z:z.y+z.d/2,rw:z.w,rd:z.d});
export function obstacles(e){
  const {chairs,doors,drawers}=e.model.motion;
  const boxes=e.doc.items.filter(o=>o.key!=='rug'&&o.key!=='childSeat');
  for(const a of chairs){
    const busy=(a.goal||0)!==(a.amount||0);
    boxes.push(convert(busy?sweep(a,'chairs'):a.amount?a.zone:chairBase(a)))
  }
  for(const a of drawers)if(a.goal||a.amount)boxes.push(convert(a.zone));
  for(const a of doors){
    if(!a.goal&&!a.amount)continue;
    if(a.goal!==a.amount){boxes.push(convert(a.zone));continue}
    const z=a.zone;
    const leaf={n:{w:.12},w:{y:z.y+z.d-.12,d:.12},s:{x:z.x+z.w-.12,w:.12},e:{d:.12}};
    boxes.push(convert({...z,...leaf[a.side]}))
  }
  e.boxes=boxes
}
export function motionUI(e){
  const bar=document.querySelector('#testSpace'),m=e.model.motion;
  const enabled=e.r.type==='kids'||m.drawers.length||m.chairs.length;
  bar.hidden=!enabled||!e.rd||!kinds.some(k=>m[k].length);
  for(const btn of bar.querySelectorAll('[data-motion]')){
    const k=btn.dataset.motion;
    btn.hidden=!m[k].length;
    const open=m[k].some(o=>o.goal);
    btn.querySelector('span').textContent=labels[k][Number(open)];
    btn.classList.toggle('lit',open);btn.setAttribute('aria-pressed',String(open))
  }
}
export function toggle(e,k,tell){
  const m=e.model.motion,parts=m[k],open=!parts.some(o=>o.goal);
  const other=kinds.filter(i=>i!==k).flatMap(i=>m[i].filter(o=>o.amount||o.goal).map(o=>sweep(o,i)));
  let issue='',count=0;
  for(const item of parts){
    const z=sweep(item,k);
    if(open&&item.zone.blocked){issue=item.zone.reason+'挡住了活动区';continue}
    if(open&&other.some(b=>overlap(z,b))){issue='活动区重叠，请先收起其他部件';continue}
    if(e.mode==='walk'&&touches(z,e.x,e.z)){issue='请先走出活动区，再试一次';continue}
    item.goal=Number(open);count++;
  }
  if(issue)tell((count?'部分未能操作 · ':'')+issue);
  if(count){
    if(k==='doors'&&open&&e.mode==='inside'){
      e.switch('orbit');
      const side=parts.find(o=>o.goal).side;
      e.az=({s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2})[side]+.09;
      e.el=1.23;e.zoom=.91
    }
    if(e.isKids&&k==='drawers'&&e.mode==='inside'&&e.pristine&&[0,1].includes(e.idx))e.preset(open?1:0);
    obstacles(e)
  }
}
export function advance(e,dt,instant=false){
  const m=e.model.motion;
  let changed=false,doorClosed=false;
  for(const k of kinds)for(const o of m[k]){
    const goal=o.goal||0,was=o.progress||0;
    if(goal===was)continue;
    changed=true;
    const t=o.progress=instant?goal:Math.max(0,Math.min(1,was+(goal?1:-1)*dt/(k==='doors'?.68:.53)));
    const a=o.amount=t*t*(3-2*t);
    if(k==='drawers')o.node.position.x=o.sign*.4*a;
    if(k==='chairs')o.node.position.set(o.x+o.zone.dx*.4*a,0,o.z+o.zone.dy*.4*a);
    if(k==='doors'){
      o.node.rotation.y=o.angle-a*Math.PI/2;
      if(!t)doorClosed=true
    }
  }
  if(changed){
    e.model.root.updateMatrixWorld(true);obstacles(e);
    if(doorClosed&&e.isKids&&e.mode==='inside'&&e.pristine&&e.idx<2)e.preset(e.idx);
    if(e.rd)e.rd.shadowMap.needsUpdate=true
  }
  return changed
}
export function stateMotion(e){
  return kinds.map(k=>e.model.motion[k].map(o=>o.amount||0))
}
export function curatedKey(e){
  if(e.suite)return ['hero','detail'][e.idx];
  if(!e.isKids)return;
  const [drawers,chairs,doors]=stateMotion(e);
  if(chairs.some(Boolean)||doors.some(Boolean))return;
  if(e.idx===0&&drawers.every(n=>n===0))return 'childHero';
  if(e.idx===1&&drawers.every(n=>n===1))return 'childOpen';
}
