import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const {sin, cos, abs, min, max, exp, PI, sign, sqrt} = Math;
const clamp = v => max(0, min(1, v));
const bell = t => exp(-t*t);
const tint = (c, amount) => '#' + new T.Color(c).multiplyScalar(amount).getHexString();
const blend = (c, other, amount) => '#' + new T.Color(c).lerp(new T.Color(other), amount).getHexString();
const ivory = '#f5f2eb';

// Parametric surfaces always carry UVs, including the back and hems of fabrics.
function grid(nx,ny,at,flip=false){
  const pts=[], uv=[], faces=[];
  for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
    const u=i/nx, v=j/ny;
    pts.push(...at(u,v));
    uv.push(u,v);
    if(i===nx || j===ny) continue;
    const a=j*(nx+1)+i, b=a+1, c=a+nx+1, d=c+1;
    if(flip) faces.push(a,c,b, b,c,d);
    else faces.push(a,b,c, b,d,c);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

// The boundary follows the same function as the fabric so the piping stays on the seam.
function perimeter(nx,ny,point){
  const path=[];
  for(let i=0;i<nx;i++) path.push(point(i/nx,0));
  for(let j=0;j<ny;j++) path.push(point(1,j/ny));
  for(let i=nx;i>0;i--) path.push(point(i/nx,1));
  for(let j=ny;j>0;j--) path.push(point(0,j/ny));
  return path;
}

// Short threads and edge welts are batched by material to keep draw calls down.
function cords(paths,radius,sides=5,closed=false){
  const geo=new T.BufferGeometry(), pos=[], uv=[], index=[];
  const v=new T.Vector3(), a=new T.Vector3(), b=new T.Vector3(), p=new T.Vector3();
  for(const path of paths){
    const start=pos.length/3, n=path.length;
    for(let i=0;i<n;i++){
      const j=closed?(i+n-1)%n:max(i-1,0);
      const k=closed?(i+1)%n:min(i+1,n-1);
      v.fromArray(path[k]).sub(p.fromArray(path[j])).normalize();
      if(i===0) b.set(0,abs(v.y)<.85?1:0,abs(v.y)<.85?0:1);
      a.crossVectors(v,b).normalize();
      b.crossVectors(a,v).normalize();
      for(let s=0;s<sides;s++){
        const t=s*2*PI/sides;
        p.fromArray(path[i]).addScaledVector(a,radius*cos(t)).addScaledVector(b,radius*sin(t));
        pos.push(p.x,p.y,p.z);
        uv.push(i/n,s/sides);
        if(!closed && i===n-1) continue;
        const here=start+i*sides, there=start+k*sides, next=(s+1)%sides;
        index.push(here+s,there+s,here+next, here+next,there+s,there+next);
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function soft(g,key,w,d,h,kit){
  const p=kit.p, X=w/2, Z=d/2;
  const cloth=color=>kit.mat('cloth',color,.93);
  const timber=color=>kit.mat('wood',color,.48);
  const wood=timber(p.wood), darkWood=timber(tint(p.wood,.42));
  function add(geom,mat,name,group=g){
    const mesh=new T.Mesh(geom,mat);
    mesh.name=name;
    group.add(mesh);
    return mesh;
  }
  function box(name,mat,x,y,z,sx,sy,sz,r=.01,seg=2){
    const geo=r>0?new RoundedBoxGeometry(sx,sy,sz,seg,r):new T.BoxGeometry(sx,sy,sz);
    const mesh=add(geo,mat,name);
    mesh.position.set(x,y,z);
    return mesh;
  }
  function pillow(x,y,z,sx,sy,sz,rx,ry,rz,color,seed){
    const layer=new T.Group();
    layer.name='织物靠枕';
    layer.position.set(x,y,z);
    layer.rotation.set(rx,ry,rz,'YXZ');
    g.add(layer);
    function panel(u,v,side){
      const a=sin((u-.5)*PI), b=sin((v-.5)*PI), aa=a*a, bb=b*b;
      const puff=max(0,(1-aa)*(1-bb))**.43;
      const tuck=bell((a+.11*sin(seed))/.18)*max(0,b)**5;
      const fx=a*(1-.058*bb+.032*bb**4)+.014*b*sin(seed+a);
      const fy=b*(1-.071*aa+.045*aa**4)-.086*tuck+.017*sin(4*a+seed);
      const fold=(.078*sin(19*b+5*a+seed)+.043*sin(37*b-4*a))*aa**2
          + (.098*cos(17*a-4*b+seed)+.048*cos(36*a+6*b))*bb**2;
      const edge=.078*(aa*sin(5*b+seed)+bb*cos(7*a-seed));
      const depth=puff*(1+fold-.058*bell((a+.2)/.27)*bell((b+.05)/.31)-.24*tuck);
      return [sx*.5*fx,sy*.5*fy,sz*.5*(edge+side*depth)];
    }
    const nx=24, ny=17;
    for(const side of [1,-1]) add(grid(nx,ny,(u,v)=>panel(u,v,side),side<0),cloth(color),'枕套',layer);
    const seam=perimeter(nx,ny,(u,v)=>panel(u,v,0));
    add(cords([seam],.0029,6,true),cloth(tint(color,.76)),'滚边',layer);
  }
  function fabric(name,color,nx,ny,fn,thickness,radius){
    const mat=cloth(color);
    add(grid(nx,ny,(u,v)=>fn(u,v,0),true),mat,name);
    add(grid(nx,ny,(u,v)=>fn(u,v,thickness)),mat,name+'内衬');
    const rim=perimeter(nx,ny,(u,v)=>fn(u,v,0));
    const bottom=perimeter(nx,ny,(u,v)=>fn(u,v,thickness));
    const seam=grid(rim.length,1,(u,v)=>(v?bottom:rim)[Math.round(rim.length*u)%rim.length]);
    add(seam,mat,name+'折边');
    add(cords([rim],radius,5,true),cloth(tint(color,.78)),name+'包边');
  }

  if(key==='rug'){
    const base=kit.mat('rug',p.rug,.99);
    const thread=kit.mat('rug',blend(p.rug,p.accent,.56),.98);
    const darkThread=kit.mat('rug',tint(p.rug,.54),.96);
    const fringe=kit.mat('rug',blend(p.rug,ivory,.36),.99);
    box('平织地毯',base,0,h/2,0,w-.068,h,d,.008);
    for(const side of [-1,1]){
      for(const [offset,width,mat] of [[.066,.007,thread],[.084,.003,darkThread],[.113,.019,thread],[.14,.003,darkThread]]){
        box('织边',mat,side*(X-offset),h-.0006,0,width,.003,d-.012,0);
      }
      const warp=[];
      for(let i=0,n=Math.floor(d/.006);i<n;i++){
        const z=(i+.5)/n*(d-.013)-Z+.0065, dx=.004*sin(i*17)*cos(i*7);
        const tip=i===0?X:X-.007+dx;
        warp.push([[side*(X-.036),h*.51,z],[side*(X-.021),h*.44,z+dx*.38],
          [side*tip,i===0?h*.44:.0026+.002*sin(i*4)**2,z+dx]]);
      }
      add(cords(warp,.0024,4),fringe,'棉麻流苏');
    }
    return;
  }
  if(key.startsWith('bed')){
    const child=key==='bedKids', count=key==='bed15'?2:1;
    const bedding=blend(p.soft,ivory,.21);
    const sheet=blend(ivory,p.soft,.16);
    const cover=blend(tint(p.accent,.56),tint(p.wood,.45),.14);
    const pad=blend(p.wood,p.soft,.63);
    const top=h-.084, boardH=h+(child?.33:.46);
    box('内收床脚',darkWood,0,.082,.015,w-.29,.164,d-.33,.025);
    box('床架底沿',wood,0,.177,.009,w-.025,.045,d-.018,.017);
    box('实木床围',wood,0,.234,0,w-.045,.083,d-.044,.016);
    box('床头板',wood,0,(boardH+.15)/2,-Z+.029,w,boardH-.15,.058,.026,4);
    for(let i=0;i<count;i++){
      const width=(w-.077)/count;
      box('软包靠背',cloth(pad),(i-(count-1)*.5)*width,(top+boardH-.063)/2,-Z+.076,
        width-.005,boardH-top+.012,.075,.036,4);
    }
    box('床垫与床笠',cloth(sheet),0,(top+.26)/2,.02,w-.13,top-.26,d-.173,.049,4);
    const pw=min(.77,(w-.134)/count);
    for(let i=0;i<count;i++){
      const side=count===1?.26:(i===0?-1:1);
      const cx=(i-(count-1)*.5)*pw;
      pillow(cx,top+(child?.164:.207),-Z+.253,pw-.018,child?.369:.452,.184,-.422,.043*side,.022*side,sheet,i+2);
      if(!child) pillow(cx+.014*side,top+.149,-Z+.435,pw-.057,.349,.167,-.515,.044*side,-.041*side,bedding,6-i*2);
    }
    if(!child || w>=1) pillow(count===2?-.048:.014,top+.101,-Z+(child?.438:.568),
        min(.604,w*.50),.223,.138,-.31,.058,-.025,cover,9);

    // A quilt turns down over the side and foot along quarter circles, then hangs freely.
    // The corner folds have more cloth to gather and consequently fall a little lower.
    const edge=.784, bend=.122;
    function wrap(t,span){
      const q=clamp((t-edge)/bend)*PI/2, fall=clamp((t-edge-bend)/(1-edge-bend));
      return [(span-.103)*min(1,t/edge)+.087*sin(q)+.001*fall,
        .091*(1-cos(q))+(child?.081:.124)*fall, sin(q),fall];
    }
    const start=-Z+(child?.538:.614);
    function quilt(a,b,under=0){
      const [ax,dx,sx,fx]=wrap(abs(a),X-.023), [az,dz,sz,fz]=wrap(b,Z-start);
      const corner=sx*sz;
      const fxz=sin(21*a+9*b)+.44*cos(38*b-4*a);
      const x=sign(a)*(ax-.031*corner+sx*(.005*sin(29*b+2*a)+.003*fxz+.003*fx)-under*sx);
      const z=start+az-.034*corner+sz*(.005*cos(25*a+5*b)+.004*fxz-under)
         +.018*cos(4*a+.7)*(1-b)**4;
      const sag=max(dx,dz)+.127*min(dx,dz);
      const fold=.0055*sin(11*a+7*b+sin(3*b))+.0043*cos(16*b-9*a)
          +.0026*sin(27*a+5*b+cos(8*b))+.0022*fxz
          +.011*bell((b-.25+.13*a)/.059)*cos(6*a)
          -.012*bell((b-.40-.21*a)/.027)*bell((a+.44)/.34)
          +.009*bell((b-.459-.21*a)/.044)*bell((a+.44)/.325);
      const y=h-sag+fold+.011*(1-a*a)*sin(PI*b)+.006*(fx+fz)*fxz-.042*bell(b/.053)*(1-sx)
        -(under>.02?.027:0)*bell(b/.077)*(1-sx)
        -under*(1-.92*max(sx,sz));
      return [x,y,z];
    }
    fabric('羽绒被',bedding,88,70,(u,v,t)=>quilt(2*u-1,v,t),.029,.0029);
    fabric('翻折被口',sheet,88,12,(u,v,t)=>{
      const a=2*u-1;
      const b=.003+v*(.119+.008*cos(a*3))+.006*sin(7*a);
      const lift=.021+.025*sin(PI*v)**.51+.004*sin(a*19-6*v);
      const pt=quilt(a,b,t-.005);
      const side=clamp((abs(a)-edge)/bend);
      pt[1]+=lift*(1-.9*side);
      pt[0]+=sign(a)*side*(.004+.004*sin(PI*v));
      return pt;
    },.012,.0026);

    // A folded throw has its own curving bias, but still follows the shape of the duvet.
    const throwColor=blend(cover,p.accent,.27);
    function throwPoint(u,v,t=0){
      const a=u*2-1, side=clamp((abs(a)-edge)/bend);
      const b=.416+.262*v+.033*a+.012*sin(3*a+v)+.009*cos(7*a-2*v);
      const folds=.007*sin(v*16+5*a)+.003*sin(35*v+11*a)
         +.016*bell((v-.29-.16*a)/.091)+.011*bell((v-.745+.07*a)/.123);
      const pt=quilt(a,b,0);
      const fall=sin(PI*v)**.48;
      pt[1]+=(.011+(.014+folds)*fall-t)*(1-side)+side*.015;
      pt[0]+=sign(a)*side*(.018+.27*folds-t);
      return pt;
    }
    fabric('床尾毯',throwColor,88,29,throwPoint,.012,.0028);
    const weft=[];
    for(const u of [.944,.949,.959,.964,.972,.028,.036,.041,.051,.056]){
      weft.push(Array.from({length:30},(_,i)=>throwPoint(u,i/29,-.0008)));
    }
    for(const v of [.076,.089,.112,.895,.908,.934]){
      weft.push(Array.from({length:89},(_,i)=>throwPoint(i/88,v,-.0014)));
    }
    add(cords(weft,.00133,4),cloth(blend(throwColor,ivory,.42)),'细条织纹');
    return;
  }

  // Upholstered sofa cushions use softened corners, a crowned centre and seam creases.
  const single=key==='armchair', count=single?1:key==='sofa2'?2:3;
  const arm=single?.115:.154;
  const seatWidth=(w-2*arm-.012)/count, foam=p.soft;
  const baseColor=tint(foam,.86), piping=cloth(tint(foam,.72));
  box('沙发悬浮木座',darkWood,0,.056,0,w-.174,.112,d-.149,.026);
  box('实木底托',wood,0,.125,0,w-.048,.044,d-.048,.019);
  box('软包底座',cloth(baseColor),0,.211,0,w,.157,d,.046,4);
  box('软包靠背',cloth(baseColor),0,(h+.231)/2-.019,-Z+.084,w-.012,h-.269,.168,.067,5);
  for(const side of [-1,1]){
    const inset=side<0 && !single?.022:0;
    box('扶手',cloth(foam),side*(X-(arm+inset)/2),.407,.037,arm-inset,.389,d-.088,(arm-inset)*.469,5);
  }
  // Project the box surface onto a smaller rounded shell, keeping samples over the flat faces.
  function cushion(width,height,depth,r,seed,vertical=false){
    const nx=21,ny=vertical?16:8,nz=vertical?8:17;
    const geo=new T.BoxGeometry(2,2,2,nx,ny,nz);
    const pos=geo.attributes.position;
    const hx=width/2, hy=height/2, hz=depth/2;
    function at(a,b,c){
      let x=a*hx, y=b*hy, z=c*hz;
      const dx=sign(a)*max(0,abs(x)-hx+r), dy=sign(b)*max(0,abs(y)-hy+r), dz=sign(c)*max(0,abs(z)-hz+r);
      const f=r/max(1e-8,sqrt(dx*dx+dy*dy+dz*dz))-1;
      x+=dx*f; y+=dy*f; z+=dz*f;
      const fringe=.003*cos(24*a+seed+5*b)+.002*sin(19*b+seed-3*a);
      if(vertical){
        z+=c*(.035*(1-a*a)*(1-b*b)+fringe*(a**4+b**4));
        y+=b*.009*(1-a*a)+.004*sin(5*a+seed)*b;
        x+=a*.004*cos(b*5+seed);
      }else{
        y+=b*(.016*(1-a*a)*(1-c*c)+.4*fringe*(a**4+c**4));
        z+=c*(.005*cos(2*a)+.0017*sin(11*a+seed));
      }
      return [x,y,z];
    }
    const shared=new Map();
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      if((abs(a)===1)+(abs(b)===1)+(abs(c)===1)>=2){
        const id=[a,b,c].join('/');
        if(!shared.has(id)) shared.set(id,[]);
        shared.get(id).push(i);
      }
      pos.setXYZ(i,...at(a,b,c));
    }
    geo.computeVertexNormals();
    const normal=geo.attributes.normal, sum=new T.Vector3(), temp=new T.Vector3();
    for(const ids of shared.values()){
      sum.set(0,0,0);
      for(const id of ids) sum.add(temp.fromBufferAttribute(normal,id));
      sum.normalize();
      for(const id of ids) normal.setXYZ(id,sum.x,sum.y,sum.z);
    }
    const item=add(geo,cloth(foam),vertical?'活动靠背':'独立坐垫');
    const rim=vertical?perimeter(nx,ny,(u,v)=>at(u*2-1,v*2-1,.52)):
      perimeter(nx,nz,(u,v)=>at(u*2-1,.56,v*2-1));
    add(cords([rim],.00236,6,true),piping,'滚边',item);
    return item;
  }
  for(let j=0;j<count;j++){
    const x=(j-(count-1)/2)*seatWidth;
    const seat=cushion(seatWidth-.003,.165,d-.187,.046,j);
    seat.position.set(x,.362,.082);
    const back=cushion(seatWidth-.011,h-.364,.169,.074,5+j,true);
    back.position.set(x,(h+.364)/2-.012,-Z+.246);
    back.rotation.x=-.20;
    back.rotation.z=.016*sin(3+j*3);
  }
  if(single){
    pillow(.009,.563,.027,min(.346,w-.335),.234,.127,-.31,.04,.03,blend(p.accent,ivory,.23),7);
  }else{
    // A casual wool throw lies across the left arm and gathers on the seat cushion.
    const line=new T.CatmullRomCurve3([
      [.012,.346],[.011,.478],[.013,.55],[.04,.599],[.085,.612],
      [.129,.60],[.161,.553],[.179,.485],[.215,.463],[.291,.471],[.377,.460]
    ].map(([x,y])=>new T.Vector3(x,y,0)));
    const wool=blend(p.wood,ivory,.57);
    function drape(u,v,t=0){
      const pt=line.getPointAt(u), tangent=line.getTangentAt(u);
      const crease=sin(19*v+3*u)+.37*sin(41*v+7*u)+.58*sin(7*v-4*u);
      const lift=(.002+.003*u)*crease+.008*bell((v-.47+.096*u)/.091)*u-t;
      return [-X+pt.x-tangent.y*lift+.013*sin(v*8+1)*u**7,
        pt.y+tangent.x*lift+.009*sin(v*6+1)*(1-u)**5,
        .062+.303*v+.019*sin(7*u+5*v)-.027*u];
    }
    fabric('羊毛披毯',wool,47,27,drape,.006,.0018);
    const tufts=[], lines=[];
    for(let i=1;i<48;i++){
      const pt=drape(0,i/48);
      tufts.push([pt,[pt[0]+.001,pt[1]-.014,pt[2]+.001*cos(i*2)],
        [pt[0]+.002*sin(i),pt[1]-.031+.003*cos(i*2),pt[2]+.003*sin(i*5)]]);
    }
    for(const u of [.06,.075,.094,.861,.88,.894]){
      lines.push(Array.from({length:28},(_,j)=>drape(u,j/27,-.0008)));
    }
    add(cords(lines,.0018,5),cloth(tint(wool,.48)),'织带');
    add(cords(tufts,.00163,5),cloth(wool),'流苏');
    pillow(-X+arm+.199,.602,-.009,.391,.353,.173,-.33,.35,-.173,blend(p.accent,ivory,.27),4);
    pillow(X-arm-.21,.608,.002,.394,.368,.185,-.32,-.336,.129,tint(p.accent,.78),7);
    if(w>=1.8) pillow(X-arm-.482,.557,.112,.445,.256,.156,-.343,-.29,.062,blend(p.wood,ivory,.38),11);
  }
}
