function showSuite(){
  S.room={name:'原木主卧',type:'bedroom',w:4.8,d:4,h:2.85};
  S.openings=[{id:'o1',type:'door',wall:'s',pos:.82,width:.9},{id:'o2',type:'window',wall:'w',pos:1.72,width:2.4}];
  S.furniture=[
    ['bed15',1.35,.07,'n',1.8],['night',.79,.10,'n'],['night',3.26,.10,'n'],
    ['wardrobe',4.14,.14,'e',2],['rug',1.45,1.76,'n'],['plant',.23,2.49,'w'],
    ['dresser',3.66,3.49,'s'],['dstool',3.93,3.10,'n']
  ].map(([key,x,y,wall,w])=>({id:nid(),key,x,y,wall,rot:['w','e'].includes(wall)?90:0,...(w?{w}:{})}));
  S.woodTone=1;S.fabricTone=1;S.variant=0;setStyle('japan');S.layoutSig=roomSig();
}
function studioDoc(){
  return {r:{...S.room},openings:S.openings.map(o=>{
    if(o.type!=='door')return {...o};
    const zone=doorSwingRect(o),block=S.furniture.find(i=>i.key!=='rug'&&intersects(zone,rectOf(i),.001));
    return {...o,zone:{...zone,blocked:!!block,reason:block?FURN[block.key].name:''}};
  }),p:curFurnPalette(),floor:curFloor(),wall:curWall(),pattern:matCanvas,
    items:S.furniture.map(i=>{
      const r=rectOf(i),f=FURN[i.key];
      return {key:i.key,id:i.id,x:r.x+r.w/2,z:r.y+r.d/2,side:modelSide(i),w:itemW(i),h:f.h,d:f.d,rw:r.w,rd:r.d,sign:kidsSign(i),spaces:kidsSpaces(i)}
    })};
}
showSuite();const masterDoc=studioDoc();setupKids();histInit('初始方案');renderBuild();
const baseSuite=docSig();
