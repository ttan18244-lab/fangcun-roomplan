import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Local dimensions are in metres. The origin is on the floor under the centre
// of the footprint. Cabinet fronts, chairs and screens face positive Z.
export function casework(g, key, w, d, h, kit) {
  const {mat, p} = kit;
  const X=w/2, Z=d/2, PI=Math.PI, sides=[-1,1];
  const tint=(color,n)=>'#'+new T.Color(color).multiplyScalar(n).getHexString();
  const oak=mat('wood',p.wood,.52), edge=mat('wood',tint(p.wood,.74),.56);
  const walnut=mat('wood',tint(p.wood,.39),.49);
  const neutral=['极简黑白','工业','现代简约'].includes(p.name);
  const plain=(color,r=.56)=>mat('plain',color,r);
  const brass=mat('metal',neutral?'#8e9292':'#C49A61',.35);
  const iron=mat('metal','#373534',.44), ink=plain('#282725'), shadow=plain('#342d27');
  const ivory=plain('#e7e0d1',.36), cream=mat('stone','#e6dbca',.58);
  const seat=mat('cloth',p.seat,.83);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const group=(x,y,z,par=g)=>{
    const a=new T.Group(); par.add(a); a.position.set(x,y,z); return a;
  };
  function mesh(geo,m,x,y,z,par=g){
    const a=new T.Mesh(geo,m);
    a.position.set(x,y,z); par.add(a); return a;
  }
  function box(m,x,y,z,a,b,c,r=.003,par=g){
    const geo=r>0?new RoundedBoxGeometry(a,b,c,r>.014?3:1,Math.min(r,a*.49,b*.49,c*.49)):new T.BoxGeometry(a,b,c);
    return mesh(geo,m,x,y,z,par);
  }
  function post(m,x,y,z,top,bot,height,n=20,par=g){
    return mesh(new T.CylinderGeometry(top,bot,height,n),m,x,y,z,par);
  }
  function rod(m,start,end,r=.01,t=r,par=g,n=12){
    const a=V(...start), b=V(...end), c=a.clone().lerp(b,.5);
    const part=post(m,c.x,c.y,c.z,t,r,a.distanceTo(b),n,par);
    part.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());
    if(start[1]===0 && end[1]>.04){
      // Splayed timber legs are cut level where they meet the floor.
      const geo=part.geometry, pos=geo.attributes.position;
      geo.applyQuaternion(part.quaternion); part.quaternion.identity();
      for(let i=0;i<pos.count;i++) if(pos.getY(i)<0) pos.setY(i,-c.y);
      geo.computeVertexNormals();
    }
    return part;
  }
  function ball(m,x,y,z,rx,ry=rx,rz=rx,par=g){
    const part=mesh(new T.SphereGeometry(1,18,12),m,x,y,z,par);
    part.scale.set(rx,ry,rz); return part;
  }
  function turned(m,x,y,z,profile,par=g,n=32){
    return mesh(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),n),m,x,y,z,par);
  }
  function torus(m,x,y,z,r,t,par=g){
    const ring=mesh(new T.TorusGeometry(r,t,6,32),m,x,y,z,par);
    ring.rotation.x=PI/2; return ring;
  }
  // Radius in plan is independent of edge roundover, including on thin slabs.
  function slab(m,x,y,z,a,b,c,r,bevel=.004,par=g){
    const shape=new T.Shape();
    const A=a/2-bevel, B=c/2-bevel;
    r=Math.min(A-.0001,B-.0001,r-bevel);
    shape.moveTo(-A+r,-B);
    shape.lineTo(A-r,-B); shape.absarc(A-r,-B+r,r,-PI/2,0);
    shape.lineTo(A,B-r); shape.absarc(A-r,B-r,r,0,PI/2);
    shape.lineTo(-A+r,B); shape.absarc(-A+r,B-r,r,PI/2,PI);
    shape.lineTo(-A,-B+r); shape.absarc(-A+r,-B+r,r,PI,1.5*PI);
    shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:b-2*bevel,bevelEnabled:true,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel,curveSegments:4});
    geo.translate(0,0,-b/2+bevel); geo.rotateX(-PI/2);
    return mesh(geo,m,x,y,z,par);
  }
  function light(name,materialName,color,strength){
    const m=ivory.clone();
    m.name=materialName; m.emissive.set(color); m.emissiveIntensity=strength;
    m.userData.fixture=name;
    return m;
  }
  // Lateral curve and central ridge are modelled, so the leaves keep their
  // silhouette and cast shadows even in a viewer with no alpha-map support.
  const greens=['#52663c','#30452a','#6e804f','#51643b','#85945c'];
  function leaf(start,angle,len,rise,halfWidth,seed,par=g){
    const vertices=[],indices=[],uv=[];
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const twist=.47*Math.sin(seed*3.61);
    for(let i=0;i<=7;i++){
      const u=i/7, arch=Math.sin(PI*u);
      // A narrow tip prevents zero-area faces and invalid GLB normals.
      const b=Math.max(.00007,halfWidth*Math.pow(arch,.75)*(.8+.35*u));
      const zSide=.1*arch*len*Math.cos(seed*2);
      for(let j=-1;j<=1;j++){
        const side=zSide+b*j;
        const y=rise*u+len*.21*arch+side*(twist+.37*u)+Math.abs(j)*b*.22;
        vertices.push(start[0]+len*u*cos-side*sin,start[1]+y,start[2]+len*u*sin+side*cos);
        uv.push(u,(j+1)*.5);
        if(i&&j>-1){
          const k=i*3+j+1;
          indices.push(k-4,k-3,k,k-4,k,k-1);
        }
      }
    }
    const geo=new T.BufferGeometry();
    const count=vertices.length/3;
    const reverse=indices.slice().reverse().map(i=>i+count);
    geo.setAttribute('position',new T.Float32BufferAttribute([...vertices,...vertices],3));
    geo.setAttribute('uv',new T.Float32BufferAttribute([...uv,...uv],2));
    geo.setIndex([...indices,...reverse]); geo.computeVertexNormals();
    mesh(geo,plain(greens[seed%greens.length],.48),0,0,0,par);
  }
  function sprig(x,y,z,s=1,par=g){
    const stem=plain('#655735');
    for(let i=0;i<4;i++){
      const angle=2.4*i+.33, span=(.095-.013*i)*s, rise=s*(.12+i*.038);
      const dx=Math.cos(angle)*span,dz=Math.sin(angle)*span;
      rod(stem,[x,y-.022*s,z],[x+dx,y+rise,z+dz],.002*s,.0008*s,par,6);
      for(let j=0;j<5;j++){
        const k=.25+j*.18, t=angle+(j%2?1:-1)*(1.65-k);
        leaf([x+dx*k,y+rise*k,z+dz*k],t,.056*s,.037*s,.014*s,i*5+j,par);
      }
    }
  }
  function vase(x,y,z,s=1,m=cream,stems=false,par=g){
    const profile=[[0,0],[.044,0],[.051,.004],[.06,.023],[.07,.062],[.069,.086],
      [.062,.108],[.048,.125],[.024,.139],[.022,.151],[.022,.178],[.017,.178],[.017,.149],[.008,.117],[0,.111]];
    turned(m,x,y,z,profile,par).scale.setScalar(s);
    if(stems) sprig(x,y+.172*s,z,s,par);
  }
  const covers=['#8d5238','#414842','#d1bd9f','#868d8f','#a7a08b','#e3dcca','#6a5146',p.accent];
  function stack(x,y,z,count=2,s=1,seed=0,par=g){
    for(let i=0;i<count;i++){
      const a=group(x+.006*i*s,y+i*.032*s,z,par);
      a.scale.setScalar(s); a.rotation.y=.18*Math.sin(seed*3+i*1.7);
      const m=plain(covers[(i*3+seed)%8]), L=.237-i*.018, D=.169-i*.009;
      box(m,0,.016,0,L,.032,D,.002,a);
      box(ivory,.001,.016,-.004,L-.004,.025,D-.004,0,a);
      box(ivory,-L*.31,.016,D/2,.025,.004,.001,0,a);
    }
  }
  function bowl(x,y,z,s,m,par=g){
    turned(m,x,y,z,[[0,0],[.042,0],[.043,.006],[.067,.015],[.089,.034],[.105,.063],[.108,.077],
      [.103,.077],[.096,.063],[.081,.042],[.058,.026],[.032,.017],[0,.016]],par).scale.setScalar(s);
  }
  function flutes(x,y,z,a,b,m,step=.023){
    const n=Math.round(a/step), pitch=a/n;
    for(let i=0;i<n;i++) box(m,x-a/2+(i+.5)*pitch,y,z,pitch*.81,b,.011,.005);
  }

  if(key==='wardrobe'||key==='wardrobeS'){
    const n=Math.max(2,Math.round(w/.48)), bay=(w-.042)/n;
    const bottom=.081, H=h-bottom-.024, cy=bottom+H/2;
    box(walnut,0,.039,-.015,w-.084,.078,d-.072,.005);
    box(oak,0,(h+.075)/2,-.026,w,h-.075,d-.052,.006);
    box(shadow,0,cy,Z-.053,w-.028,H+.004,.009,0);
    for(const q of sides) box(oak,q*(X-.009),(h+.075)/2,Z-.046,.018,h-.075,.057,.003);
    box(oak,0,h-.009,Z-.046,w,.018,.056,.003);
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*bay;
      const ribbed=i===0;
      box(ribbed?edge:oak,x,cy,Z-.038,bay-.005,H,.024,.003);
      if(ribbed) flutes(x,cy,Z-.024,bay-.008,H-.006,oak,.021);
      const k=(i%2===0&&i!==n-1?1:-1);
      const px=x+k*(bay/2-.053);
      for(const y of [.78,1.28]) rod(brass,[px,y,Z-.03],[px,y,Z-.007],.005);
      box(neutral?iron:brass,px,1.03,Z-.006,.011,.558,.012,.004);
    }
    return;
  }
  if(key==='night'){
    const fc=Z-.019;
    for(const sx of sides) for(const sz of sides){
      const x=sx*(X-.052),z=sz*(Z-.058);
      post(edge,x,.062,z,.023,.016,.124);
      post(brass,x,.008,z,.0168,.0168,.016);
    }
    slab(oak,0,.123,-.009,w,.034,d-.018,.029);
    slab(oak,0,h-.018,-.009,w,.036,d-.018,.029);
    for(const s of sides) box(oak,s*(X-.016),.304,-.009,.032,.338,d-.018,.01);
    box(edge,0,.3,-Z+.009,w-.05,.354,.018);
    box(edge,0,.314,-.012,w-.061,.02,d-.026);
    box(oak,0,.395,fc-.012,w-.07,.132,.024,.006);
    rod(brass,[0,.395,fc],[0,.395,fc+.01],.006);
    box(brass,0,.395,fc+.012,.061,.011,.011,.004);
    stack(-.018,.14,.046,3,1,4);
    const x=-.085,z=-.05;
    turned(cream,x,h,z,[[0,0],[.057,0],[.061,.004],[.06,.02],[.042,.095],[.038,.141],[.039,.157],[0,.157]]);
    post(brass,x,h+.16,z,.041,.041,.008);
    const lit=light('Bedside glow','LampShade','#ffbc73',1.48);
    turned(lit,x,h,z,[[0,.161],[.041,.161],[.066,.164],[.087,.177],[.099,.195],
      [.103,.218],[.101,.239],[.094,.257],[.078,.275],[.06,.285],[.032,.292],[0,.294]],g,48).name='Bedside glow';
    // Turned catch-all and a small brass ring.
    bowl(.099,h,.049,.69,ivory);
    torus(brass,.1,h+.014,.043,.014,.002);
    return;
  }
  if(key==='tvcab'||key==='sideboard'){
    const tv=key==='tvcab', foot=tv ? .116 : .157;
    const H=h-foot, cy=foot+H/2;
    for(const q of sides) for(const t of sides){
      const x=q*(X-.096),z=t*(Z-.067);
      rod(edge,[x+q*.026,0,z+t*.019],[x,foot,z],.016,.028);
    }
    box(edge,0,cy,-.021,w,H,d-.042,.009);
    const n=tv?Math.max(3,Math.round(w/.48)):3, A=(w-.036)/n;
    box(oak,0,h-.015,0,w,.03,d,.008);
    box(oak,0,foot+.012,0,w,.024,d,.006);
    for(let i=0;i<n;i++){
      const x=A*(i-(n-1)*.5);
      if(i===0||i===n-1){
        box(walnut,x,cy-.003,Z-.029,A-.005,H-.065,.022,.003);
        flutes(x,cy-.003,Z-.013,A-.009,H-.069,oak,.021);
      }else{
        for(let j=0;j<2;j++){
          const y=cy-.003+(j-.5)*(H-.063)/2;
          box(oak,x,y,Z-.025,A-.005,(H-.068)/2,.03,.005);
          box(brass,x,y,Z-.006,.097,.009,.011,.002);
        }
      }
    }
    if(tv){
      const a=Math.min(1.42,w-.31), b=a*9/16;
      for(const t of sides){
        const x=t*a*.315;
        box(iron,x,h+.006,-.024,.058,.012,.234,.005);
        rod(iron,[x,h+.009,-.04],[x,h+.111,-.067],.011);
      }
      box(ink,0,h+.077+b/2,-.067,a,b,.039,.006);
      box(plain('#263034',.16),0,h+.078+b/2,-.046,a-.016,b-.017,.004,.001);
      box(iron,0,h+.075,-.048,.068,.006,.012,.002);
      vase(-X+.081,h,0,.83,cream);
      stack(X-.157,h,.09,2,.77,5);
      box(ink,X-.154,h+.059,.09,.14,.018,.042,.006).rotation.y=.18;
    } else {
      vase(-X+.228,h,.012,1.45,cream,true);
      vase(-X+.407,h,.057,.88,walnut);
      stack(X-.28,h,0,3,1.32,5);
      bowl(X-.263,h+.12672,0,.79,ivory);
    }
    return;
  }
  if(key==='bookshelf'){
    const pitch=(h-.46)/4;
    box(walnut,0,.036,0,w-.069,.072,d-.067);
    box(edge,0,(h+.069)/2,-Z+.008,w,h-.069,.016);
    for(const q of sides) box(oak,q*(X-.013),(h+.069)/2,0,.026,h-.069,d,.004);
    box(edge,0,.256,-.016,w-.052,.37,d-.032);
    for(const q of sides){
      box(oak,q*(w-.052)/4,.256,Z-.018,(w-.06)/2,.362,.027);
      ball(brass,q*.036,.298,Z-.006,.009,.009,.006);
    }
    for(let i=0;i<=4;i++) box(oak,0,.446+i*pitch,0,w-.052,.028,d,.004);
    for(let i=0;i<4;i++){
      const y=.46+pitch*i,q=i%2?-1:1;
      let cursor=-X+.037;
      for(let n=0;cursor<X-.314&&n<22;n++){
        const index=(n+5*i),a=.024+.019*(.5+.5*Math.sin(index*14));
        if(cursor+a>X-.309)break;
        const H=.211+.081*(.5+.5*Math.sin(index*32.4));
        const x=(cursor+a/2)*q,z=.109+.024*Math.cos(index*3.79);
        const cover=plain(covers[(index*3+Math.floor(n/3))%8]);
        box(cover,x,y+H/2,z-.096,a,H,.192,.002);
        box(ivory,x,y+H-.0015,z-.099,a-.004,.0034,.18,0);
        box(ivory,x,y+H*.75,z,a*.61,.006,.001,0);
        if(n%3===0)box(brass,x,y+.031,z,a-.002,.004,.001,0);
        cursor+=a+.002;
      }
      const x=q*(X-.176);
      if(i===0||i===2){
        stack(x,y,0,3,.95,i+2);
        bowl(x,y+.0912,0,.81,i===0?cream:ink);
      } else {
        vase(x,y,0,i===1?1.48:1.2,i===1?ivory:cream);
      }
    }
    return;
  }
  if(key==='desk'||key==='dresser'){
    const desk=key==='desk';
    slab(oak,0,h-.019,0,w,.038,d,.031,.005);
    for(const s of sides){
      const x=s*(X-.078);
      for(const t of sides){
        const z=t*(Z-.081);
        rod(edge,[x+s*.036,.006,z+t*.029],[x-s*.022,h-.031,z],.018,.032);
        post(brass,x+s*.036,.009,z+t*.029,.019,.019,.018);
      }
    }
    const ah=desk ? .064 : .128;
    box(edge,0,h-.038-ah/2,-.003,w-.156,ah,d-.167,.006);
    for(const s of sides){
      const x=s*(w-.18)/4,y=h-.038-ah/2;
      box(oak,x,y,Z-.076,(w-.19)/2,ah-.008,.018,.004);
      if(!desk)ball(brass,x,y,Z-.058,.013);
    }
    if(!desk){
      const z=-Z+.039;
      for(const q of sides)rod(brass,[q*.17,h,z],[q*.17,h+.23,z],.009);
      rod(edge,[0,h+.34,z-.022],[0,h+.34,z+.008],.293,.293,g,60);
      const mirror=mat('metal','#dde1de',.06);
      rod(mirror,[0,h+.34,z+.008],[0,h+.34,z+.01],.274,.274,g,60);
      slab(edge,-.25,h+.008,.066,.268,.016,.142,.029,.003);
      for(let j=0;j<3;j++){
        const x=-.331+.081*j,H=[.093,.137,.069][j];
        post([cream,plain('#884e2d',.22),ivory][j],x,h+.016+H*.5,.066,.03,.03,H);
        post(brass,x,h+.028+H,.066,.016,.016,.024);
      }
      vase(.296,h,.03,.88,cream,true);
      return;
    }
    const gray=mat('metal','#b5b6b1',.32);
    const pad=mat('cloth',tint(p.seat,.63),.91);
    slab(pad,0,h+.0015,.047,.667,.003,.322,.027,.0005);
    // Laptop chassis, palm rest, key caps and tilted IPS panel.
    const notebook=group(-.032,h+.003,.051);
    notebook.rotation.y=.045;
    slab(gray,0,.006,0,.355,.012,.236,.011,.002,notebook);
    box(plain('#9c9e9a'),0,.012,.064,.131,.001,.075,.001,notebook);
    box(iron,0,.012,-.044,.31,.002,.113,.001,notebook);
    for(let j=0;j<6;j++)for(let i=0;i<(j===5?9:15);i++){
      const x=(j!==5?i-7:i<5?i-7:i-1)*.0203;
      const spaceBar=j===5&&i===4;
      box(ink,spaceBar?0:x,.014,-.09+j*.0185,spaceBar ? .14 : .017,.002,.015,0,notebook);
    }
    const lid=group(0,.012,-.112,notebook);
    lid.rotation.x=-.254;
    box(gray,0,.114,0,.355,.228,.008,.004,lid);
    box(ink,0,.114,.004,.353,.226,.002,.001,lid);
    const sky=light('Laptop','Laptop display','#dcab81',.18);
    box(sky,0,.116,.005,.337,.207,.001,0,lid);
    mesh(new T.CircleGeometry(.028,32),plain('#cf693c'),.065,.145,.006,lid);
    for(let i=0;i<3;i++){
      const profile=new T.Shape();
      profile.moveTo(-.168,.013);
      for(let t=0;t<=38;t++){
        const u=t/38;
        profile.lineTo(-.168+u*.336,.118-.026*i+.02*Math.sin(6.6*u+i*3.4)+.008*Math.cos(14*u+i*4.2));
      }
      profile.lineTo(.168,.013); profile.closePath();
      mesh(new T.ShapeGeometry(profile),plain(['#b8a18c','#7f8278','#4e605b'][i]),0,0,.0064+.0003*i,lid);
    }
    const x=-w*.345,z=-.145;
    post(iron,x,h+.009,z,.076,.078,.018,32);
    rod(brass,[x,h+.018,z],[x-.081,h+.204,z-.047],.009);
    rod(iron,[x-.081,h+.204,z-.047],[x,h+.398,z],.009);
    ball(brass,x-.081,h+.204,z-.047,.015);
    turned(iron,x,h,z,[[.099,.327],[.098,.342],[.091,.36],[.072,.38],[.04,.395],[.017,.399],[0,.399]]);
    torus(brass,x,h+.328,z,.098,.002);
    post(light('Desk glow','DeskLight','#ffcd8b',1.4),x,h+.333,z,.096,.096,.009,32).name='Desk glow';
    stack(w*.338,h,-.118,3,1,3);
    const mx=w*.349;
    turned(ivory,mx,h,.094,[[0,0],[.029,0],[.037,.006],[.04,.018],[.04,.086],[.036,.086],[.033,.014],[0,.014]]);
    post(plain('#4b2a19'),mx,h+.071,.094,.035,.035,.003);
    torus(ivory,mx+.042,h+.048,.094,.024,.005).rotation.x=0;
    return;
  }
  if(key==='dstool'){
    for(const i of sides)for(const j of sides)
      rod(edge,[i*(X-.027),0,j*(Z-.027)],[i*.097,h-.059,j*.074],.015,.021);
    slab(oak,0,h-.087,0,w-.026,.035,d-.026,.057);
    slab(seat,0,h-.037,0,w,.074,d,.075,.019);
    return;
  }
  if(key==='chair'||key==='dchair'){
    const office=key==='chair';
    const A=office ? .475 : .406;
    const bend=(m,x,y,z,a,b,c,r,bow,tilt,lumbar)=>{
      const obj=box(m,x,y,z,a,b,c,r);
      const geo=obj.geometry,pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        const u=2*pos.getX(i)/a,v=2*pos.getY(i)/b;
        pos.setZ(i,pos.getZ(i)+bow*u*u-tilt*v+lumbar*Math.cos((v+.21)*2.67));
      }
      geo.computeVertexNormals(); return obj;
    };
    if(office){
      for(let i=0;i<5;i++){
        const u=i*PI*.4-PI/2, x=.25*Math.cos(u),z=.25*Math.sin(u);
        rod(iron,[0,.151,0],[x,.081,z],.028,.015);
        post(iron,x,.067,z,.011,.013,.035);
        for(const s of sides){
          const wheel=post(ink,x+s*.012,.029,z,.029,.029,.019);
          wheel.rotation.z=PI/2;
        }
      }
      post(ink,0,.192,0,.041,.04,.169);
      post(brass,0,.337,0,.022,.022,.134);
      box(ink,0,.383,0,.252,.049,.307,.017);
      box(ink,0,.416,.018,.466,.049,.45,.021);
      slab(seat,0,.47,.018,A,.089,.462,.064,.034);
      for(const q of sides){
        const x=q*.259;
        rod(iron,[q*.156,.4,0],[x,.428,0],.014);
        rod(iron,[x,.428,0],[x,.664,-.039],.014);
        box(ink,x,.667,-.037,.062,.033,.245,.014);
      }
      rod(ink,[0,.387,-.069],[0,.398,-.21],.022);
      rod(ink,[0,.398,-.21],[0,.765,-.294],.024);
      bend(ink,0,.79,-.243,A,.576,.042,.02,.089,.052,.03);
      bend(seat,0,.79,-.214,A-.015,.566,.049,.021,.089,.052,.03);
      for(const q of sides)rod(iron,[q*.063,1.026,-.289],[q*.063,1.135,-.293],.01);
      bend(seat,0,h-.064,-.261,.32,.128,.071,.033,.036,.009,0);
    }else{
      for(const i of sides)for(const j of sides){
        rod(edge,[i*(X-.022),0,j*(Z-.023)],[i*.146,.426,j*.138],.015,.022);
      }
      slab(oak,0,.414,.005,A,.04,d-.02,.086,.008);
      slab(seat,0,.452,.005,A-.017,.048,d-.04,.093,.015);
      for(const q of sides)rod(oak,[q*.147,.413,-.144],[q*.178,h-.045,-.118],.017,.014);
      bend(oak,0,h-.061,-.177,w-.005,.122,.035,.016,.087,.009,0);
    }
    return;
  }
  if(key==='table4'||key==='coffee'){
    const dining=key==='table4', H=h-.043;
    for(const q of sides){
      const x=q*w*.27,r=d*(dining ? .16 : .25);
      post(walnut,x,.018,0,r*.92,r*.92,.036,32);
      post(edge,x,H/2+.014,0,r*.88,r,H-.028,36);
      for(let i=0;i<28;i++){
        const a=i*PI/14,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
        rod(oak,[x+dx,.03,dz],[x+dx*.88,H,dz*.88],.011,.01,g,7);
      }
    }
    slab(dining?oak:cream,0,h-.0215,0,w,.043,d,d*(dining ? .22 : .48),.009);
    if(dining){
      vase(0,h,0,1.04,cream,true);
      for(const i of sides)for(const j of sides){
        const x=i*w*.237,z=j*.213;
        post(ivory,x,h+.008,z,.114,.093,.016,32);
        torus(cream,x,h+.016,z,.11,.003);
        bowl(x,h+.016,z,.674,ivory);
        slab(mat('cloth',p.rug,.82),x+j*.167,h+.004,z,.071,.008,.189,.01,.002);
        rod(brass,[x+j*.17,h+.011,z-.074],[x+j*.17,h+.011,z+.074],.003,.004);
        ball(brass,x+j*.17,h+.012,z-j*.073,.012,.004,.021);
      }
    }else{
      stack(-w*.189,h,.011,2,1.11,7);
      bowl(w*.205,h,-.028,.87,walnut);
      for(let i=0;i<3;i++) ball(plain(i===2?'#ac652c':'#b98b39'),w*.205+.038*Math.cos(2.1*i),h+.055,-.028+.036*Math.sin(2.1*i),.032,.034,.032);
    }
    return;
  }
  if(key==='plant'){
    turned(cream,0,0,0,[[0,0],[.107,0],[.112,.009],[.117,.022],[.123,.053],[.136,.179],[.136,.235],
      [.133,.248],[.127,.25],[.121,.247],[.12,.201],[0,.194]],g,44);
    post(plain('#413128'),0,.215,0,.12,.117,.02,36);
    const bark=plain('#635038',.92);
    for(let j=0;j<3;j++){
      const a=j*PI*.667, H=h-.0925-j*.149;
      let last=[.017*Math.cos(a),.212,.017*Math.sin(a)];
      for(let i=0;i<12;i++){
        const t=(i+1)/12, x=.058*Math.cos(a+.45*Math.sin(8*t))*t, z=.055*Math.sin(a+.6*Math.sin(t*7))*t;
        const point=[x,.212+(H-.212)*t,z];
        rod(bark,last,point,.009-.006*t,.0086-.006*t,g,8);
        if(i>2){
          const theta=a+i*2.399, span=.033+.011*Math.sin(i);
          const end=[x+span*Math.cos(theta),point[1]+.022,z+span*Math.sin(theta)];
          rod(bark,point,end,.0025,.0013,g,6);
          for(let t=0;t<2;t++){
            const n=j*25+i*2+t, angle=theta+(t ? .48 : -.5);
            const length=.097+.01*Math.sin(n*8.44);
            leaf(end,angle,length,i===11 ? .044 : .022+.047*Math.cos(n*.67),.032,n);
          }
        }
        last=point;
      }
    }
  }
}
