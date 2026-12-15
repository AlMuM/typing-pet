// The keycast chips beside the pet: the newest key or click holds the top
// slot, the ones it replaced slide down and fade. Typed letters join the
// current word; a repeated shortcut counts up. Driven by render(now) only.
import {newsIn,slideAside,fadeAway} from './keycast-motion.mjs';

const KEEP=3,VISIBLE_MS=2600,JOIN_MS=1200,TEXT_LIMIT=12;
// item: {kind:'text',text} | {kind:'combo'|'mouse',keys:[...]}
export function createChips(list){
 let shown=[];
 function push(item,time){
  const last=shown.at(-1),fresh=last&&time-last.at<JOIN_MS;
  if(item.kind==='text'&&fresh&&last.kind==='text'){last.text=(last.text+item.text).slice(-TEXT_LIMIT);last.at=time;return}
  if(item.kind!=='text'&&fresh&&last.kind===item.kind&&last.keys.join('+')===item.keys.join('+')){last.count=Math.min(99,(last.count||1)+1);last.at=time;return}
  shown=[...shown,{...item,at:time,born:time,count:1}].slice(-KEEP);
 }
 function render(now){
  shown=shown.filter(e=>now-e.at<VISIBLE_MS&&e.born<=now);
  if(!list)return;
  list.replaceChildren(...shown.map(e=>{const li=document.createElement('li');li.dataset.kind=e.kind;
   const cap=text=>{const k=document.createElement('kbd');k.textContent=text;return k};
   if(e.kind==='text')li.append(cap(e.text));
   else e.keys.forEach((key,i)=>{if(i){const p=document.createElement('span');p.className='plus';p.textContent='+';li.append(p)}li.append(cap(key))});
   if(e.count>1){const c=document.createElement('span');c.className='count';c.textContent='×'+e.count;li.append(c)}
   return li}));
  // Rebuilt every frame, so each chip's motion is set to its age by hand.
  const rows=[...list.children],last=rows.at(-1);
  rows.forEach((li,i)=>{const e=shown[i];
   if(li===last){newsIn(li,1,{from:now-e.born,freeze:true});return}
   fadeAway(li,{from:now-shown[i+1].born,freeze:true});
   slideAside(li,-(last.offsetHeight+6),{from:now-shown.at(-1).born,freeze:true});
  });
 }
 return {push,render,clear(){shown=[]}};
}
