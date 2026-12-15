// Desk-pet templates: what a character behind the desk looks like and which
// face she pulls for what. A template is plain JSON (pet.json beside its
// pictures, or one exported file with the pictures inside as data URLs), so
// people can make their own in desk-pet-maker.html. This module only reads
// and checks templates; desk-pet.mjs draws them.
export const TEMPLATE_FORMAT='catgirlfriend-desk-pet';
export const TEMPLATE_VERSION=1;
// The ones that ship. Each is desk-pet/<id>/pet.json.
export const BUILTIN_PETS=[
 {id:'shu',name:'小龙泡泡'},
 {id:'priestess',name:'猫猫普瑞赛思'},
 // 苹果乐 is hidden for now: the redraw has too much detail to read as a cartoon.
 // Its files stay in desk-pet/apple-le/ and still load by hand.
];
// What she can react to, and the face each one shows by default. The order
// is the order the maker lists them in.
export const EVENTS=[
 {id:'idle',label:'平时',face:'idle'},
 {id:'blink',label:'眨眼',face:'sleep'},
 {id:'typing',label:'打字中',face:'focus'},
 {id:'fast',label:'打字很快',face:'starry'},
 {id:'drowsy',label:'快睡着',face:'lookup'},
 {id:'sleep',label:'睡着',face:'sleep'},
 {id:'wake',label:'被吵醒',face:'sulky',ms:1300},
 {id:'click',label:'鼠标左键',face:'wink',ms:450},
 {id:'rightClick',label:'鼠标右键',face:'puzzled',ms:900},
 {id:'backspace',label:'退格 / 删除',face:'cry',ms:900},
 {id:'shortcut',label:'Ctrl 快捷键',face:'smug',ms:1000},
];
// How long a face set by a key binding stays up.
export const KEY_REACT_MS=900;
export const SLEEP_TYPES=['zzz','dream','none'];
// Where a figure sits when the template does not say (scene units; see VIEW
// in desk-pet.mjs). These are Priestess's.
export const DEFAULT_LAYOUT={x:1660,top:-180,scale:2.6,desk:430,pawSize:96,paws:{L:[1090,770],R:[2250,880]}};
const LIMITS={x:[600,2600],top:[-1200,1200],scale:[.2,12],desk:[0,512],pawSize:[40,140],pawX:[600,2600],pawY:[300,1200]};
export const MAX_PICTURE_CHARS=6*1024*1024,MAX_TEMPLATE_CHARS=24*1024*1024,MAX_FACES=40,MAX_KEYS=30;

const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const COLOR=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const FACE_NAME=/^[a-z0-9][a-z0-9_-]{0,31}$/;
const FILE_NAME=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}\.(?:webp|png|jpe?g)$/;
const DATA_URL=/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/;
const MODS=['ctrl','alt','shift'];
const fail=message=>{throw new Error(message)};
function number(v,[min,max],fallback,label){
 if(v===undefined)return fallback;
 if(typeof v!=='number'||!Number.isFinite(v))fail(label+'必须是数字');
 return Math.min(max,Math.max(min,v));
}
function point(v,fallback,label){
 if(v===undefined)return [...fallback];
 if(!Array.isArray(v)||v.length!==2)fail(label+'格式无效');
 return [number(v[0],LIMITS.pawX,fallback[0],label),number(v[1],LIMITS.pawY,fallback[1],label)];
}
// A picture is a file beside pet.json, or a data URL inside the template.
export function checkPicture(v,label='图片'){
 if(typeof v!=='string')fail(label+'格式无效');
 if(v.startsWith('data:')){if(v.length>MAX_PICTURE_CHARS)fail(label+'太大（单张最多约 4.5 MB）');if(!DATA_URL.test(v))fail(label+'只支持 PNG、WebP、JPEG');return v}
 if(!FILE_NAME.test(v))fail(label+'的文件名无效');
 return v;
}
// "Ctrl+S", "ctrl + s" and "s+ctrl" all become "ctrl+s".
export function normalizeKey(v){
 if(typeof v!=='string'||!v.trim()||v.length>40)fail('按键格式无效');
 const parts=v.toLowerCase().split('+').map(s=>s.trim()).filter(Boolean).map(s=>s==='control'?'ctrl':s==='del'?'delete':s);
 const mods=MODS.filter(m=>parts.includes(m)),rest=parts.filter(p=>!MODS.includes(p));
 if(rest.length!==1)fail('按键「'+v+'」要有一个主键，比如 Ctrl+S');
 const key=rest[0]==='space'?' ':rest[0];
 if(!/^(?:[a-z0-9`\-=[\];',./\\ ]|enter|tab|backspace|delete|escape|f(?:[1-9]|1[0-2]))$/.test(key))fail('不认识按键「'+v+'」');
 return [...mods,key].join('+');
}
export function keyLabel(key){return key.split('+').map(p=>p===' '?'Space':p.length===1?p.toUpperCase():p[0].toUpperCase()+p.slice(1)).join('+')}

// Reads a template and fills in everything it leaves out. Throws an Error
// with a message for people when something is wrong.
export function parseTemplate(raw){
 if(typeof raw==='string'){if(raw.length>MAX_TEMPLATE_CHARS)fail('模板文件太大');try{raw=JSON.parse(raw)}catch{fail('模板不是有效的 JSON')}}
 if(!object(raw))fail('模板格式无效');
 if(raw.format!==TEMPLATE_FORMAT)fail('这不是桌宠模板文件');
 if(raw.version!==TEMPLATE_VERSION)fail('模板版本不支持');
 const name=typeof raw.name==='string'&&raw.name.trim()?raw.name.trim().slice(0,40):fail('模板要有名字');
 const kind=raw.kind===undefined?'figure':['figure','shu'].includes(raw.kind)?raw.kind:fail('模板类型不支持');
 const colors={tint:'#2f56a8',paw:kind==='shu'?'#f3d54d':'#ffffff'};
 if(raw.colors!==undefined){
  if(!object(raw.colors))fail('颜色格式无效');
  for(const key of ['tint','paw'])if(raw.colors[key]!==undefined){if(!COLOR.test(raw.colors[key]))fail('颜色要写成 #RRGGBB');colors[key]=raw.colors[key].toLowerCase()}
 }
 const out={format:TEMPLATE_FORMAT,version:TEMPLATE_VERSION,name,kind,colors};
 if(typeof raw.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(raw.id))out.id=raw.id;
 // Shu is drawn from her own sprites; only her colours can change.
 if(kind==='shu')return out;

 const l=object(raw.layout)?raw.layout:raw.layout===undefined?{}:fail('位置格式无效');
 const paws=object(l.paws)?l.paws:{};
 out.layout={x:number(l.x,LIMITS.x,DEFAULT_LAYOUT.x,'左右位置'),top:number(l.top,LIMITS.top,DEFAULT_LAYOUT.top,'上下位置'),
  scale:number(l.scale,LIMITS.scale,DEFAULT_LAYOUT.scale,'大小'),desk:number(l.desk,LIMITS.desk,DEFAULT_LAYOUT.desk,'桌沿高度'),
  pawSize:number(l.pawSize,LIMITS.pawSize,DEFAULT_LAYOUT.pawSize,'爪子大小'),
  paws:{L:point(paws.L,DEFAULT_LAYOUT.paws.L,'左爪位置'),R:point(paws.R,DEFAULT_LAYOUT.paws.R,'右爪位置')}};

 if(!object(raw.faces))fail('模板要有差分图');
 const entries=Object.entries(raw.faces);
 if(entries.length>MAX_FACES)fail('差分图最多 '+MAX_FACES+' 张');
 let size=0;out.faces={};
 for(const [face,picture] of entries){
  if(!FACE_NAME.test(face))fail('差分图名「'+face+'」只能用小写字母、数字、- 和 _');
  out.faces[face]=checkPicture(picture,'差分图「'+face+'」');size+=picture.length;
 }
 if(size>MAX_TEMPLATE_CHARS)fail('图片加起来太大');
 if(!out.faces.idle)fail('至少要有一张 idle（平时）差分图');
 const has=face=>typeof face==='string'&&Object.hasOwn(out.faces,face);

 // Each event names a face; one that is missing falls back to her default
 // for it, then to idle.
 const events=object(raw.events)?raw.events:{};
 out.events=Object.fromEntries(EVENTS.map(e=>[e.id,has(events[e.id])?events[e.id]:has(e.face)?e.face:'idle']));

 out.keys=[];
 if(raw.keys!==undefined){
  if(!Array.isArray(raw.keys)||raw.keys.length>MAX_KEYS)fail('按键绑定最多 '+MAX_KEYS+' 条');
  const seen=new Set();
  for(const binding of raw.keys){
   if(!object(binding))fail('按键绑定格式无效');
   const key=normalizeKey(binding.key);
   if(!has(binding.face))fail('按键「'+keyLabel(key)+'」用的差分图不存在');
   if(seen.has(key))fail('按键「'+keyLabel(key)+'」绑定了两次');
   seen.add(key);out.keys.push({key,face:binding.face});
  }
 }

 const effects=object(raw.effects)?raw.effects:{},sleep=object(effects.sleep)?effects.sleep:{};
 const type=SLEEP_TYPES.includes(sleep.type)?sleep.type:'zzz';
 out.effects={sparkles:effects.sparkles!==false,sleep:{type}};
 if(type==='dream'){if(!has(sleep.picture))fail('做梦要选一张差分图放进梦里');out.effects.sleep.picture=sleep.picture}
 return out;
}

// The face for a key press, from the template's key bindings. mods are the
// modifiers held with it.
export function faceForKey(template,key,mods=[]){
 if(!template?.keys?.length||key==null)return null;
 let name;try{name=normalizeKey([...mods,String(key)===' '?'space':String(key)].join('+'))}catch{return null}
 return template.keys.find(binding=>binding.key===name)?.face??null;
}
