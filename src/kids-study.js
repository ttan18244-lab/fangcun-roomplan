import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Furniture faces +Z. The same wood tone and fabric palette as the room are
// used for pieces that would be ordered together, with a few coloured accents.
const PI=Math.PI;
const v=(...a)=>new T.Vector3(...a);
function shapes(parent,kit){
  const plain=c=>kit.mat('plain',c,.58);
  const {wood,seat}=kit.p;
  const oak=kit.mat('wood',wood,.46);
  const honey=kit.mat('wood','#bc8c59',.52);
  const porcelain=plain('#eae2d2'),paper=plain('#fff8e9');
  const herb=plain('#7d9884'),pine=plain('#446656');
  const sun=plain('#edb14f'),clay=plain('#c66d49');
  const sky=plain('#8baab5'),ink=plain('#363e39');
  const fabric=kit.mat('cloth',new T.Color(seat).lerp(new T.Color('#839e83'),.76),.89);
  const brass=kit.mat('metal','#bd915d',.42);
  function at(x,y,z,p=parent){
    const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;
  }
  function put(m,geo,x,y,z,p=parent){
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o;
  }
  function box(m,x,y,z,w,h,d,r=0,p=parent){
    return put(m,r?new RoundedBoxGeometry(w,h,d,r>.015?3:1,Math.min(r,.49*Math.min(w,h,d))):new T.BoxGeometry(w,h,d),x,y,z,p);
  }
  function post(m,x,y,z,r,h,top=r,p=parent,n=20){
    return put(m,new T.CylinderGeometry(top,r,h,n),x,y,z,p);
  }
  function ball(m,x,y,z,a,b=a,c=a,p=parent){
    const o=put(m,new T.SphereGeometry(1,16,10),x,y,z,p);o.scale.set(a,b,c);return o;
  }
  function stick(m,from,to,r,t=r,p=parent){
    const a=v(...from),b=v(...to),mid=a.clone().lerp(b,.5);
    const o=post(m,mid.x,mid.y,mid.z,r,a.distanceTo(b),t,p,14);
    o.quaternion.setFromUnitVectors(v(0,1,0),b.sub(a).normalize());
    if(from[1]===0&&to[1]>.1){
      const geo=o.geometry,pos=geo.attributes.position;
      geo.applyQuaternion(o.quaternion);o.quaternion.identity();
      for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)pos.setY(i,-mid.y);
      geo.computeVertexNormals();
    }
    return o;
  }
  function pipe(m,points,r,p=parent){
    const path=new T.CatmullRomCurve3(points.map(a=>v(...a)));
    return put(m,new T.TubeGeometry(path,points.length*4,r,8),0,0,0,p);
  }
  // A rounded footprint independent of the thickness of the veneer.
  function plank(m,x,y,z,w,h,d,rad,p=parent){
    const profile=new T.Shape(),e=Math.min(h*.18,.003),a=w/2-e,b=d/2-e;
    const r=Math.min(rad-e,a-.0001,b-.0001);
    profile.moveTo(-a+r,-b);
    profile.lineTo(a-r,-b);profile.quadraticCurveTo(a,-b,a,-b+r);
    profile.lineTo(a,b-r);profile.quadraticCurveTo(a,b,a-r,b);
    profile.lineTo(-a+r,b);profile.quadraticCurveTo(-a,b,-a,b-r);
    profile.lineTo(-a,-b+r);profile.quadraticCurveTo(-a,-b,-a+r,-b);
    const geo=new T.ExtrudeGeometry(profile,{depth:h-2*e,bevelEnabled:true,bevelSegments:2,bevelThickness:e,bevelSize:e,curveSegments:5});
    geo.translate(0,0,e-h/2);geo.rotateX(-PI/2);return put(m,geo,x,y,z,p);
  }
  function disc(m,x,y,z,r,th,p=parent){
    const o=post(m,x,y,z,r,th,r,p,30);o.rotation.x=PI/2;return o;
  }
  return {plain,oak,honey,porcelain,paper,herb,pine,sun,clay,sky,ink,fabric,brass,at,put,box,post,ball,stick,pipe,plank,disc};
}

function writingDesk(q,kit,width){
  const {oak,honey,porcelain,paper,herb,pine,sun,clay,sky,ink,brass,at,box,post,ball,stick,pipe,plank,put}=q;
  // Keep leg sections, edge insets and desk objects full size on narrow tops.
  const inset=(1-width)/2;
  plank(oak,0,.702,0,width,.036,.5,.037);
  for(const sign of [-1,1]){
    box(oak,sign*(.436-inset),.651,0,.043,.067,.374,.006);
    for(const end of [-1,1]){
      stick(oak,[sign*(.458-inset),0,end*.211],[sign*(.436-inset),.671,end*.174],.019,.028);
    }
  }
  box(oak,0,.645,-.179,.878-2*inset,.08,.034,.004);
  // Shallow pencil drawer with a recessed pull, leaving the centre clear.
  const pull=.204-inset/2;
  box(honey,pull,.654,.03,.414-inset,.054,.329,.004);
  box(herb,pull,.654,.197,.41-inset,.05,.013,.005);
  box(oak,pull,.656,.21,.099,.012,.019,.005);
  // Weighted base, bent neck and spun enamel shade.
  const lamp=at(-.386+inset,.72,-.133);
  post(pine,0,.009,0,.071,.018,.068,lamp,32);
  post(herb,0,.0185,0,.066,.006,.061,lamp,32);
  post(brass,0,.028,0,.014,.015,.014,lamp);
  post(sun,-.018,.024,.037,.009,.008,.009,lamp);
  pipe(pine,[[0,.028,0],[0,.155,0],[0,.332,0],[.018,.373,.004],[.049,.38,.011],[.06,.368,.013]],.006,lamp);
  const profile=[[.002,.359],[.028,.357],[.048,.348],[.063,.334],[.072,.315],[.073,.3],[.067,.3001],[.066,.31],[.059,.327],[.044,.341],[.023,.35],[.002,.35]];
  put(herb,new T.LatheGeometry(profile.reverse().map(p=>new T.Vector2(...p)),32),.06,0,.013,lamp);
  post(brass,.06,.362,.013,.013,.015,.013,lamp);
  const lens=kit.mat('Light','#fff7dd').clone();
  post(lens,.06,.301,.013,.066,.003,.066,lamp,32).name='Desk glow';
  // Coloured pencils follow a small fan shape, held by a ceramic cup.
  const cup=at(.377-inset,.72,-.133);
  post(clay,0,.05,0,.038,.10,.044,cup,26);
  post(honey,0,.1005,0,.039,.0015,.039,cup);
  const ring=put(clay,new T.TorusGeometry(.041,.003,8,32),0,.1,0,cup);ring.rotateX(PI/2);
  [pine,sky,porcelain,clay,sun,herb,ink].forEach((m,i)=>{
    const a=i*2.4,offset=i===6?0:.021,tilt=(i===6?.012:.155+.045*(i%3));
    const pen=at(offset*Math.cos(a),.098,offset*Math.sin(a),cup);
    pen.rotation.order='YXZ';pen.rotation.y=-a;pen.rotation.z=-tilt;
    const l=.041+.013*(i%4);
    post(m,0,l*.5-.002,0,.0043,l+.004,.0043,pen,6);
    post(oak,0,l+.004,0,.0043,.008,.0016,pen,6);
    post(m,0,l+.0094,0,.0016,.0028,.0003,pen,6);
  });
  // Two picture books lie at the back of the desk.
  [sky,sun].forEach((m,i)=>{
    const book=at(.168-inset,.72+i*.022,-.137);book.rotation.y=i?.07:-.067;
    box(m,0,.011,0,.204,.022,.14,.002,book);
    box(paper,.001,.011,.002,.199,.016,.138,0,book);
  });
  // An open sketchbook, two leaves, a spine and an original coloured pencil drawing.
  const pad=at(-.038,.72,.075);pad.rotation.y=-.123;
  plank(pine,0,.002,0,.345,.004,.213,.008,pad);
  for(const s of [-1,1]){
    box(paper,s*.084,.009,0,.165,.01,.207,.002,pad);
    for(let i=0;i<2;i++)box(porcelain,s*.084,.006+i*.004,.1035,.163,.00085,.0006,0,pad);
  }
  for(const [i,m] of [clay,sun,herb,sky].entries()){
    const pts=[],r=.062-i*.011;
    for(let j=0;j<=10;j++)pts.push([-.082+Math.cos(PI*j/10)*r,.0143,.026-Math.sin(PI*j/10)*r]);
    pipe(m,pts,.0034,pad);
  }
  post(sun,.109,.0144,-.054,.024,.001,.024,pad);
  ball(herb,.083,.0145,.048,.064,.0008,.034,pad);
  ball(pine,.121,.0152,.063,.04,.0008,.019,pad);
  const pen=at(.189,.724,.074);pen.rotateY(-.22);
  stick(clay,[0,0,-.07],[0,0,.072],.004,.004,pen);
  stick(oak,[0,0,-.081],[0,0,-.07],.0006,.004,pen);
}

// Bent plywood shell. A sequence of rounded edge sections sweeps across the
// back so it reads as curved even when viewed in profile.
function backShell(){
  const pos=[],indices=[],uv=[],sectionCount=32,edgeCount=16;
  for(let i=0;i<=sectionCount;i++){
    const t=i/sectionCount,x=(t-.5)*.38,u=x/.19;
    const inset=.033*(1-Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(Math.abs(x)-.157)/.033),2))));
    const H=.079-inset,edge=.007;
    for(let j=0;j<edgeCount;j++){
      const k=Math.floor(j/4),theta=(k+(j%4)/3)*PI/2;
      const y=((k===0||k===3)?1:-1)*(H-edge)+Math.cos(theta)*edge;
      const z=(k<2?1:-1)*(.012-edge)+Math.sin(theta)*edge;
      pos.push(x,.681+y-.017*u*u,-.178+.059*u*u-.092*y+z);
      uv.push(t,j/edgeCount);
      if(i<sectionCount){
        const a=i*edgeCount+j,b=i*edgeCount+(j+1)%edgeCount;
        indices.push(a,b,b+edgeCount,a,b+edgeCount,a+edgeCount);
      }
    }
  }
  for(const end of [0,1]){
    const offset=end*sectionCount*edgeCount,id=pos.length/3;
    for(let j=0;j<edgeCount;j++){
      const k=offset+j;pos.push(...pos.slice(k*3,k*3+3));uv.push(end,j/edgeCount);
    }
    for(let j=1;j<edgeCount-1;j++){
      if(end)indices.push(id,id+j,id+j+1);else indices.push(id,id+j+1,id+j);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function schoolSeat(q){
  const {oak,honey,brass,fabric,pine,stick,box,ball,plank,put}=q;
  for(const sx of [-1,1]){
    for(const sz of [-1,1])stick(oak,[sx*.174,0,sz*.171+.007],[sx*.145,.397,sz*.136+.014],.014,.021);
    stick(oak,[sx*.145,.376,-.126],[sx*.145,.666,-.132],.017,.016);
    stick(honey,[sx*.158,.20,-.14],[sx*.158,.20,.163],.0095);
    ball(brass,sx*.145,.648,-.114,.005,.005,.002);
    box(oak,sx*.146,.365,.014,.029,.035,.279,.005);
  }
  box(oak,0,.363,.133,.298,.037,.032,.004);
  plank(oak,0,.394,.031,.4,.024,.338,.053);
  plank(pine,0,.407,.031,.383,.009,.323,.05);
  plank(fabric,0,.422,.031,.385,.03,.324,.052);
  put(oak,backShell(),0,0,0);
}

function tower(q){
  const {oak,honey,herb,pine,sun,clay,sky,porcelain,ink,paper,fabric,box,ball,stick,post,plank,at}=q;
  // The door and its small timber pull both stay inside the overall depth.
  box(honey,0,.032,0,.37,.064,.358,.005);
  box(porcelain,0,.927,-.21,.396,1.728,.016,.003);
  for(const s of [-1,1])box(oak,s*.2,.922,-.02,.02,1.728,.4,.004);
  for(const y of [.071,.742,1.085,1.429,1.79])plank(oak,0,y,-.02,y===1.79?.42:.382,.02,.4,.011);
  box(herb,0,.406,.185,.375,.638,.021,.009);
  stick(honey,[.136,.661,.194],[.136,.661,.204],.011);
  ball(oak,.136,.661,.207,.021,.021,.013);
  // Canvas bin with a folded rim and stitched leather tab.
  const bin=at(0,.752,-.014);
  box(fabric,0,.113,0,.34,.226,.343,.012,bin);
  box(pine,0,.221,0,.345,.023,.348,.009,bin);
  box(fabric,0,.231,0,.323,.006,.321,.003,bin);
  box(clay,0,.186,.175,.044,.085,.006,.002,bin);
  ball(ink,0,.162,.179,.003,.003,.002,bin);
  const colors=[sky,paper,clay,sun,pine,porcelain,herb];
  let left=-.166;
  for(let i=0;i<9;i++){
    const width=[.033,.028,.04,.03][i%4],h=[.234,.278,.252,.204,.26][i%5],z=.128-.015*(i%3);
    const book=at(left+width/2,1.095,z);
    box(colors[i%7],0,h/2,-.092,width,h,.184,.002,book);
    box(paper,0,h/2+.001,-.096,width-.006,h-.001,.174,0,book);
    for(const y of [.028,.038,h-.029])box(i===1?pine:porcelain,0,y,.0006,width-.008,.003,.0015,0,book);
    left+=width+.004;
  }
  // Small turned wooden stacking toy and a pair of blocks on the top shelf.
  const rings=at(-.062,1.439,.033);
  post(oak,0,.012,0,.095,.024,.095,rings,32);
  for(const [i,m] of [pine,sky,herb,sun,clay].entries()){
    const radius=.09-i*.011;
    ball(m,0,.045+i*.039,0,radius,.024,radius,rings);
  }
  ball(oak,0,.243,0,.03,.03,.03,rings);
  box(honey,.102,1.48,.054,.082,.082,.082,.005);
  box(herb,.102,1.556,.054,.07,.07,.07,.005).rotation.y=.14;
}

export function kidsStudy(g,key,w,d,h,kit){
  const dims={childDesk:[w,.5,.72],childSeat:[.4,.4,.76],childTower:[.42,.44,1.8]}[key];
  if(!dims)return;
  const part=new T.Group();part.scale.set(w/dims[0],h/dims[2],d/dims[1]);g.add(part);
  const q=shapes(part,kit);
  if(key==='childDesk')writingDesk(q,kit,w);
  if(key==='childSeat')schoolSeat(q);
  if(key==='childTower')tower(q);
}

export function kidsWall(g,kit){
  const {oak,honey,herb,pine,sun,clay,sky,paper,porcelain,ink,box,plank,stick,ball,disc,at,pipe}=shapes(g,kit);
  // A small sunrise in bent timber and colour, above a face-out picture rail.
  const sunrise=at(-.085,.273,.005);
  disc(sun,0,0,.005,.123,.015,sunrise);
  for(let i=0;i<13;i++){
    const a=PI*i/12,r=.153,s=i%2?.19:.218;
    stick(i%2?sun:clay,[r*Math.cos(a),r*Math.sin(a),.003],[s*Math.cos(a),s*Math.sin(a),.003],.005,.005,sunrise);
  }
  for(const [x,y,s] of [[-.4,.266,.81],[.24,.334,1]]){
    const cloud=at(x,y,.018);cloud.scale.setScalar(s);
    ball(paper,-.075,.017,0,.051,.048,.012,cloud);
    ball(paper,-.01,.034,0,.063,.062,.015,cloud);
    ball(paper,.056,.022,0,.052,.047,.012,cloud);
    box(paper,-.009,.001,0,.202,.062,.021,.01,cloud);
  }
  plank(oak,0,-.177,.049,1.246,.018,.098,.013);
  box(oak,0,-.119,.007,1.221,.097,.014,.003);
  for(const s of [-1,1])box(oak,.611*s,-.116,.049,.016,.107,.096,.005);
  stick(honey,[-.612,-.101,.084],[.612,-.101,.084],.008);
  const covers=[sky,porcelain,pine,sun,clay];
  for(let i=0;i<5;i++){
    const w=[.189,.205,.204,.186,.196][i],h=[.286,.26,.316,.234,.277][i];
    const book=at((i-2)*.223,-.166,.057);
    book.rotation.x=-.089;
    box(covers[i],0,h/2,0,w,h,.024,.002,book);
    box(paper,.001,h/2+.001,-.001,w-.005,h-.001,.016,0,book);
    const face=at(0,h*.57,.013,book);
    if(i===0||i===3){
      disc(i===0?sun:paper,.034,.034,.001,.026,.002,face);
      ball(herb,-.018,-.026,.001,.067,.034,.002,face);
      ball(pine,.017,-.044,.003,.061,.024,.002,face);
    }else if(i===1||i===4){
      const fur=i===1?honey:porcelain;
      for(const s of [-1,1]){
        ball(fur,s*.036,.042,.002,.023,.024,.002,face);
        ball(i===1?clay:sun,s*.036,.042,.004,.014,.015,.002,face);
      }
      ball(fur,0,0,.006,.056,.054,.002,face);
      ball(paper,0,-.013,.008,.026,.021,.002,face);
      ball(ink,0,-.006,.010,.009,.006,.001,face);
      for(const s of [-1,1])disc(ink,s*.022,.009,.01,.004,.0015,face);
    }else{
      for(const [j,m] of [clay,sun,herb,paper].entries()){
        const pts=[],r=.076-j*.014;
        for(let k=0;k<11;k++)pts.push([r*Math.cos(k*PI/10),r*Math.sin(k*PI/10)-.025,.005]);
        pipe(m,pts,.006,face);
      }
    }
  }
}
