// The pet window: loads the chosen template, feeds it the real keyboard and
// mouse from the main process, and draws the keycast beside her.
import {createDeskPet} from './desk-pet.mjs';
import {parseTemplate} from './desk-pet-template.mjs';
import {createChips} from './keycast-chips.mjs';
import {listSaved,getSaved,onSavedChange} from './template-store.mjs';

const bridge=window.typingPet;
const canvas=document.querySelector('.pet'),list=document.querySelector('.kc'),error=document.querySelector('.pet-error');
const chips=createChips(list);
let settings={pet:'builtin:priestess',keycast:true},pet=null,loaded=null,token=0,side='L';

async function load(id){
 const mine=++token;
 try{
  let next;
  if(id.startsWith('saved:')){
   const record=await getSaved(id.slice(6));if(!record)throw new Error('找不到这个模板');
   const template=parseTemplate(record.template);document.body.style.setProperty('--kc-tint',template.colors.tint);
   next=await createDeskPet(canvas,{template,templateBase:location.href});
  }else{
   const base=new URL('./desk-pet/'+encodeURIComponent(id.slice(8))+'/',location.href).href;
   const template=parseTemplate(await (await fetch(base+'pet.json')).text());document.body.style.setProperty('--kc-tint',template.colors.tint);
   next=await createDeskPet(canvas,{template,templateBase:base});
  }
  if(mine!==token)return;
  pet=next;loaded=id;error.hidden=true;
 }catch(e){if(mine===token){error.textContent='桌宠加载失败：'+e.message;error.hidden=false}}
}
async function report(){try{bridge?.reportTemplates((await listSaved()).map(r=>({id:r.id,name:r.name})))}catch{}}
function apply(value){
 settings=value;list.hidden=!settings.keycast;if(!settings.keycast)chips.clear();
 if(settings.pet!==loaded)load(settings.pet);
}

bridge?.onInput(value=>{
 const time=performance.now();if(!pet)return;
 if(value.kind==='mod')pet.light(value.mod,time);
 else if(value.kind==='key'){side=side==='L'?'R':'L';pet.press(side,time,value.key,value.mods)}
 else if(value.kind==='click')pet.click(time,value.button);
 else if(value.kind==='move')pet.pointer(value.x,value.y,time);
 if(value.cast&&settings.keycast)chips.push(value.cast,time);
});
bridge?.onSettings(apply);
// A template saved in the maker: refresh the tray list, and redraw her if
// it is the one on screen.
onSavedChange(()=>{report();if(settings.pet.startsWith('saved:')){loaded=null;load(settings.pet)}});

function tick(){const now=performance.now();chips.render(now);pet?.frame(now);requestAnimationFrame(tick)}
apply(bridge?await bridge.getSettings():settings);report();requestAnimationFrame(tick);

// Right-click opens the same menu as the tray icon. On Windows the drag area
// sends this to the main process directly; this covers the other systems.
document.addEventListener('contextmenu',e=>{e.preventDefault();window.typingPet?.openMenu?.()});
