'use strict';

const { app, BrowserWindow, protocol, net, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const scheme = 'boyberry';
const host = 'game';
const homeUrl = scheme+'://'+host+'/index.html';
const fileTypes = new Set(['.html','.js','.css','.mp3','.png','.ico']);
const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self'",
  "connect-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"
].join('; ');
protocol.registerSchemesAsPrivileged([{scheme,privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
// Named independently of the executable or version to keep the same profile.
app.setPath('userData',path.join(app.getPath('appData'),'Escapa del Boyberry'));

function localPath(request,root) {
  try {
    const url=new URL(request.url);
    if(request.method!=='GET'||url.protocol!==scheme+':'||url.host!==host)return null;
    const relative=decodeURIComponent(url.pathname).replace(/^\//,'');
    if(!relative||relative.includes('\\')||relative.split('/').some(part=>!part||part==='.'||part==='..'))return null;
    if(!fileTypes.has(path.extname(relative)))return null;
    if(relative.includes('/')&&!/^(music|vendor)\//.test(relative))return null;
    const resolved=path.resolve(root,relative);
    return resolved.startsWith(root+path.sep)?resolved:null;
  }catch{return null;}
}

function newWindow(){
  const win=new BrowserWindow({
    width:1280,height:800,minWidth:480,minHeight:520,
    backgroundColor:'#0b120e', title:'Escapa del Boyberry',
    icon:path.join(app.isPackaged?process.resourcesPath:path.join(app.getAppPath(),'build'),'icon.png'),
    autoHideMenuBar:true, show:false,
    webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}
  });
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.on('will-redirect',event=>event.preventDefault());
  win.webContents.on('before-input-event',(event,input)=>{
    if(input.type==='keyDown'&&input.key==='F11'){
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    }
  });
  win.once('ready-to-show',()=>win.show());
  return win.loadURL(homeUrl);
}

if(!app.requestSingleInstanceLock())app.quit();
else {
  app.on('second-instance',()=>{
    const [win]=BrowserWindow.getAllWindows();
    if(win){if(win.isMinimized())win.restore();win.focus();}
  });
  app.whenReady().then(async()=>{
    session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
    session.defaultSession.setPermissionCheckHandler(()=>false);
    const root=app.getAppPath();
    protocol.handle(scheme,async request=>{
      const file=localPath(request,root);
      if(!file)return new Response('Recurso inexistente',{status:404});
      try{
        const stat=await fs.stat(file);
        if(!stat.isFile())return new Response('Recurso inexistente',{status:404});
        const resource=await net.fetch(pathToFileURL(file).href,{headers:request.headers});
        const headers=new Headers(resource.headers);
        if(path.extname(file)==='.html')headers.set('Content-Security-Policy',policy);
        return new Response(resource.body,{status:resource.status,statusText:resource.statusText,headers});
      }catch{return new Response('Recurso inexistente',{status:404});}
    });
    await newWindow();
    app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)newWindow();});
  }).catch(error=>{console.error(error);app.exit(1);});
  app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
}
