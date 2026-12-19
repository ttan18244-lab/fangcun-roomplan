import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {soft} from './soft.js';

// Bed coordinates in metres. The slide travels outwards in +/- X. Drawer
// centres stay in the same order from the head end to the foot on both sides.
export function kidsBed(g,w,d,h,kit,sign=1){
  const {p,mat}=kit, X=w/2, Z=d/2, pitch=(d-.12)/3;
  const mix=(a,b,k)=>'#'+new T.Color(a).lerp(new T.Color(b),k).getHexString();
  const clay='#bc704e', cream='#f4ead5', mustard='#d7a256', blue='#668691';
  const sage=mix('#93ad92',p.accent,.17), dark='#44372e';
  const wood=mat('wood',p.wood,.48), lightWood=mat('wood',mix(p.wood,cream,.44),.52);
  const edge=mat('wood',mix(p.wood,'#593824',.69),.59);
  const solid=color=>mat('plain',color,.65);
  const wool=color=>mat('cloth',color,.94);
  const shadow=solid('#392f27');
  const group=(parent,x,y,z,name='')=>{
    const o=new T.Group();o.name=name;o.position.set(x,y,z);parent.add(o);return o;
  };
  function put(parent,geo,m,x,y,z){
    const obj=new T.Mesh(geo,m);
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function box(parent,m,x,y,z,a,b,c,r=.002){
    const geo=r?new RoundedBoxGeometry(a,b,c,r>.013?2:1,Math.min(r,.48*Math.min(a,b,c))):new T.BoxGeometry(a,b,c);
    return put(parent,geo,m,x,y,z);
  }
  function ball(parent,m,x,y,z,rx,ry,rz,n=16){
    const o=put(parent,new T.SphereGeometry(1,n,Math.max(8,Math.round(n*.66))),m,x,y,z);
    o.scale.set(rx,ry,rz);return o;
  }
  function disk(parent,m,x,y,z,r,b){
    return put(parent,new T.CylinderGeometry(r,r,b,24),m,x,y,z);
  }
  // Reuse RoomPlan's quilt, piping and pillow surfaces, with the support
  // heights adjusted to a taller storage plinth. No old bed frame is retained.
  const bedH=Math.max(.574,h), mattressTop=bedH-.084, deck=.318;
  const fabric=group(g,0,0,0,'Cotton_Bedding');
  soft(fabric,'bedKids',w,d,bedH,{mat,p:{...p,
    soft:mix(p.soft,cream,.68), accent:sage
  }});
  for(const o of [...fabric.children]){
    if(['内收床脚','床架底沿','实木床围'].includes(o.name))o.removeFromParent();
    if(o.name==='床头板'){
      const head=bedH+.33;
      o.position.y=(head+deck)/2;o.scale.y=(head-deck)/(head-.15);
    }
    if(o.name==='床垫与床笠'){
      o.position.y=(mattressTop+deck)/2;
      o.scale.y=(mattressTop-deck)/(mattressTop-.26);
    }
    // Keep a single full-size pillow, leaving the little rabbit a seat.
    if(o.name==='织物靠枕'&&o.position.z>-Z+.38)o.removeFromParent();
  }

  // Flush end panels, deep inset toe kick and two fixed partitions.
  box(g,edge,0,.020,0,w-.074,.040,d-.076,.004);
  box(g,wood,0,.303,0,w,.030,d,.008);
  for(const j of [-1,1])box(g,wood,0,.164,j*(Z-.030),w,.248,.060,.006);
  box(g,wood,-sign*(X-.012),.164,0,.024,.248,d-.12);
  box(g,edge,sign*(X-.538),.164,0,.024,.248,d-.12);
  for(const j of [-1,1])box(g,edge,0,.164,j*pitch*.5,w-.060,.248,.017);
  // A real finger cutout and a recessed dark back leave the fronts handle-free.
  function front(parent){
    const L=pitch*.5-.0045, B=.044, H=.283, r=.009;
    const outline=new T.Shape();
    outline.moveTo(-L+r,B);outline.lineTo(L-r,B);outline.quadraticCurveTo(L,B,L,B+r);
    outline.lineTo(L,H-r);outline.quadraticCurveTo(L,H,L-r,H);outline.lineTo(.085,H);
    outline.bezierCurveTo(.063,H,.073,H-.030,.044,H-.030);
    outline.lineTo(-.044,H-.030);
    outline.bezierCurveTo(-.073,H-.030,-.063,H,-.085,H);
    outline.lineTo(-L+r,H);outline.quadraticCurveTo(-L,H,-L,H-r);
    outline.lineTo(-L,B+r);outline.quadraticCurveTo(-L,B,-L+r,B);outline.closePath();
    const panel=new T.ExtrudeGeometry(outline,{depth:.016,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2,curveSegments:6});
    panel.rotateY(Math.PI/2);
    put(parent,panel,wood,X-.0185,0,0);
    box(parent,shadow,X-.055,.262,0,.004,.047,.185);
  }
  // Drawer contents use the inner face as the depth reference. All contents
  // clear the partitions and top panel, even while the drawer is sliding.
  function linen(tray){
    const colors=[sage,cream,clay,blue,cream,mustard];
    for(let z=0;z<2;z++)for(let i=0;i<3;i++){
      const y=.095+i*.050, shade=colors[3*z+i];
      const garment=group(tray,-.222+i*.003,y,(z-.5)*.243);
      garment.rotation.y=(i-1)*.024;
      box(garment,wool(shade),0,0,0,.316,.050,.227,.022);
      box(garment,wool(mix(shade,dark,.18)),.154,-.001,0,.010,.004,.201,.0015);
      if(i===2)for(const a of [.083,.093]){
        box(garment,wool(cream),a,.025,0,.004,.0015,.201,.0005);
      }
    }
  }
  function books(tray){
    const paper=solid(cream);
    for(let k=0;k<2;k++)for(let i=0;i<5;i++){
      const book=group(tray,-.222+.006*Math.sin(i),.082+i*.024,(k-.5)*.244);
      book.rotation.y=.046*Math.sin(i+2*k);
      const cover=solid([clay,sage,blue,mustard,clay,cream][(i+k*4)%6]);
      box(book,paper,0,0,0,.286,.018,.193);
      box(book,cover,-.146,0,0,.008,.024,.207);
      for(const j of [-1,1])box(book,cover,.001,j*.0105,0,.294,.003,.207,.001);
      if(i===4){
        disk(book,solid(k?cream:mustard),-.026,.0126,0,.064,.001);
        for(let j=0;j<2;j++)box(book,solid(cream),.072+j*.014,.0126,0,.005,.001,.112-j*.037,0);
      }
    }
  }
  function blocks(tray){
    const colors=[wood,solid(clay),solid(mustard),solid(sage),solid(blue),solid(cream)];
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      const x=-.369+.071*j,z=-.169+i*.085;
      box(tray,colors[(2*i+j)%6],x,.102,z,.064,.064,.078,.005);
      if((i+j)%4!==0)box(tray,colors[(3*i-j+10)%6],x,.164,z,.064,.060,.078,.005);
    }
    // A pair of tiny wooden vehicles with axles, windows and wheels.
    for(let i=0;i<2;i++){
      const car=group(tray,-.104,.070,(i-.5)*.234);
      const paint=colors[i?1:4];
      box(car,paint,0,.048,0,.085,.052,.174,.017);
      box(car,paint,0,.093,-.016,.081,.058,.098,.022);
      for(let j of [-1,1]){
        box(car,solid(cream),j*.040,.091,-.016,.004,.031,.066,.002);
        for(let k of [-1,1]){
          disk(car,edge,j*.05,.029,k*.054,.029,.018).rotation.z=Math.PI/2;
          disk(car,lightWood,j*.059,.029,k*.054,.011,.004).rotation.z=Math.PI/2;
        }
      }
    }
  }
  const drawers=[];
  for(let i=0;i<3;i++){
    const drawer=group(g,0,0,(i-1)*pitch,'Drawer_'+(i+1));
    const inside=group(drawer,0,0,0);
    if(sign<0)inside.rotation.y=Math.PI;
    front(inside);
    const tray=group(inside,X,0,0);
    box(tray,lightWood,-.266,.063,0,.490,.014,pitch-.042);
    box(tray,lightWood,-.504,.149,0,.014,.158,pitch-.042);
    for(const j of [-1,1]){
      box(tray,lightWood,-.259,.149,j*(pitch*.5-.028),.476,.158,.014);
      box(tray,edge,-.263,.102,j*(pitch*.5-.018),.471,.027,.006);
    }
    [linen,books,blocks][i](tray);
    drawers.push(drawer);
  }

  // A floppy-eared linen rabbit wearing a clay-coloured knitted vest.
  const toy=group(g,-sign*w*.165,bedH,-Z+.792,'Linen_Rabbit');
  toy.rotation.y=sign*.54;
  const fur=wool('#e1c39d'), bib=wool(clay), lining=wool('#d99982');
  ball(toy,bib,0,.089,0,.082,.095,.069,20);
  ball(toy,fur,0,.208,-.012,.093,.085,.080,24);
  ball(toy,wool(cream),0,.188,.058,.046,.031,.022);
  ball(toy,wool(dark),0,.197,.079,.011,.007,.006,12);
  for(const side of [-1,1]){
    ball(toy,fur,side*.053,.033,.056,.039,.034,.059).rotation.y=side*.18;
    ball(toy,fur,side*.079,.100,.032,.026,.056,.032).rotation.x=-.43;
    const ear=group(toy,side*.036,.259,-.022);
    ear.rotation.z=-side*(side>0?.29:.48);ear.rotation.x=side>0?-.08:.17;
    ball(ear,fur,0,.068,0,.029,.084,.020);
    ball(ear,lining,0,.072,.011,.017,.062,.011);
    ball(toy,solid(dark),side*.036,.221,.061,.006,.007,.005,12);
  }
  for(const y of [.073,.102])ball(toy,lightWood,0,y,.069,.007,.007,.003,10);
  return drawers;
}
