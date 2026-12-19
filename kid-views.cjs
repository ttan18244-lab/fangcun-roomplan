module.exports = function patchKidsViews(html) {
  const replace = (anchor, content) => {
    if(!html.includes(anchor))throw Error('Missing children’s drawing anchor: '+anchor);
    html = html.replace(anchor,()=>content);
  };
  const body = fn => fn.toString().slice(fn.toString().indexOf('{')+1,-1);

  // Both the PDF and the on-screen plan share these canvas symbols.
  function drawKidsSymbol(ctx,key,w,h,c){
    const wood='#d6b994', pine='#446656', herb='#91ab94', paper='#fff8e9';
    const tile=(x,y,a,b,color,stroke=IC_INK,r=1.5)=>{
      icBox(ctx,w*x,h*y,w*a,h*b,r,color,stroke);
    };
    const dot=(x,y,r,color)=>{
      ctx.beginPath();ctx.arc(x*w,y*h,r*h,0,Math.PI*2);
      ctx.fillStyle=color;ctx.fill();
    };
    if(key==='bedKids'){
      icBed(ctx,w,h,herb,1);
      tile(.055,.77,.89,.124,herb,null,2);
      tile(.055,.80,.89,.012,paper,null);
      tile(.055,.85,.89,.012,paper,null);
    }else if(key==='childDesk'){
      tile(0,0,1,1,c,IC_INK2,4);
      tile(.56,.09,.21,.28,'#edb14f');
      tile(.30,.46,.40,.46,pine);
      tile(.31,.45,.185,.43,paper,null);
      tile(.505,.45,.185,.43,paper,null);
      dot(.432,.58,.055,'#edb14f');
      tile(.534,.56,.13,.044,herb,null);
      tile(.534,.67,.094,.044,herb,null);
      dot(.113,.225,.139,pine);dot(.17,.263,.144,herb);dot(.17,.263,.042,wood);
      dot(.875,.225,.088,'#c66d49');dot(.875,.225,.05,paper);
    }else if(key==='childSeat'){
      tile(0,.15,1,.85,wood,IC_INK2,w*.14);
      tile(.048,.19,.904,.76,herb,IC_INK,w*.13);
      tile(.10,.075,.085,.25,pine,null);
      tile(.815,.075,.085,.25,pine,null);
      tile(.016,0,.968,.175,wood,IC_INK2,h*.08);
    }else if(key==='childTower'){
      tile(0,0,1,.92,c,IC_INK2,2);
      tile(.06,.08,.88,.60,'#a38970');
      ['#8baab5',paper,'#c66d49','#edb14f',pine,paper,herb].forEach((color,i)=>{
        tile(.09+i*.119,.14+(i%3)*.035,.104,.48-(i%3)*.035,color,null,1);
      });
      tile(.047,.761,.906,.18,herb);
      dot(.82,.92,.055,'#85552f');
    }
  }

  // The local X axis follows the same rotation as the pillow in paintFurnIcon.
  function drawKidsSeams(ctx,it,w,h,s){
    const positive=kidsSign(it)>0;
    const width=Math.max(2.6,w*.07), x=positive?w-width:0;
    const pitch=(h-.12*s)/3;
    for(let i=0;i<3;i++){
      const y=.06*s+i*pitch;
      icBox(ctx,x,y+pitch*.015,width,pitch*.97,1,'#e0c6a2','rgba(83,55,38,.55)');
      icBox(ctx,x+width*.24,y+pitch*.38,width*.52,pitch*.24,1,'#785237',null);
    }
  }

  // Use the actual collision rectangles after furniture is painted, so an item
  // blocking a drawer cannot hide the warning. Clip to the floor, away from dims.
  function drawKidsTravel(ctx,it,cam){
    const spaces=kidsSpaces(it);
    if(!spaces.length)return;
    const {s,ox,oy,P}=cam, r=rectOf(it);
    ctx.save();
    ctx.beginPath();ctx.rect(ox,oy,S.room.w*s,S.room.d*s);ctx.clip();
    spaces.forEach((q,i)=>{
      const p=P(q.x,q.y), w=q.w*s, h=q.d*s;
      const dx=q.x+q.w/2-r.x-r.w/2, dy=q.y+q.d/2-r.y-r.d/2;
      const lateral=it.key==='bedKids' ? ['n','s'].includes(modelSide(it)) : ['w','e'].includes(modelSide(it));
      const a=lateral ? (dx>0?0:Math.PI) : (dy>0?Math.PI/2:-Math.PI/2);
      ctx.save();
      ctx.strokeStyle=q.blocked?'#b23b28':'#286753';
      ctx.fillStyle=q.blocked?'rgba(212,75,43,.20)':'rgba(65,150,115,.17)';
      ctx.lineWidth=1.35;
      ctx.fillRect(p.x,p.y,w,h);
      ctx.setLineDash([4,3]);ctx.strokeRect(p.x,p.y,w,h);ctx.setLineDash([]);
      const len=(lateral?w:h)*.24;
      // Keep a warning legible even if most of the required space is in a wall.
      const inset=Math.max(11,len*.5+4);
      const x=p.x+w/2,y=p.y+h/2;
      ctx.translate(q.blocked?clamp(x,ox+inset,ox+S.room.w*s-inset):x,
                    q.blocked?clamp(y,oy+inset,oy+S.room.d*s-inset):y);
      ctx.rotate(a);
      // Stay clear of the measurement through the selected object's centre.
      if(spaces.length===1||i===1)ctx.translate(0,-.26*(lateral?h:w));
      ctx.beginPath();ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';
      if(q.blocked){
        const t=len*.42;
        ctx.beginPath();ctx.arc(0,0,t*1.5+2,0,Math.PI*2);
        ctx.fillStyle='rgba(255,249,243,.91)';ctx.fill();ctx.beginPath();
        ctx.moveTo(-t,-t);ctx.lineTo(t,t);ctx.moveTo(-t,t);ctx.lineTo(t,-t);
      }else{
        ctx.moveTo(-len,0);ctx.lineTo(len,0);
        ctx.moveTo(.49*len,-.43*len);ctx.lineTo(len,0);ctx.lineTo(.49*len,.43*len);
      }
      ctx.stroke();ctx.restore();
    });
    ctx.restore();
  }
  const symbol="case 'bedKids':icBed(ctx,w,h,c,1); break;";
  replace(symbol,`case 'bedKids': case 'childDesk': case 'childSeat': case 'childTower':
      drawKidsSymbol(ctx,key,w,h,c); break;`);
  const icon='function drawFurnIcon(ctx, key, w, h, c){';
  replace(icon, [drawKidsSymbol,drawKidsSeams,drawKidsTravel,icon].join('\n\n'));
  const paint='drawFurnIcon(ctx, it.key, lw, lh, c);';
  replace(paint,paint+`\n  if(it.key==='bedKids')drawKidsSeams(ctx,it,lw,lh,s);`);
  const del='  if(opt.delMode && delRects.length){';
  replace(del,`  if(!opt.delMode && opt.selected!=null){
    const selectedKid=S.furniture.find(it=>it.id===opt.selected);
    if(selectedKid && (selectedKid.key==='bedKids'||selectedKid.key==='childSeat')){
      drawKidsTravel(ctx,selectedKid,cam);
    }
  }
${del}`);

  // Follow the children's room model's local hinge on all four walls.
  const arc='        ctx.moveTo(p1.x, p1.y);\n        ctx.arc(p1.x, p1.y, len, Math.atan2(-dy,-dx), Math.atan2(-dy,-dx)+Math.PI/2, false);';
  replace(arc,`        if(R.type==='kids'){
          const hinge=(wl.id==='s'||wl.id==='w')?p1:p0;
          const a0={n:0,e:Math.PI/2,s:Math.PI,w:-Math.PI/2}[wl.id], a1=a0+Math.PI/2;
          ctx.moveTo(hinge.x,hinge.y);
          ctx.lineTo(hinge.x+Math.cos(a1)*len,hinge.y+Math.sin(a1)*len);
          ctx.arc(hinge.x,hinge.y,len,a1,a0,true);
        }else{
${arc}
        }`);

  // mkUV's v-axis is reversed from the local X axis on south/west walls.
  // All boxes are in metres and share the existing painter's depth sorting.
  function drawKidsVolume(){
    const flip=side==='s'||side==='w', wood=st.wood;
    const herb='#91ab94', pine='#446656', paper='#fff8e9', clay='#c66d49', sun='#edb14f';
    const part=(u0,u1,x0,x1,z0,z1,c,bevel)=>{
      const v0=flip?W-x1:x0, v1=flip?W-x0:x1;
      if(bevel)cham(u0,u1,v0,v1,z0,z1,c,bevel);
      else bUV(u0,u1,v0,v1,z0,z1,c,{nos:true});
    };
    if(it.key==='bedKids'){
      const deck=.318, top=Math.max(m.h,.574), mattress=top-.084;
      part(.038,L-.038,.037,W-.037,0,.04,shade(wood,-.35));
      part(0,L,0,W,.04,.288,shade(wood,-.08));
      part(0,L,0,W,.288,deck,wood,.01);
      part(0,.06,0,W,deck,top+.33,wood,.018);
      part(.06,L-.014,.02,W-.02,deck,mattress,paper,.027);
      part(.1,.4,W*.17,W*.83,mattress,mattress+.09,'#fffdf7',.044);
      part(.51,L-.016,.01,W-.01,mattress,top,'#d6dfcb',.037);
      part(.516,.646,.025,W-.025,top,top+.04,paper,.014);
      part(L-.43,L-.2,.014,W-.014,top,top+.025,herb,.01);
      // Only apply the three flush faces when the drawer side is visible.
      const out=kidsSign(it)*(flip?-1:1);
      if(out*(horizontal?VW.vx:VW.vy)>.055){
        const pt=(u,z)=>backPt(out>0?W:0,z,u), pitch=(L-.12)/3;
        const panel=(u,v,b,t,color)=>postPanel([pt(u,b),pt(v,b),pt(v,t),pt(u,t)],color);
        panel(.06,L-.06,.04,.288,shade(wood,-.53));
        for(let i=0;i<3;i++){
          const mid=.06+(i+.5)*pitch;
          panel(mid-pitch*.5+.006,mid+pitch*.5-.006,.045,.282,shade(wood,.05));
          postPanel([pt(mid-.085,.283),pt(mid+.085,.283),pt(mid+.052,.251),pt(mid-.052,.251)],'#5c4132');
        }
      }
    }else if(it.key==='childDesk'){
      const h=m.h;
      for(const u of [.025,L-.07])for(const v of [.04,W-.085])lg(u,v,.045,h-.036,shade(wood,-.09));
      part(.03,.066,.085,W-.085,h-.116,h-.036,wood);
      part(L-.352,L-.046,W*.5,W*.91,h-.095,h-.036,herb);
      part(L-.046,L-.031,W*.65,W*.75,h-.076,h-.061,wood);
      part(0,L,0,W,h-.036,h,wood,.013);
      part(.05,.18,W*.05,W*.18,h,h+.022,pine);
      part(.105,.127,W*.105,W*.127,h+.022,h+.331,pine);
      part(.055,.20,W*.127,W*.255,h+.29,h+.36,herb,.031);
      part(.05,.19,W*.56,W*.77,h,h+.022,'#8baab5');
      part(.05,.19,W*.56,W*.77,h+.022,h+.044,sun);
      part(.074,.161,W*.83,W*.92,h,h+.10,clay);
      [pine,sun,'#8baab5'].forEach((color,i)=>{
        const v=W*(.845+i*.022);
        part(.11,.126,v,v+.012,h+.10,h+.15+i*.015,color);
      });
      part(.22,L-.036,W*.3,W*.7,h,h+.014,pine);
      for(const x of [.31,.505])part(.223,L-.04,W*x,W*(x+.186),h+.014,h+.023,paper);
    }else if(it.key==='childSeat'){
      for(const v of [.032,W-.066]){
        for(const u of [.055,L-.063])lg(u,v,.034,.382,shade(wood,-.1));
        part(.02,.05,v,v+.034,.382,m.h-.095,wood);
      }
      part(.058,L,0,W,.382,.406,wood,.01);
      part(.065,L-.009,.01,W-.01,.406,.437,herb,.014);
      part(0,.05,.005,W-.005,m.h-.148,m.h,wood,.018);
    }else if(it.key==='childTower'){
      part(.04,L-.04,.025,W-.025,0,.061,shade(wood,-.18));
      part(0,.017,.02,W-.02,.061,m.h-.02,'#eae2d2');
      for(const v of [0,W-.02])part(0,L-.04,v,v+.02,.061,m.h-.02,wood);
      for(const z of [.061,.732,1.075,1.419])part(.017,L-.04,.02,W-.02,z,z+.02,wood);
      part(0,L-.04,0,W,m.h-.02,m.h,wood);
      part(L-.048,L-.025,.023,W-.023,.086,.726,herb);
      part(L-.025,L,W*.78,W*.87,.644,.68,wood);
      part(.04,L-.056,.04,W-.04,.752,.968,herb);
      part(.033,L-.05,.035,W-.035,.968,.987,pine);
      part(L-.056,L-.045,W*.445,W*.555,.89,.964,clay);
      ['#8baab5',paper,clay,sun,pine,paper,herb].forEach((color,i)=>{
        const x=.044+i*(W-.088)/7;
        part(.14,.345,x,x+(W-.088)/7-.003,1.095,1.31+(i%3)*.03,color);
      });
      [pine,sun,clay].forEach((color,i)=>{
        const inset=.017*i;
        part(.14+inset,.294-inset,W*.12+inset,W*.5-inset,1.439+i*.05,1.489+i*.05,color,.013);
      });
      part(.15,.26,W*.58,W*.85,1.439,1.55,'#8baab5',.009);
    }
  }
  const beds="case 'bed15': case 'bed12': case 'bedKids': {";
  replace(beds,`case 'bedKids': case 'childDesk': case 'childSeat': case 'childTower': {
${body(drawKidsVolume)}
      break;
    }
    case 'bed15': case 'bed12': {`);
  return html;
};

