module.exports = function patchKidsChecks(html) {
  const edit=(before,after,count=1)=>{
    if(html.split(before).length!==count+1)throw Error('Children’s report anchor changed: '+before);
    html=html.replaceAll(before,()=>after);
  };
  function hasKidsFurniture(list){
    return list.some(i=>['bedKids','childTower','childDesk','childSeat'].includes(i.key));
  }
  // kidsRun counts storage beds. Each has three drawers, not three metres of cabinet.
  function kidStorage(list){
    const {drawers,cabinets}=kidsRun(list);
    return {count:drawers*3,width:cabinets};
  }
  // The connectivity grid rounds outwards. For floor area, subtract the union
  // of actual footprints so dragging, overlap and objects over a wall stay exact.
  function kidFloorArea(list){
    const {w,d}=S.room;
    const boxes=list.filter(i=>i.key!=='rug').map(rectOf).map(r=>({
      l:clamp(r.x,0,w), r:clamp(r.x+r.w,0,w), t:clamp(r.y,0,d), b:clamp(r.y+r.d,0,d)
    })).sort((a,b)=>a.t-b.t);
    const xs=[...new Set(boxes.flatMap(b=>[b.l,b.r]))].sort((a,b)=>a-b);
    let area=w*d;
    for(let j=1;j<xs.length;j++){
      let end=0;
      for(const b of boxes){
        if(b.l>=xs[j]||b.r<=xs[j-1])continue;
        area-=(xs[j]-xs[j-1])*Math.max(0,b.b-Math.max(end,b.t));
        end=Math.max(b.b,end);
      }
    }
    return Math.max(0,area);
  }
  function kidStudyPosition(list){
    const desks=list.filter(i=>i.key==='childDesk'||i.key==='desk');
    const seats=list.filter(i=>i.key==='childSeat'||i.key==='chair');
    const ids=[...seats,...desks].map(i=>i.id);
    if(!desks.length||!seats.length){
      const missing=desks.length?'座椅':seats.length?'书桌':'桌椅';
      return {lv:'warn',t:'未放置学习'+missing,d:'当前清单没有完整的学习区',items:ids,fix:null};
    }
    // Measure front edge to front edge. A chair pointing away cannot be counted
    // as paired even when there is enough room behind it.
    let gap=Infinity;
    for(const seat of seats){
      const a=modelSide(seat),s=rectOf(seat);
      const horizontal=a==='n'||a==='s';
      for(const desk of desks){
        if(modelSide(desk)!==({n:'s',s:'n',w:'e',e:'w'})[a])continue;
        const d=rectOf(desk);
        const x=horizontal?s.x:s.y, y=horizontal?d.x:d.y;
        const w=horizontal?s.w:s.d, W=horizontal?d.w:d.d;
        if(x<y-.001||x+w>y+W+.001)continue;
        const run={n:d.y-s.y-s.d,s:s.y-d.y-d.d,w:d.x-s.x-s.w,e:s.x-d.x-d.w}[a];
        if(run<-.001)continue;
        const path={n:{...s,y:s.y+s.d,d:run},s:{...s,y:d.y+d.d,d:run},
                    w:{...s,x:s.x+s.w,w:run},e:{...s,x:d.x+d.w,w:run}}[a];
        if(list.some(i=>i!==seat&&i!==desk&&i.key!=='rug'&&intersects(path,rectOf(i),.001)))continue;
        gap=Math.min(gap,Math.max(run,0));
      }
    }
    return Number.isFinite(gap)
      ? {lv:'ok',t:'座椅面向书桌',d:`桌椅前沿相距 ${Math.round(gap*100)} cm`,items:[],fix:null}
      : {lv:'warn',t:'桌椅未对齐或中间有遮挡',d:'检查椅子朝向与桌前空间',items:ids,fix:{moves:[],text:'让座椅正对桌面，移开中间的家具'}};
  }
  function kidLayoutChecks(list){
    const {count,width}=kidStorage(list);
    const checks=kidsChecks(list);
    if(S.room.type==='kids'||list.some(i=>i.key==='childDesk'||i.key==='childSeat')){
      checks.push(kidStudyPosition(list));
    }
    // Check simultaneous movement separately. Individually each piece may work.
    const active=list.filter(i=>i.key==='bedKids'||i.key==='childSeat');
    if(active.length>1){
      const zones=active.map(i=>kidsSpaces(i,list)), clashes=new Set();
      zones.forEach((a,i)=>{
        for(let j=i+1;j<zones.length;j++){
          if(a.some(p=>zones[j].some(q=>intersects(p,q,.0001)))){
            clashes.add(active[i].id);clashes.add(active[j].id);
          }
        }
      });
      checks.push(clashes.size?
        {lv:'warn',t:'活动范围重叠',d:'同时拉开时会互相挡住',items:[...clashes],fix:{moves:[],text:'错开抽屉或座椅的活动范围'}}:
        {lv:'ok',t:'活动范围互不重叠',d:'已比对各自的 40 cm 活动区',items:[],fix:null});
    }
    checks.push({lv:count||width?'ok':'warn',
      t:count||width?'收纳配置':'尚未布置床下抽屉或柜体',
      d:`床下 ${count} 抽 · 柜体总宽 ${fmt(width,2)} m`,
      items:[],fix:null});
    return checks;
  }
  function kidNarrative(list,checks){
    const room=S.room,style=STYLES[S.style];
    const {count,width}=kidStorage(list);
    const beds=list.filter(i=>i.key==='bedKids');
    const drawers=beds.flatMap(i=>kidsSpaces(i,list));
    const seating=list.filter(i=>i.key==='childSeat').flatMap(i=>kidsSpaces(i,list));
    const tower=list.find(i=>i.key==='childTower');
    const desk=list.find(i=>i.key==='childDesk');
    const cm=it=>`${Math.round(itemW(it)*100)} × ${Math.round(FURN[it.key].d*100)} cm`;
    const intro=`${TYPE_NAME(room.type)}长宽 ${fmt(room.w,2)} × ${fmt(room.d,2)} m，面积 ${fmt(room.w*room.d,2)} ㎡。${style.name}风格，地面选用${curFloor().name}。清单共 ${list.length} 件家具。`;
    const lines=[];
    if(beds.length){
      const name=beds.length===1?`${cm(beds[0])} 的小床`:`${beds.length} 张收纳床`;
      const free=drawers.filter(z=>!z.blocked).length;
      const access=free===count?'每个抽屉都可拉出 40 cm':`有 ${count-free} 个抽屉无法拉足 40 cm`;
      lines.push(`${name}自带 ${count} 个床下抽屉，${access}。`);
    }
    if(tower)lines.push(`窄立柜占地 ${cm(tower)}，上层放书和玩具，下层收纳零散物品。`);
    if(width>0)lines.push(`柜体总宽 ${fmt(width,2)} m。`);
    if(desk)lines.push(`书桌占地 ${cm(desk)}。`);
    if(seating.length)lines.push(seating.some(q=>q.blocked)?'椅后没有留足 40 cm。':'学习椅可单独后退 40 cm。');
    const issues=[...new Set(checks.filter(c=>c.lv!=='ok').map(c=>c.t))];
    const space=`扣除家具占地，地面剩余 ${fmt(kidFloorArea(list),2)} ㎡，含开门和活动预留区。`;
    const note=space+(issues.length?'请留意'+issues.join('、')+'。':
      '当前布局通过平面检查。购买前请复测房间、门窗及家具的实际尺寸。');
    return [intro,lines.join(''),note].filter(Boolean);
  }
  const functions=[hasKidsFurniture,kidStorage,kidFloorArea,kidStudyPosition,kidLayoutChecks,kidNarrative];
  const run='function runChecks(withFix){';
  edit(run,[...functions,run].join('\n\n'));
  edit('  // 6 储物',`  if(R.type==='kids'||hasKidsFurniture(list)){
    if(!doors.length)Object.assign(res[2],{t:'未设置房门',d:'未检查开门范围',lv:'warn'});
    else if(!doorHits.length)res[2].d='开门预留区内没有家具';
    res[3].d='空地 '+fmt(kidFloorArea(list),2)+' ㎡ · 网格连通率 '+Math.round(con.ratio*100)+'%';
    if(!con.reach)res[3].fix={moves:[],text:'移开挡在门口或过道上的家具'};
    if(!S.openings.some(o=>o.type==='window'))Object.assign(res[4],{t:'未设置窗户',d:'未检查窗前遮挡',lv:'warn'});
    else if(!blk.length)res[4].t='窗前未发现高柜遮挡';
    return res.concat(kidLayoutChecks(list));
  }
  // 6 储物`);
  edit('  const checks = runChecks();\n  const con = connectivity();',`  const checks = runChecks();
  if(R.type==='kids'||hasKidsFurniture(list))return kidNarrative(list,checks);
  const con = connectivity();`);
  const old='  const storage = S.furniture.filter';
  edit(old,`  const kids=R.type==='kids'||hasKidsFurniture(S.furniture);
  const totals=kids?kidStorage(S.furniture):null;
  const storage = kids?totals.width:S.furniture.filter`);
  edit('<span>柜体 延米</span>',`<span>\${kids?'柜宽 m · 床下 '+totals.count+' 抽':'柜体 延米'}</span>`);
  edit('${fmt(con.freeArea,1)}</b><span>可通行 ㎡</span>',
       "${kids?fmt(kidFloorArea(S.furniture),2):fmt(con.freeArea,1)}</b><span>${kids?'空地':'可通行'} ㎡</span>");
  edit("    tips.push('动线比较宽裕，中部还有 '+fmt(con.freeArea,1)+' ㎡ 的活动区');",`    if(R.type==='kids'||hasKidsFurniture(S.furniture)){
      if(S.furniture.some(i=>i.key==='bedKids'||i.key==='childSeat'))tips.push('选中收纳床或学习椅，查看 40 cm 活动区。绿色表示可用，红色表示受阻。');
    }else tips.push('动线比较宽裕，中部还有 '+fmt(con.freeArea,1)+' ㎡ 的活动区');`);
  edit("'」，其余问题通常会一起消失'","'」'");
  // Preserve the existing area-based estimate. No invented per-item prices.
  edit('参考预算 · 含硬装与家具，非报价','按面积与风格粗估 · 非家具报价',3);
  edit('本方案由「填尺寸 → 拖门窗 → 自动排布」的几何规则生成，可直接作为家具选购与摆放的依据。','尺寸与位置供布置参考，购买前请复测房间、门窗和家具。',2);
  // A quarter turn in the drawing must not reverse catalogue dimensions in
  // the shopping list. The HTML, print template and PDF share the same format.
  edit('${Math.round(r.w*100)} × ${Math.round(r.d*100)} × ${Math.round(f.h*100)}',
       '${Math.round(itemW(it)*100)} × ${Math.round(f.d*100)} × ${Math.round(f.h*100)}',3);
  edit('尺寸按"沿墙长 × 进深 × 高"计；位置为家具中心点到参考墙面的距离。','尺寸为家具宽 × 深 × 高，床高指床面。位置按家具中心点到参考墙的距离标注。',2);
  return html;
};

