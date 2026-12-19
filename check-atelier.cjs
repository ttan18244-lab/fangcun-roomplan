const fs=require('node:fs'),vm=require('node:vm'); process.chdir(__dirname);
const read=file=>fs.readFileSync(file,'utf8');
const html=require('./atelier.cjs')(require('./patch.cjs')(read('original.html'),read),read);
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const src=[take('const $ = s','function icBox('),take('function openingRect(','function planCam('),
  take('function modelSide(','function isoFurn('),take('function tryPlace(','function buildNarrative('),
  take('function relayout(','function renderLib('),read('src/start.js').split('function studioDoc(')[0],
  'let selOp,delUndo;',read('src/placement.js').replace('export function','function'),
  `for(const setup of [setupKids,showSuite]){
    setup();const original=JSON.stringify(S.furniture);
    let ok=0,full=0;
    const keys=LIB.flatMap(g=>g.items);
    if(new Set(keys).size!==24)throw Error('Furniture count');
    for(const key of keys){
      const result=findSpot(key);
      if(JSON.stringify(S.furniture)!==original)throw Error('Unexpected mutation');
      if(!result.item){full++;continue}
      S.furniture.push(result.item);
      const r=rectOf(result.item);
      if(!insideRoom(r)||S.openings.filter(o=>o.type==='door').some(o=>intersects(doorSwingRect(o),r,.001))||
          S.furniture.some(it=>it!==result.item&&it.key!=='rug'&&key!=='rug'&&intersects(rectOf(it),r,.001))||
          kidsChecks(S.furniture).some(o=>o.lv!=='ok'))throw Error(key);
      S.furniture.pop();ok++;
    }
    console.log(S.room.type,ok,'placed,',full,'declined');
  }`].join('\n');
vm.runInNewContext(src,{console},{timeout:20000});

