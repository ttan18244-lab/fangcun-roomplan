import {zipSync,strToU8} from 'fflate';
function command(pose,size,samples){
  const lines=[
    '@echo off','setlocal','cd /d "%~dp0"',
    'set "ROOMPLAN_SKY=%~dp0skies.hdr"',
    'set "ROOMPLAN_DEVICE=CPU"',
    'set "BLENDER_USER_RESOURCES=%~dp0cache"',
    'set "APP="',
    'for /d %%G in ("%ProgramFiles%\\Blender Foundation\\Blender *") do if exist "%%~fG\\blender.exe" set "APP=%%~fG\\blender.exe"',
    'if not defined APP for %%G in (blender.exe) do set "APP=%%~$PATH:G"',
    'if not defined APP (echo Blender 5.x was not found. Please install Blender or add it to PATH. & pause & exit /b 1)',
    'if not exist "room.glb" (echo Please extract all files before running this script. & pause & exit /b 1)',
    'set "IMG=RoomPlan-'+size+'-%RANDOM%-%RANDOM%.jpg"',
    'echo Rendering room with Blender Cycles. Keep this window open until the image is saved.',
    '"%APP%" --background -t 6 --factory-startup --python-exit-code 1 -P "studio.py" -- "room.glb" "%IMG%" '+size+' '+samples+' "'+pose+'"',
    'if errorlevel 1 (echo Render failed. See the Blender message above. & pause & exit /b 1)',
    'echo Image saved as %IMG%','pause','endlocal'
  ];return lines.join('\r\n')+'\r\n'
}
export async function renderKit(eng,glb){
  const {x,y,z,angle,tilt,fov}=eng;
  const pose=[x,y,z,x+3.5*Math.sin(angle)*Math.cos(tilt),y+3.5*Math.sin(tilt),z-3.5*Math.cos(angle)*Math.cos(tilt),fov].map(n=>Number(n).toFixed(5)).join(',');
  const info='方寸 RoomPlan · 日光渲染包\r\n\r\n请先解压整个文件夹。需要已安装 Blender 5.x 的 Windows 电脑。\r\n双击 preview.cmd 先生成 1920 × 1080 预览，确认构图后双击 render-4K.cmd。图片保存在同目录。渲染可能需要几分钟到几十分钟。\r\n按导出前的室内机位渲染。鸟瞰时沿用上一个室内机位，光线统一为日光。渲染会自动修正轻微的镜头倾斜。\r\n\r\nroom.glb 可在 Blender 中单独导入。木纹、地板、布面和天空素材来自 Poly Haven，采用 CC0 授权。\r\nhttps://polyhaven.com/a/wood_table_001\r\nhttps://polyhaven.com/a/wood_floor\r\nhttps://polyhaven.com/a/fabric_pattern_07\r\nhttps://polyhaven.com/a/green_point_park';
  const files={
    'room.glb':new Uint8Array(await glb.arrayBuffer()),
    'skies.hdr':new Uint8Array(await (await fetch(window.MAPS.skies)).arrayBuffer()),
    'studio.py':strToU8(window.MAPS.render),
    'render-4K.cmd':strToU8(command(pose,3840,10)),
    'preview.cmd':strToU8(command(pose,1920,6)),
    '使用说明.txt':strToU8('\ufeff'+info)
  };
  return new Blob([zipSync(files,{level:0})],{type:'application/zip'})
}
