module.exports=(html,read)=>html
.replaceAll('\r\n','\n')
.replace('</head>','<style>'+read('src/studio.css')+'</style></head>')
.replace('<!-- ===== 视图：建房 ===== -->',read('src/studio.html'))
.replace('<div class="brand" data-route="build">','<div class="brand" data-route="studio">')
.replaceAll('#2F6BEA','#316455')
.replace(/<nav class="steps"[\s\S]+?<\/nav>/,`<nav class="steps" id="steps">
<a class="step" data-route="build" data-ico="plan">建房</a>
<a class="step" data-route="layout" data-ico="grid">布局</a>
<a class="step" data-route="studio" data-ico="cube">三维空间</a>
<a class="step" data-route="plan" data-ico="book">方案书</a></nav>`)
.replace('<button class="btn btn-ghost" data-route="projects">我的方案</button>',`<button class="btn btn-ghost" data-route="projects" data-ico="folder" aria-label="我的方案"><span>我的方案</span></button>
<button class="btn only3" id="sSave" data-ico="save" aria-label="保存方案"><span>保存</span></button>
<button class="btn btn-primary only3" data-ico="export" id="sExport">导出</button>`)
.replace('currentRoute = route;','currentRoute = route; window.studioRoute?.(route);')
.replace("if(route==='plan') renderPlanPage();","if(route==='plan') renderPlanPage(); if(route==='studio') window.studioOpen?.();")
.replace('function repaintAfterHist(){',"function repaintAfterHist(){ if(currentRoute==='studio')window.studioOpen?.();")
.replace('<button class="btn btn-primary" id="toPlan">生成方案 →</button>',`<button class="btn" id="toPlan">方案书</button><button class="btn btn-primary" data-route="studio">进入三维空间 →</button>`)
.replace('    it.w = w;\n    it.x = r2(nx);',`    const candidate={x:r2(nx),y:r2(ny),w:nd.w,d:nd.d};
    if(next.some(j=>j!==it&&j.key!=='rug'&&intersects(candidate,rectOf(j),.003)))return;
    if(S.openings.some(o=>o.type==='door'&&intersects(candidate,doorSwingRect(o),0)))return;
    if(FURN[it.key].h>1.3&&blocksWindow(it.key,nx,ny,nd))return;
    it.w = w;
    it.x = r2(nx);`)
.replace('w = r2(clamp(w, 0.40, Math.min(3.20, Math.max(0.40, room.w - 0.08))));','w=mods?r2(clamp(w,.30,3.2)):baseW;')
.replace('if(intersects(cand, rectOf(it), 0.02))','if(intersects(cand, rectOf(it), .001))')
.replace("out.push({id:nid(), key:'rug', x:r2((R.w - rf.w)/2), y:r2((R.d - rf.d)/2), rot:0});","pushRugAt(out,(R.w-rf.w)/2,(R.d-rf.d)/2,0);")
.replace("out.push({id:nid(), key:'rug', x:r2(px), y:r2(py), rot:rot||0});",`const blocks=S.openings.filter(o=>o.type==='door').map(doorSwingRect);
  const xs=[px,...blocks.flatMap(b=>[b.x-rf.w-.02,b.x+b.w+.02])];
  const ys=[py,...blocks.flatMap(b=>[b.y-rf.d-.02,b.y+b.d+.02])];
  let best=null,dist=Infinity;
  for(const xx of xs)for(const yy of ys){
    const candidate={x:r2(xx),y:r2(yy),...rf};
    if(!insideRoom(candidate)||blocks.some(b=>intersects(b,candidate,0)))continue;
    const dd=(xx-px)**2+(yy-py)**2;
    if(dd<dist){best=candidate;dist=dd}
  }
  if(best)out.push({id:nid(), key:'rug', x:best.x, y:best.y, rot:rot||0});`)
.replace('id="inH" type="number" step="0.1"','id="inH" type="number" step="0.05"')
.replaceAll('fmt(S.room.h,1)','Number(S.room.h.toFixed(2))')
.replaceAll('fmt(R.h,1)','Number(R.h.toFixed(2))')
.replace('<span class="lbl">视图</span>', '<button class="btn btn-primary" data-route="studio">三维漫游与导出</button>')
.replace('>实景图</button>','>风格参考</button>').replace('>360° 模型图</button>','>旋转示意图</button>')
.replace('return `assets/photo-${rt}-${k}-flat.jpg`;','return document.getElementById("ph-"+rt+"-"+k+"-flat")?.getAttribute("src")||"";')
.replace("function thumbDataUrl(){","function thumbDataUrl(){ if(currentRoute==='studio' && window.studioThumb){const t=window.studioThumb();if(t)return t;}")
.replace('function saveCurrentProject(){\n  paintBig();',"function saveCurrentProject(){\n  if(currentRoute==='plan')paintBig();")
.replace('先把房间画出来','房间与门窗')
.replace('填尺寸、拖门窗。所有布局都基于这组确定的数字，不靠照片猜。','输入尺寸，拖动平面图上的门窗，再选择家具布局。')
.replace('拖动调整位置，实时校验：放不放得下、通道通不通。','拖动家具调整位置，双击旋转。右侧同步检查间距与通行。')
.replace("const styleOk = STYLES[raw.style];","const styleOk = STYLE_KEYS.includes(raw.style);")
.replace('if(!f || !FURN[f.key])','if(!f || !Object.hasOwn(FURN,f.key))')
.replace('MAT[raw.floorMat] ?','Object.hasOwn(MAT,raw.floorMat) ?')
.replace('MAT[raw.wallMat] ?','Object.hasOwn(MAT,raw.wallMat) ?')
.replace('<button data-mode="block" class="on">体块图</button>','<button data-mode="live" class="on">效果图</button><button data-mode="block">体块图</button>')
.replace('<canvas id="bigCanvas"></canvas>','<canvas id="bigCanvas"></canvas><button id="planLive" data-route="studio" hidden title="进入三维空间"><img alt="本方案的三维效果图"></button>')
.replace("function renderPlanPage(){","function renderPlanPage(){ S.mode='live';")
.replace("  if(S.mode === 'photo'){ renderPhoto(); return; }",()=>`  const live=S.mode==='live'?window.roomVisual?.():'';
  if(S.mode==='live'&&!live)S.mode='block';
  $$('#modeSeg button').forEach(x=>x.classList.toggle('on',x.dataset.mode===S.mode));
  $('#planLive').hidden=!live;
  cv.hidden=!!live;
  if(live){ $('#planLive img').src=live; return; }
  if(S.mode === 'photo'){ renderPhoto(); return; }`)
.replace("if(currentRoute==='studio' && window.studioThumb)","if((currentRoute==='studio'||S.mode==='live') && window.studioThumb)")
.replace('const iso = printShot(\'iso\', 1600, 980);',`const iso = printShot('iso',1600,980),live=window.roomVisual?.();`)
.replace('<img src="${iso}" alt="" style="width:168mm;margin:5mm auto 0">',()=>`\${live?'<img data-live src="'+live+'" alt="方案视图" style="width:166mm;margin:4mm auto 0;border-radius:2mm">':''}
    <img src="\${iso}" alt="" style="width:158mm;height:94mm;object-fit:contain;margin:4mm auto 0">`)
.replaceAll('等轴测平行投影　·　家具为真实尺寸的体块模型，不是渲染效果图','家具位置、朝向及占地尺寸与平面方案一致')
.replaceAll('尺寸与家具体量均由几何规则计算生成，非效果图','尺寸以平面标注为准，材质与光照仅供参考')
.replace("const im = box.querySelectorAll('img');","const im = box.querySelectorAll('img:not([data-live])');")
.replace('const f = fit(isoImg, mm(176), px(1180));\n    const iy = y + mm(8);',`const live=document.querySelector('#printDoc img[data-live]');
    if(live&&live.naturalWidth)c.drawImage(live,MX,mm(35),CW,CW*9/16);
    const f = fit(isoImg, mm(168), live?mm(102):px(1180));
    const iy = live?mm(145):y + mm(8);`)

const classic=module.exports;
module.exports=(html,read)=>{
  html=require('./child-patch.cjs')(classic(html,read),read);
  html=require('./kid-views.cjs')(html);
  html=require('./kid-checks.cjs')(html);
  return html
   .replace("pdfText(c, '空 间 布 局 方 案 书', MX, mm(84)",`const detail=window.roomStorageShot?.();
    const coverShot=detail||document.querySelector('#printDoc img[data-live]');
    const hasView=coverShot?.naturalWidth>0;
    if(hasView){c.save();c.translate(0,-mm(30))}
    pdfText(c, '空 间 布 局 方 案 书', MX, mm(84)`)
   .replace("    pdfText(c, '家具按真实尺寸落位，",`    if(hasView){
      c.restore();
      c.drawImage(coverShot,MX,mm(128),CW,CW*9/16);
      pdfText(c,detail?'床下收纳　/　90 × 190 cm 小床  ·  三只抽屉各拉出 40 cm':'方案视图　/　材质与光照仅供参考',MX,mm(237),{s:px(10),c:'#41604E',w:600});
    }
    pdfText(c, '家具按真实尺寸落位，`)
   .replaceAll('三维体块示意','空间效果与结构')
   .replace('    // 预算压在页底',`    if(R.type==='kids'&&y<mm(196)){
      const checks=runChecks(false),summary=checks.filter(o=>/抽屉|座椅|门扇|活动范围|动线/.test(o.t)).slice(0,6);
      y=Math.max(y+mm(9),mm(165));
      if(summary.length){
        pdfText(c, '06 / 空间使用检查',MX,y,{s:px(9),c:'#8E98A6'});y+=mm(5);
        for(const o of summary){
          hr(c,y);
          const ok=o.lv==='ok';
          pdfText(c,ok?'通过':'复核',MX,y+mm(8),{s:px(10),c:ok?'#426453':'#AD543D',w:600});
          pdfText(c,o.t,MX+mm(18),y+mm(8),{s:px(10.5),c:'#313B36',w:600});
          const short=Array.from(o.d||'');
          pdfText(c,short.length>27?short.slice(0,26).join('')+'…':o.d,MX+mm(75),y+mm(8),{s:px(9.5),c:'#5B6675'});
          y+=mm(13);
          if(y>budgetMax-mm(14))break
        }
      }
    }
    // 预算压在页底`)
};

