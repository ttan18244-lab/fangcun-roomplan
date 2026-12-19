// Run with node check-kids.cjs. Exercise the real plan geometry in memory.
const fs = require('node:fs'), vm = require('node:vm');
process.chdir(__dirname);
const read = path => fs.readFileSync(path, 'utf8');
const html = require('./patch.cjs')(read('original.html'), read);
function take(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a);
  if (a < 0 || b < 0) throw Error('Missing plan code: ' + start);
  return html.slice(a, b);
}
const plan = [
  take('const $ = s', 'function icBox('),
  take('function openingRect(', 'function planCam('),
  take('function modelSide(', 'function isoFurn('),
  take('function tryPlace(', 'function buildNarrative('),
  take('function relayout(', 'function renderLib('),
  html.includes('function compactKids(') ? '' : read('src/kids-layout.js'),
  'let selOp, delUndo;',
].join('\n');

function verify() {
  const problems = [], coverage = {}, sides = new Set();
  let label, tested = 0, probes = 0;
  function check(pass, msg) {
    if (!pass) problems.push(label + '  ' + msg);
  }
  const specs = {bedKids:[.9,1.9,.55], childDesk:[1,.5,.72], childSeat:[.4,.4,.76], childTower:[.42,.44,1.8]};
  const integrated = !!FURN.childDesk;
  label = 'catalog';
  for (const [key,[w,d,h]] of Object.entries(specs)) {
    if (!integrated) FURN[key] = {name:key,w,d,h};
    check(FURN[key]?.w === w && FURN[key]?.d === d && FURN[key]?.h === h, key + ' dimensions');
  }
  const forward = {n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]};
  const overlap = (a,b) => intersects(a,b,.0001);
  const opening = (wall,pos,width,window=false) => ({
    id:window?'o2':'o1',type:window?'window':'door',wall,pos,width
  });
  function validate(list) {
    const zones = [], doors = S.openings.filter(o=>o.type==='door').map(doorSwingRect);
    for (const c of runChecks(false).slice(0,5)) check(c.lv==='ok', c.t);
    for (const c of kidsChecks(list)) check(c.lv==='ok', c.t + ' ' + c.d);
    for (const [index,it] of list.entries()) {
      const r = rectOf(it), [base,d] = specs[it.key], a = modelSide(it);
      const w = it.key==='childDesk' ? itemW(it) : base;
      if (it.key==='childDesk') check([.7,.8,.9,1].includes(w),'unsupported desk width '+w);
      const [dx,dy] = forward[a];
      check(a===it.wall && 'nesw'[it.rot/90]===a, it.key+' rotation');
      check(r.w===(dy?w:d) && r.d===(dy?d:w), it.key+' footprint');
      check(insideRoom(r) && !doors.some(b=>overlap(b,r)), it.key+' clearance');
      check(!list.slice(index+1).some(b=>overlap(rectOf(b),r)), it.key+' collision');
      if (it.key==='childTower') {
        check(!blocksWindow(it.key,it.x,it.y,r), 'tower across window');
        // Measure from the front face, independently of the candidate scorer.
        const access = {x:r.x+(dx>0?r.w:dx*w), y:r.y+(dy>0?r.d:dy*w), w,d:w};
        check(insideRoom(access), 'tower faces wall');
        check(!list.some(b=>b!==it && overlap(rectOf(b),access)), 'tower faces furniture');
        check(!doors.some(b=>overlap(b,access)), 'tower faces door');
      }
      if (it.key==='childSeat') {
        const desk = list.find(b=>b.key==='childDesk'), b = rectOf(desk);
        const x=b.x+b.w/2-r.x-r.w/2, y=b.y+b.d/2-r.y-r.d/2;
        check(x*dx+y*dy>0 && Math.abs(x*dy-y*dx)<.15 && desk.rot===(it.rot+180)%360, 'seat facing');
      }
      if (it.key==='bedKids') sides.add(a);
      for (const z of kidsSpaces(it,list)) {
        check(!z.blocked && insideRoom(z) && !doors.some(b=>overlap(b,z)), 'blocked '+it.key);
        check(!list.some(b=>overlap(z,rectOf(b))), 'obstructed '+it.key);
        check(!zones.some(v=>overlap(z,v)), 'activity zones overlap');
        zones.push(z);
      }
    }
  }
  for (const [w,d] of [[2.1,2.4],[2.2,2.4],[2.4,2.5],[2.5,2.7],[2.6,2.8]]) {
    S.room = {type:'kids',name:'儿童房',w,d,h:2.7};
    const sets = {
      default:kidsOpenings(w,d),
      west:[opening('w',.55,.8),opening('e',d-.7,1.2,true)],
      east:[opening('e',d-.55,.8),opening('w',.7,1.2,true)],
      north:[opening('n',.55,.8),opening('s',w-.7,1.2,true)],
      middle:[opening('s',w/2,.8),opening('n',w/2,1.2,true)]
    };
    for (const [name,ops] of Object.entries(sets)) {
      S.openings = ops;
      for (let variant=0;variant<3;variant++) {
        label = [w+'x'+d,name,variant].join(' ');
        S.variant = variant;
        if (integrated) relayout(false);
        else S.furniture = compactKids(variant);
        const list = S.furniture;
        const ids = list.map(i=>i.key);
        const kind = ids.join('+') || 'empty';
        coverage[kind] = (coverage[kind]||0)+1;
        check(ids.includes('bedKids'), 'missing bed');
        check(ids.includes('childDesk')===ids.includes('childSeat'), 'incomplete desk');
        if (name==='default') {
          check(Object.keys(specs).every(k=>ids.includes(k)), 'missing '+Object.keys(specs).filter(k=>!ids.includes(k)));
          if (!variant) console.log(label, list.map(i=>i.key+'@'+i.x+','+i.y+'/'+i.wall).join(' '));
        }
        validate(list);
        tested++;
      }
    }
  }
  // Deliberate obstructions and near misses, on each axis and both sides of the room.
  S.room = {type:'kids',w:3,d:3,h:2.7};
  for (const [a,[dx,dy]] of Object.entries(forward)) {
    const item = (key,x,y) => ({id:key,key,x,y,rot:'nesw'.indexOf(a)*90,wall:a});
    const seat = item('childSeat',1.3,1.3);
    function probe(name,it,blocker,expected,reason,ops=[]) {
      label = a+' '+name;
      S.openings=ops;
      const list = S.furniture = blocker?[it,blocker]:[it];
      const hits = kidsSpaces(it,list).filter(z=>z.blocked);
      const c = kidsChecks(list).find(v=>v.items[0]===it.id);
      check(hits.length===expected && hits.every(z=>z.reason===reason), 'expected '+expected+', got '+JSON.stringify(hits));
      check(c?.lv===(expected?'warn':'ok'), 'wrong warning');
      probes++;
    }
    probe('seat free',seat,null,0);
    probe('seat obstacle',seat,item('childTower',1.29-dx*.50,1.29-dy*.50),1,FURN.childTower.name);
    probe('seat near wall',item('childSeat',1.3-dx*1.25,1.3-dy*1.25),null,1,'墙面');
    probe('seat by door',seat,null,0,null,[opening(a,1.5,.9)]);
    probe('seat door',item('childSeat',1.3-dx*.1,1.3-dy*.1),null,1,'开门区',[opening(a,1.5,.9)]);
    for (const sign of [-1,1]) {
      const u=dy*sign,v=-dx*sign;
      const bed = item('bedKids',1.5-u*.95-(dx?.95:.45),1.5-v*.95-(dy?.95:.45));
      const bx=1.3-u*.30, by=1.3-v*.30;
      probe('bed free',bed,null,0);
      probe('bed rug',bed,item('rug',bx,by),0);
      probe('bed drawer',bed,{...item('childSeat',bx,by),id:'obstacle'},1,FURN.childSeat.name);
      probe('bed touching',{...bed},item('childSeat',bx+.4*u,by+.4*v),0);
    }
  }
  console.log(JSON.stringify({integrated,tested,probes,bedDirections:[...sides],coverage,problems},null,2));
  return problems.length;
}
const failures = vm.runInNewContext(plan+'\n('+verify.toString()+')()', {console}, {timeout:20000});
if (failures) process.exitCode=1;
