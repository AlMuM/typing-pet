// 打字桌宠: a small always-on-top desk pet whose paws follow your real
// keyboard and mouse. A tray icon picks the character, the size and the
// keycast; the template maker makes new characters.
const {app,BrowserWindow,Tray,Menu,ipcMain,screen,protocol,net,nativeImage,shell,systemPreferences}=require('electron');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {describeKey,describeClick,pointerOn}=require('./input-core.cjs');
const {createSettings,SIZES}=require('./settings.cjs');

const APP_DIR=path.join(__dirname,'app');
const BASE={width:560,height:380};
const BUILTINS=[{id:'builtin:shu',name:'小龙泡泡'},{id:'builtin:priestess',name:'猫猫普瑞赛思'},{id:'builtin:apple-le',name:'苹果乐（效果待完善）'}];
const MIME={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};

// Pages load from app://pet/ so they can fetch their own files and share one
// IndexedDB (the saved templates) between the pet and the maker.
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);

if(!app.requestSingleInstanceLock()){app.quit()}
let settings,pet=null,maker=null,tray=null,hook=null,saved=[],quitting=false;

function serve(){
 protocol.handle('app',async request=>{
  const url=new URL(request.url);
  const file=path.normalize(path.join(APP_DIR,decodeURIComponent(url.pathname)));
  if(url.host!=='pet'||!file.startsWith(APP_DIR+path.sep))return new Response('Not found',{status:404});
  const res=await net.fetch(pathToFileURL(file).href).catch(()=>null);
  if(!res?.ok)return new Response('Not found',{status:404});
  return new Response(res.body,{headers:{'content-type':MIME[path.extname(file)]||'application/octet-stream'}});
 });
}
const secure=win=>{
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
};
const prefs={preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true};

function petSize(){const s=settings.get().size;return {width:Math.round(BASE.width*s),height:Math.round(BASE.height*s)}}
function createPet(){
 const {width,height}=petSize(),area=screen.getPrimaryDisplay().workArea,pos=settings.get().position;
 const inside=pos&&screen.getAllDisplays().some(d=>pos.x>=d.workArea.x-width/2&&pos.y>=d.workArea.y-height/2&&pos.x<d.workArea.x+d.workArea.width-width/2&&pos.y<d.workArea.y+d.workArea.height-height/2);
 pet=new BrowserWindow({width,height,x:inside?pos.x:area.x+area.width-width-24,y:inside?pos.y:area.y+area.height-height,
  transparent:true,frame:false,resizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false,
  backgroundColor:'#00000000',title:'打字桌宠',webPreferences:prefs});
 secure(pet);
 pet.setAlwaysOnTop(true,process.platform==='win32'?'screen-saver':'floating');
 pet.loadURL('app://pet/pet.html');
 pet.on('moved',()=>{const [x,y]=pet.getPosition();settings.set({position:{x,y}})});
 pet.on('close',e=>{if(!quitting){e.preventDefault();pet.hide()}});
 // The whole window is a drag area, so on Windows a right-click there is a
 // system menu request; show ours instead.
 pet.on('system-context-menu',e=>{e.preventDefault();popupMenu()});
 applyLock();
}
function applyLock(){if(pet&&!pet.isDestroyed())pet.setIgnoreMouseEvents(settings.get().locked,{forward:true})}
function sendSettings(){if(pet&&!pet.isDestroyed())pet.webContents.send('pet:settings',settings.get())}
function update(patch){
 const before=settings.get(),now=settings.set(patch);
 if(before.size!==now.size&&pet){const {width,height}=petSize();pet.setBounds({...pet.getBounds(),width,height})}
 if(before.locked!==now.locked)applyLock();
 sendSettings();buildMenu();
}

function openMaker(){
 if(maker&&!maker.isDestroyed()){maker.show();maker.focus();return}
 maker=new BrowserWindow({width:1240,height:860,minWidth:420,minHeight:500,title:'打字桌宠 · 模板',autoHideMenuBar:true,webPreferences:prefs});
 secure(maker);maker.loadURL('app://pet/desk-pet-maker.html');
 maker.on('closed',()=>{maker=null});
}

// Global keyboard and mouse. Events go straight to the pet window and are
// dropped there once drawn; nothing is logged or saved.
let lastMove=0;
function sendInput(value){if(pet&&!pet.isDestroyed()&&pet.isVisible())pet.webContents.send('pet:input',value)}
function startHook(){
 if(process.platform==='darwin'&&!systemPreferences.isTrustedAccessibilityClient(true))return false;
 try{
  hook=require('uiohook-napi').uIOhook;
  hook.on('keydown',e=>{const v=describeKey(e,{typed:settings.get().typed});if(v)sendInput(v)});
  hook.on('mousedown',e=>{const v=describeClick(e);if(v)sendInput(v)});
  hook.on('mousemove',e=>{const now=Date.now();if(now-lastMove<33)return;lastMove=now;
   const point=screen.getCursorScreenPoint(),bounds=screen.getDisplayNearestPoint(point).bounds;sendInput({kind:'move',...pointerOn(point,bounds)})});
  hook.start();return true;
 }catch(error){console.error('input hook failed',error);return false}
}

// The same menu opens from the tray icon and from a right-click on the pet.
function menuTemplate(){
 const s=settings.get();
 const radio=(list)=>list.map(p=>({label:p.name,type:'radio',checked:s.pet===p.id,click:()=>update({pet:p.id})}));
return [
  {label:'角色',submenu:[...radio(BUILTINS),...(saved.length?[{type:'separator'},...radio(saved)]:[])]},
  {label:'编辑模板…',click:openMaker},
  {type:'separator'},
  {label:'大小',submenu:SIZES.map((size,i)=>({label:['小','中','大'][i],type:'radio',checked:s.size===size,click:()=>update({size})}))},
  {label:'显示按键提示',type:'checkbox',checked:s.keycast,click:item=>update({keycast:item.checked})},
  {label:'按键提示里显示打出的字',type:'checkbox',checked:s.typed,enabled:s.keycast,click:item=>update({typed:item.checked}),toolTip:'会显示你打的每个字，包括密码'},
  {label:'锁定位置（鼠标可穿透）',type:'checkbox',checked:s.locked,click:item=>update({locked:item.checked})},
  {label:'开机启动',type:'checkbox',checked:app.getLoginItemSettings(loginQuery()).openAtLogin,click:item=>{app.setLoginItemSettings({...loginQuery(),openAtLogin:item.checked});buildMenu()}},
  {type:'separator'},
  {label:'显示桌宠',click:()=>pet?.showInactive()},
  {label:'退出',click:()=>{quitting=true;app.quit()}},
 ];
}
function buildMenu(){if(tray)tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()))}
function popupMenu(){if(pet&&!pet.isDestroyed())Menu.buildFromTemplate(menuTemplate()).popup({window:pet})}
// Start with the computer, unless the user turns it off. The portable build
// runs from a temporary copy, so point Windows at the .exe the user kept.
const loginQuery=()=>process.env.PORTABLE_EXECUTABLE_FILE?{path:process.env.PORTABLE_EXECUTABLE_FILE}:{};
function enableLoginItem(){
 if(!app.isPackaged)return;
 const exe=process.env.PORTABLE_EXECUTABLE_FILE;
 app.setLoginItemSettings(exe?{openAtLogin:true,path:exe}:{openAtLogin:true});
}

ipcMain.on('pet:menu',event=>{if(event.sender===pet?.webContents)popupMenu()});
ipcMain.handle('pet:get-settings',event=>{if(event.sender!==pet?.webContents)throw Error('Invalid sender');return settings.get()});
// The pet window reports the saved templates so the tray can list them.
ipcMain.on('pet:templates',(event,list)=>{
 if(event.sender!==pet?.webContents||!Array.isArray(list))return;
 saved=list.slice(0,100).filter(t=>typeof t?.id==='string'&&/^[a-z0-9_-]{1,64}$/.test(t.id)&&typeof t.name==='string').map(t=>({id:'saved:'+t.id,name:t.name.slice(0,40)}));
 if(![...BUILTINS,...saved].some(t=>t.id===settings.get().pet))update({pet:'builtin:priestess'});else buildMenu();
});
// The maker's 用作桌宠 button.
ipcMain.on('pet:use',(event,id)=>{if(event.sender!==maker?.webContents||typeof id!=='string')return;update({pet:id});pet?.showInactive()});

app.on('second-instance',()=>{pet?.showInactive();openMaker()});
app.on('before-quit',()=>{quitting=true;try{hook?.stop()}catch{}});
app.on('window-all-closed',e=>e.preventDefault());
app.whenReady().then(()=>{
 settings=createSettings(app.getPath('userData'));
 if(settings.isNew)enableLoginItem();
 serve();createPet();
 const icon=nativeImage.createFromPath(path.join(__dirname,'build','tray.png'));
 tray=new Tray(icon);tray.setToolTip('打字桌宠');tray.on('click',()=>pet?.isVisible()?pet.hide():pet?.showInactive());
 buildMenu();
 if(!startHook()&&process.platform==='darwin')shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility');
});
