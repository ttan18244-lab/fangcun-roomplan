// Run beside original.html. No server is needed to open the built website.
const fs=require('node:fs'),esbuild=require('esbuild');
process.chdir(__dirname);
const read=path=>fs.readFileSync(path,'utf8');
const data=path=>'data:'+(path.endsWith('.hdr')?'application/octet-stream':'image/jpeg')+
  ';base64,'+fs.readFileSync(path).toString('base64');
const head=read('original.html').replace(/<link rel="stylesheet" href="https:[^>]+>/,'')
  .replace('方寸 RoomPlan · 房间布局方案生成器','方寸 RoomPlan · 空间设计工作室');
let html=head.split('(function init(){')[0]+read('src/start.js')+'\n</script>\n';
const maps={};
for(const file of ['oak.jpg','floor.jpg','cloth.jpg','skies.hdr']){
  maps[file.split('.')[0]]=data('maps/'+file);
}
maps.render=read('cycles/studio.py');
if(fs.existsSync('cycles/master.jpg'))maps.hero=data('cycles/master.jpg');
if(fs.existsSync('cycles/detail.jpg'))maps.detail=data('cycles/detail.jpg');
if(fs.existsSync('cycles/child.jpg'))maps.childHero=data('cycles/child.jpg');
if(fs.existsSync('cycles/open.jpg'))maps.childOpen=data('cycles/open.jpg');
const deps='node_modules/';
html=html.replace('</head>',()=>'<script type="text/plain" id="licences">'+
  read(deps+'three/LICENSE')+'\n'+read(deps+'fflate/LICENSE')+
  '\nPoly Haven CC0: wood_table_001, wood_floor, fabric_pattern_07, green_point_park. https://polyhaven.com/license</script></head>');
const code=esbuild.buildSync({absWorkingDir:__dirname,entryPoints:['src/app.js'],
  bundle:true,write:false,format:'iife',target:'es2020',minify:true,legalComments:'inline'}).outputFiles[0].text;
html=require('./patch.cjs')(html,read);
html=require('./atelier.cjs')(html,read);
if(!html.includes('window.atelierUpdate?.();')||!html.includes('function lookIsMobile(){return true;'))throw Error('Layout hook missing');
html=html.replace(/src="(assets\/[^"]+\.jpg)"/g,(_,file)=>'src="'+data(file)+'"');
if(!html.includes('candidate={x:r2(nx)')||!html.includes('id="view-studio"')||
   html.includes('src="assets/')||html.includes('<link rel="stylesheet" href="http'))throw Error('Build validation failed');
const output='index.html';
const page=Buffer.from(html+'<script>window.MAPS='+JSON.stringify(maps)+';\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script></body></html>');
if(process.argv.includes('--check')){
  if(!fs.readFileSync(output).equals(page))throw Error('index.html differs from the build. Run npm run build and review the result.');
}else{
  fs.writeFileSync(output,page);
}
console.log(output,page.length,'bytes, SHA-256',require('node:crypto').createHash('sha256').update(page).digest('hex'));

