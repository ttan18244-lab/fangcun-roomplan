module.exports=(html,read)=>html
.replace('const FURN_WIDTH_MODULES = {','const FURN_WIDTH_MODULES = {\n  childDesk: [.7,.8,.9,1],')
.replace("solid(a1-0.16, a1-0.115,", "const reverseGrip=S.room.type==='kids'&&'sw'.includes(o.wall);\n      solid(reverseGrip?a0+.115:a1-.16, reverseGrip?a0+.16:a1-.115,")
.replace("solid(a1-0.115, a1-0.065,", "solid(reverseGrip?a0+.065:a1-.115, reverseGrip?a0+.115:a1-.065,")
.replace(/  bedKids: +\{name:'儿童床'.*/, `  bedKids:    {name:'三抽收纳床',w:.9,d:1.9,h:.55,cat:'soft'},
  childDesk:  {name:'紧凑书桌',w:1,d:.5,h:.72,cat:'wood'},
  childSeat:  {name:'学习椅',w:.4,d:.4,h:.76,cat:'soft'},
  childTower: {name:'窄立柜',w:.42,d:.44,h:1.8,cat:'wood'},`)
.replace("{g:'床具', items:['bed15','bed12','bedKids']}", `{g:'儿童房',items:['bedKids','childDesk','childSeat','childTower']},
  {g:'床具',items:['bed15','bed12']}`)
.replace('function buildLayout(type, variant){',()=>read('src/kids-layout.js')+'\nfunction buildLayout(type, variant){')
.replace(/  if\(type === 'kids'\)\{[\s\S]*?(?=  if\(type === 'dining'\))/, "  if(type==='kids')return compactKids(v);\n\n")
.replace('const prev = S.furniture.slice();',"const prev = S.room.type==='kids'?[]:S.furniture.slice();")
.replace('      S.room.type = t.k;',()=>`      if(t.k==='kids' && S.room.type!=='kids'){
        setupKids(!!$('#inName').dataset.touched);renderBuild();histPush('小户型儿童房');return;
      }
      if(t.k!=='kids' && S.room.type==='kids' && S.room.w===2.4 && S.room.d===2.5 && defaultKidsOpenings()){
        const name=S.room.name;showSuite();S.room.name=name;
        if(t.k==='bedroom'){
          if(!$('#inName').dataset.touched)S.room.name='原木主卧';
          renderBuild();histPush('原木主卧');return;
        }
      }
      S.room.type = t.k;`)
.replace('const ps = [[3.2,2.8]',"const ps = S.room.type==='kids'?[[2.1,2.4],[2.2,2.4],[2.4,2.5],[2.5,2.7],[2.6,2.8]]:[[3.2,2.8]")
.replace('      S.room.w = w; S.room.d = d;', `      if(S.room.type==='kids'){
        if(defaultKidsOpenings()) S.openings=kidsOpenings(w,d);
        S.variant=0;
      }
      S.room.w = w; S.room.d = d;`)
.replace(/study: +\{k:'kids', +w:3.6, d:3.2\}/,"study: {k:'kids',w:2.4,d:2.5}")
.replace("  S.photoView = 'flat';\n  selId = null; selOp = null; delUndo = null;\n  normalizeOpenings();\n  relayout(false);",`  S.photoView = 'flat';
  selId = null; selOp = null; delUndo = null;
  if(nk.k==='kids')setupKids();
  normalizeOpenings();
  relayout(false);`)
.replace("function styleThumbSrc(k){", "function styleThumbSrc(k){ if(S.room.type==='kids'&&k==='japan'&&window.MAPS?.childHero)return window.MAPS.childHero;")
.replace("function renderPlanPage(){ S.mode='live';",()=>`function renderPlanPage(){ S.mode='live';const ref=$('#modeSeg [data-mode="photo"]');if(ref)ref.hidden=S.room.type==='kids';`)
.replace("    let w = mods ? n(f.w, baseW) : baseW;", "    let w = mods ? n(f.w,f.key==='bedKids'?1:baseW) : baseW;")
.replace("    room: clone(S.room), openings: clone(S.openings), furniture: clone(S.furniture),\n    style: S.style, floorMat: S.floorMat, wallMat: S.wallMat,\n    woodTone: S.woodTone, fabricTone: S.fabricTone, variant: S.variant","    room: clone(S.room), openings: clone(S.openings), furniture: clone(S.furniture).map(i=>i.key==='bedKids'?{...i,w:itemW(i)}:i),\n    style: S.style, floorMat: S.floorMat, wallMat: S.wallMat,\n    woodTone: S.woodTone, fabricTone: S.fabricTone, variant: S.variant");

