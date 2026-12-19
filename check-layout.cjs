const fs=require('fs'),vm=require('vm');process.chdir(__dirname);
const read=x=>fs.readFileSync(x,'utf8');
const html=require('./patch.cjs')(read('original.html'),read);
const take=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
const src=[
take('const $ = s','function icBox('),
take('function openingRect(','function planCam('),
take('function modelSide(','function isoFurn('),
take('function tryPlace(','function buildNarrative('),
take('function relayout(','function renderLib('),
read('src/start.js').split('function studioDoc(')[0],
`let selOp,delUndo;
let bad=[],total=0;
for(const [w,d] of [[4.8,4],[4.2,3.6],[3.2,2.8],[3.6,3],[5.4,4.2],[1.8,1.8],[9,9]]){
for(const {k} of ROOM_TYPES)for(let i=0;i<(['kids','living'].includes(k)?3:2);i++){
  showSuite();S.room.type=k;S.room.w=w;S.room.d=d;
  if(w<4||d<3.6)S.openings=[{type:'door',wall:'s',pos:.68,width:.8},{type:'window',wall:'w',pos:d*.5,width:1.2}];
  S.variant=i;relayout(false);
  const issues=runChecks(false).slice(0,3).filter(o=>o.lv!=='ok');
  if(issues.length)bad.push([w,d,k,i,issues.map(o=>o.d)]);
  total++;
}}
console.log(JSON.stringify({total,bad}));if(bad.length)throw Error("Layout checks failed");`].join('\n');
try {vm.runInNewContext(src,{console},{timeout:12000})}catch(e){console.log(e.stack.slice(0,700));process.exitCode=1}
