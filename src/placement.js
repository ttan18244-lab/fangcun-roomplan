// All geometry uses plan coordinates in metres. No changes to the plan until
// the caller accepts the returned item.
export function findSpot(key){
  if(!Object.hasOwn(FURN,key))return {item:null,reason:'找不到这件家具'};
  const f=FURN[key], {w:W,d:D}=S.room, list=S.furniture;
  const rug=key==='rug', active=key==='childSeat'||key==='bedKids';
  const doors=S.openings.filter(o=>o.type==='door').map(doorSwingRect);
  const zones=rug?[]:list.flatMap(i=>kidsSpaces(i,list));
  const solid=list.filter(i=>i.key!=='rug');
  const boxes=(rug?list.filter(i=>i.key==='rug'):solid).map(rectOf);
  const obstacles=[...boxes,...zones];
  const overlap=(r,b)=>intersects(r,b,.00001);
  const walls=['n','e','s','w'];
  const front=(r,a,t)=>a==='n'?{...r,y:r.y+r.d,d:t}:a==='s'?{...r,y:r.y-t,d:t}:
    a==='w'?{...r,x:r.x+r.w,w:t}:{...r,x:r.x-t,w:t};
  const cabinets=['childTower','wardrobe','wardrobeS','bookshelf','sideboard','dresser'];
  const access=solid.filter(i=>cabinets.includes(i.key)).map(i=>front(rectOf(i),modelSide(i),.42));
  const pairs={childSeat:['childDesk','desk'],chair:['desk','childDesk'],dstool:['dresser'],dchair:['table4'],
    desk:['chair','childSeat'],childDesk:['childSeat','chair'],dresser:['dstool']};
  const targets=solid.filter(i=>pairs[key]?.includes(i.key));
  const free=rug||key==='coffee'||key==='table4';
  const widths=[f.w,...(widthModules(key)||[]).filter(v=>v<f.w).sort((a,b)=>b-a)];
  let best=null, cost=Infinity;

  // Anchor both ends of each footprint to real obstacle edges. This also
  // finds narrow gaps a regular grid skips. Include extended drawer/seat edges.
  function coords(axis,dim,span,size){
    const end=span-size, pts=new Set();
    const add=v=>{const p=r2(v);if(p>=0&&p<=end+.00001)pts.add(p)};
    for(const v of [0,.02,.04,.08,end/2]){add(v);add(end-v)}
    const gaps=active?[0,.04,.4,.44]:[0,.04];
    for(const b of [...doors,...obstacles,...access]){
      const a=b[axis],n=b[dim];
      for(const g of gaps){add(a-size-g);add(a+n+g)}
      add(a+(n-size)/2);
    }
    for(const b of targets.map(rectOf)){add(b[axis]-size-.07);add(b[axis]+b[dim]+.07)}
    for(const o of S.openings)if(o.type==='window'&&('ns'.includes(o.wall)===(axis==='x'))){
      add(o.pos-size/2);add(o.pos-o.width/2-size-.02);add(o.pos+o.width/2+.02);
    }
    return pts;
  }
  for(const width of widths)for(const rot of [0,90]){
    const {w,d}=fp(key,rot,width);
    if(w>W||d>D)continue;
    const xs=coords('x','w',W,w),ys=coords('y','d',D,d);
    for(const x of xs)for(const y of ys){
      const r={x,y,w,d};
      if(!insideRoom(r)||doors.some(b=>intersects(r,b,0))||obstacles.some(b=>overlap(r,b))||blocksWindow(key,x,y,r))continue;
      const side=[y,W-x-w,D-y-d,x];
      const middle=Math.abs(x+w/2-W/2)+Math.abs(y+d/2-D/2);
      let base=3*(f.w-width)+(free?middle:-.45*middle);
      if(!rug){
        // Prefer an unobstructed cabinet front, even at a slightly smaller
        // width, and leave a short approach from the door where possible.
        for(const b of access)if(overlap(r,b)){
          const span=Math.min(x+w,b.x+b.w)-Math.max(x,b.x);
          const depth=Math.min(y+d,b.y+b.d)-Math.max(y,b.y);
          base+=8+24*span*depth;
        }
        if(Math.min(...side)<.019)base+=1;
        if(doors.some(b=>intersects(r,b,-.3)))base+=.6;
      }
      for(const k of [rot/90,rot/90+2]){
        const wall=walls[k], it={key,x,y,wall,rot:k*90,faceLock:true,w:width};
        let score=base+(free?0:Math.abs(side[k]-.04)*4);
        if(!free){
          const ahead=front(r,wall,.42);
          if(!insideRoom(ahead)||boxes.some(b=>overlap(ahead,b)))score+=cabinets.includes(key)?9:1.3;
          if(key==='bedKids')score+=2*Math.min(side[(k+1)%4],side[(k+3)%4]);
          if(targets.length){
            const across=walls[(k+2)%4];
            let bonus=0;
            for(const t of targets){
              if(t.key!=='table4'&&modelSide(t)!==across)continue;
              const b=rectOf(t);
              const gap=[b.y-y-d,x-b.x-b.w,y-b.y-b.d,b.x-x-w][k];
              const off=Math.abs(rot?y+(d-b.d)/2-b.y:x+(w-b.w)/2-b.x);
              if(gap>=-.001&&gap<.35&&off<.25)bonus=Math.max(bonus,18-10*Math.abs(gap-.07)-18*off);
            }
            score-=bonus;
          }
        }
        if(score>=cost)continue;
        if(active&&kidsSpaces(it,list).some(z=>z.blocked||zones.some(b=>overlap(z,b))))continue;
        cost=score;best=it;
      }
    }
  }
  if(!best)return {item:null,reason:'没有合适的空位，请先挪动其他家具'};
  do{best.id=nid()}while(list.some(i=>i.id===best.id));
  const tight=!rug&&access.some(b=>overlap(rectOf(best),b));
  const note=(best.w<f.w?'，已改用 '+Math.round(best.w*100)+' cm 款':'')+(tight?'，请留意柜前空间':'');
  return {item:best,reason:'已添加'+f.name+note};
}
