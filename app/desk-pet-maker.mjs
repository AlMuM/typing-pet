// Desk-pet template maker (desk-pet-maker.html). Edits one template at a
// time as plain JSON with its pictures inside as data URLs, rebuilds the
// preview pet on every change, saves templates in this browser (IndexedDB)
// and exports/imports them as one .json file.
import {createDeskPet} from './desk-pet.mjs';
import {createDemo} from './desk-pet-demo.mjs';
import {listSaved,putSaved,deleteSaved} from './template-store.mjs';
import {BUILTIN_PETS,EVENTS,TEMPLATE_FORMAT,TEMPLATE_VERSION,DEFAULT_LAYOUT,parseTemplate,keyLabel} from './desk-pet-template.mjs';

const $=id=>document.getElementById(id);
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node};
const canvas=document.querySelector('.pet'),stage=document.querySelector('.stage');
// The template being edited, and the saved one it came from (if any).
let draft=null,savedId=null;
const status=text=>{$('maker-status').textContent=text};

// --- Pictures ---
const readFile=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)});
const decode=src=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('图片打不开'));img.src=src});
// Big pictures are scaled down to 768 px tall and stored as WebP, so a
// template with a dozen faces stays a few MB.
const MAX_HEIGHT=768;
async function shrink(src){
 const img=await decode(src);
 if(img.naturalHeight<=MAX_HEIGHT&&src.length<1.5e6&&/^data:image\/(?:png|webp);/.test(src))return src;
 const k=Math.min(1,MAX_HEIGHT/img.naturalHeight),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 return c.toDataURL('image/webp',.92);
}
const blobToData=blob=>readFile(blob);

// --- Starting points ---
async function builtinDraft(id){
 const base=new URL('./desk-pet/'+id+'/',location.href);
 const raw=JSON.parse(await (await fetch(new URL('pet.json',base))).text());
 if(raw.faces)for(const [name,file] of Object.entries(raw.faces))raw.faces[name]=await blobToData(await (await fetch(new URL(file,base))).blob());
 delete raw.id;return raw;
}
async function fillStart(){
 const saved=(await listSaved().catch(()=>[])).sort((a,b)=>b.updatedAt-a.updatedAt);
 const select=$('maker-start'),current=select.value;
 select.replaceChildren(
  el('optgroup',{label:'默认'},...BUILTIN_PETS.map(p=>el('option',{value:'builtin:'+p.id,textContent:p.name}))),
  ...(saved.length?[el('optgroup',{label:'我的模板'},...saved.map(r=>el('option',{value:'saved:'+r.id,textContent:r.name})))]:[]));
 if([...select.options].some(o=>o.value===current))select.value=current;
}
async function open(value){
 status('正在打开……');
 try{
  if(value.startsWith('builtin:')){draft=await builtinDraft(value.slice(8));savedId=null}
  else{const id=value.slice(6),record=(await listSaved()).find(r=>r.id===id);if(!record)throw new Error('找不到这个模板');draft=structuredClone(record.template);savedId=id}
  renderForm();rebuild();status('');
 }catch(error){status('打开失败：'+error.message)}
}

// --- The form ---
const faceNames=()=>Object.keys(draft.faces||{});
const faceSelect=(id,value,onchange)=>{const s=el('select',{id},...faceNames().map(n=>el('option',{value:n,textContent:n})));s.value=faceNames().includes(value)?value:'idle';s.onchange=()=>{onchange(s.value);changed()};return s};
function renderForm(){
 $('maker-name').value=draft.name||'';
 draft.colors??={};
 $('maker-tint').value=draft.colors.tint||'#2f56a8';$('maker-paw').value=draft.colors.paw||'#ffffff';
 const figure=draft.kind!=='shu';
 $('maker-figure').hidden=!figure;$('maker-shu-note').hidden=figure;
 $('maker-delete').disabled=!savedId;
 if(!figure)return;
 draft.events??={};draft.keys??=[];draft.effects??={};draft.effects.sleep??={type:'zzz'};draft.layout??=structuredClone(DEFAULT_LAYOUT);
 renderFaces();renderEvents();renderKeys();renderSleep();renderLayout();
}
function renderFaces(){
 $('maker-faces').replaceChildren(...faceNames().map(name=>{
  const file=el('input',{type:'file',id:'face-file-'+name,accept:'image/png,image/webp,image/jpeg',className:'sr-only'});
  file.onchange=async()=>{if(!file.files[0])return;try{draft.faces[name]=await shrink(await readFile(file.files[0]));renderFaces();changed()}catch(e){status(e.message)}};
  const remove=el('button',{type:'button',id:'face-remove-'+name,textContent:'删除',disabled:name==='idle',title:name==='idle'?'idle 是必须的':''});
  remove.onclick=()=>{delete draft.faces[name];
   for(const [k,v] of Object.entries(draft.events))if(v===name)delete draft.events[k];
   draft.keys=draft.keys.filter(b=>b.face!==name);if(draft.effects.sleep.picture===name)delete draft.effects.sleep.picture;
   renderForm();changed()};
  return el('li',{},el('img',{src:draft.faces[name],alt:name}),el('span',{className:'face-name',textContent:name,title:name}),
   el('span',{className:'row'},el('label',{className:'button',htmlFor:file.id,textContent:'替换'}),file,remove));
 }));
}
function renderEvents(){
 const parsed=tryParse();
 $('maker-events').replaceChildren(...EVENTS.flatMap(e=>[el('label',{htmlFor:'event-'+e.id,textContent:e.label}),
  faceSelect('event-'+e.id,draft.events[e.id]??parsed?.events?.[e.id],v=>{draft.events[e.id]=v})]));
}
function renderKeys(){
 $('maker-keys').replaceChildren(...draft.keys.map((binding,i)=>{
  const key=el('input',{id:'key-'+i,value:binding.key.includes('+')||binding.key.length>1?keyLabel(binding.key):binding.key.toUpperCase(),placeholder:'比如 Ctrl+S',maxLength:40,'aria-label':'按键'});
  key.oninput=()=>{binding.key=key.value;changed()};
  const remove=el('button',{type:'button',id:'key-remove-'+i,textContent:'删除'});remove.onclick=()=>{draft.keys.splice(i,1);renderKeys();changed()};
  const face=faceSelect('key-face-'+i,binding.face,v=>{binding.face=v});face.setAttribute('aria-label','换成');
  return el('li',{className:'row'},key,el('span',{textContent:'换成'}),face,remove);
 }));
}
function renderSleep(){
 const sleep=draft.effects.sleep;
 for(const r of document.querySelectorAll('input[name=sleep]'))r.checked=r.value===sleep.type;
 const dream=faceSelect('maker-dream',sleep.picture,v=>{sleep.picture=v});dream.disabled=sleep.type!=='dream';$('maker-dream').replaceWith(dream);
 if(sleep.type==='dream'&&!sleep.picture)sleep.picture=dream.value;
 $('maker-sparkles').checked=draft.effects.sparkles!==false;
}
const SLIDERS=[
 ['scale','大小',.3,6,.05],['x','左右',1000,2300,5],['top','上下',-900,900,5],['desk','桌沿压到第几行',0,512,1],['pawSize','爪子大小',40,140,1],
 ['paws.L.0','左爪 左右',700,2500,5],['paws.L.1','左爪 上下',400,1100,5],['paws.R.0','右爪 左右',700,2500,5],['paws.R.1','右爪 上下',400,1100,5]];
const getPath=(o,path)=>path.split('.').reduce((v,k)=>v?.[k],o);
function setPath(o,path,value){const keys=path.split('.'),last=keys.pop();keys.reduce((v,k)=>v[k]??={},o)[last]=value}
function renderLayout(){
 $('maker-layout').replaceChildren(...SLIDERS.flatMap(([path,label,min,max,step])=>{
  const id='layout-'+path.replaceAll('.','-'),value=getPath(draft.layout,path)??getPath(DEFAULT_LAYOUT,path);
  const input=el('input',{type:'range',id,min,max,step,value}),out=el('output',{htmlFor:id,textContent:String(value)});
  input.oninput=()=>{setPath(draft.layout,path,Number(input.value));out.textContent=input.value;changed()};
  return [el('label',{htmlFor:id,textContent:label}),el('span',{className:'row'},input,out)];
 }));
}

$('maker-name').oninput=()=>{draft.name=$('maker-name').value;changed()};
$('maker-tint').oninput=()=>{draft.colors.tint=$('maker-tint').value;changed()};
$('maker-paw').oninput=()=>{draft.colors.paw=$('maker-paw').value;changed()};
for(const r of document.querySelectorAll('input[name=sleep]'))r.onchange=()=>{draft.effects.sleep.type=r.value;renderSleep();changed()};
$('maker-sparkles').onchange=()=>{draft.effects.sparkles=$('maker-sparkles').checked;changed()};
$('maker-add-key').onclick=()=>{draft.keys.push({key:'Ctrl+S',face:faceNames().find(n=>n!=='idle')||'idle'});renderKeys();changed();$('key-'+(draft.keys.length-1)).focus()};
$('maker-new-file').onchange=async()=>{
 const file=$('maker-new-file').files[0],name=$('maker-new-face').value.trim().toLowerCase();$('maker-new-file').value='';
 if(!file)return;
 if(!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(name)){status('先给新差分图起个名字：小写字母、数字、- 和 _');$('maker-new-face').focus();return}
 const replacing=Boolean(draft.faces[name]);
 try{draft.faces[name]=await shrink(await readFile(file));$('maker-new-face').value='';renderForm();changed();status((replacing?'已替换 ':'已添加 ')+name)}catch(e){status(e.message)}
};
$('maker-open').onclick=()=>open($('maker-start').value);
// In the app, the template on screen can become the desk pet (saved first).
if(window.typingPet){$('maker-use').hidden=false;$('maker-use').onclick=async()=>{await $('maker-save').onclick();if(savedId)window.typingPet.use('saved:'+savedId)}}
$('maker-delete').onclick=async()=>{if(!savedId)return;await deleteSaved(savedId);status('已删除「'+draft.name+'」');savedId=null;$('maker-delete').disabled=true;await fillStart()};
$('maker').onsubmit=e=>e.preventDefault();

function tryParse(){try{return parseTemplate(draft)}catch{return null}}
$('maker-save').onclick=async()=>{
 let template;try{template=parseTemplate(draft)}catch(e){showError(e.message);return}
 const id=savedId||'custom-'+Date.now().toString(36);
 try{await putSaved({id,name:template.name,template:structuredClone(draft),updatedAt:Date.now()});savedId=id;$('maker-delete').disabled=false;await fillStart();$('maker-start').value='saved:'+id;status('已保存到本机：'+template.name)}
 catch(e){status('保存失败：'+e.message)}
};
$('maker-export').onclick=()=>{
 let template;try{template=parseTemplate(draft)}catch(e){showError(e.message);return}
 const url=URL.createObjectURL(new Blob([JSON.stringify({...draft,format:TEMPLATE_FORMAT,version:TEMPLATE_VERSION})],{type:'application/json'}));
 const a=el('a',{href:url,download:template.name.replace(/[\\/:*?"<>|]/g,'_')+'.desk-pet.json'});document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1e4);status('已导出');
};
$('maker-import').onchange=async()=>{
 const file=$('maker-import').files[0];$('maker-import').value='';if(!file)return;
 try{const text=await file.text();parseTemplate(text);draft=JSON.parse(text);savedId=null;renderForm();rebuild();status('已导入「'+draft.name+'」，保存后才会留在本机')}
 catch(e){status('导入失败：'+e.message)}
};

// --- Preview ---
let demo=null,building=0,timer=null;
function showError(message){$('maker-error').textContent=message;$('maker-error').hidden=!message}
function changed(){clearTimeout(timer);timer=setTimeout(rebuild,180)}
async function rebuild(){
 const token=++building;
 let template;try{template=parseTemplate(draft);showError('')}catch(e){showError(e.message);return}
 stage.style.setProperty('--kc-tint',template.colors.tint);
 try{
  const pet=await createDeskPet(canvas,{template,templateBase:location.href,sleepMs:2400});
  if(token!==building)return;
  if(demo)demo.setPet(pet);else demo=createDemo(pet,document.querySelector('.kc'));
 }catch(e){if(token===building)showError('预览失败：'+e.message)}
}
let start=null;
function tick(now){if(demo){start??=now;demo.draw((now-start)%demo.length)}requestAnimationFrame(tick)}
requestAnimationFrame(tick);

await fillStart();$('maker-start').value='builtin:priestess';await open('builtin:priestess');
document.body.dataset.ready='true';
