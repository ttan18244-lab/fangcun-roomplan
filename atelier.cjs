module.exports=(html,read)=>{
  const sheet=html.slice(html.indexOf('    <div class="look-wrap"'),html.indexOf('  </div>\n  <div class="look-backdrop"'));
  if(!sheet.includes('lookClose'))throw Error('Missing style sheet');
  const layout=read('src/atelier.html').replace('<!--sheet-->',()=>sheet);
  const start=html.indexOf('<section class="view" id="view-layout">');
  const end=html.indexOf('</section>',start);
  html=html.slice(0,start)+layout+html.slice(end+10);
  const css=html.slice(html.indexOf('  body.look-open{'),html.indexOf('  .look-bar{display:flex;align-items:center;gap:11px'));
  return html.replace('</head>',()=>'<style>\n'+css+'\n'+read('src/atelier.css')+'\n</style></head>')
    .replace('方寸 RoomPlan · 空间设计工作室','方寸 RoomPlan · 家具工作室')
    .replace('画布上蓝色框即问题家具','请查看平面图中的选中框')
    .replace('function lookIsMobile(){\n  return window.matchMedia(\'(max-width:900px)\').matches;', 'function lookIsMobile(){return true;')
    .replace(/function renderLib\(\)\{[\s\S]*?(?=function styleThumbSrc\()/, 'function renderLib(){window.atelierLibrary?.()}\n')
    .replace("  crossFade($('#prevCanvas'), paintPrev);","  if(window.atelierFallback)paintPrev();")
    .replace("  updateLookBar();\n}\n\n/* ---------- 布局页", "  updateLookBar();window.atelierUpdate?.();\n}\n\n/* ---------- 布局页")
    .replace("function thumbDataUrl(){", "function thumbDataUrl(){ if(currentRoute==='layout'&&window.atelierThumb){const t=window.atelierThumb();if(t)return t;}")
    .replace("function go(route){","function go(route){window.leaveAtelier?.(route);")
    .replace(/  notice\('已删除「' \+ furnName\(it\)[\s\S]*?fn: undoDelete\}\);/,"  toast('已删除'+furnName(it)+'，可撤销');")
    .replace('从左侧家具库再加','从家具库再加')
    .replace('function locateCheck(i){',"function locateCheck(i){window.atelierFlat?.();")
}

