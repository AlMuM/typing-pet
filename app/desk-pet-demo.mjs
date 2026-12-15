// The scripted demo that drives a desk pet in the preview and the template
// maker: a seeded typing rhythm (words, a fast burst, shortcuts, mouse clicks,
// a rest long enough to doze, then a key that wakes her) plus the keycast
// chips beside her. Driven by draw(now) only, so a recorder can step time.
import {createChips} from './keycast-chips.mjs';

export function demoScript(){
 const script=[];let t=500,seed=7;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const LEFT=new Set('qwertasdfgzxcvb');
 const type=(text,gap=150)=>{for(const ch of text){script.push({t,kind:'key',side:LEFT.has(ch)?'L':'R',text:ch});t+=gap+rand()*60}t+=250};
 const combo=keys=>{script.push({t,kind:'key',side:'L',combo:keys});t+=380};
 // Moving the mouse along a loop for ms, clicking at the given fractions
 // (negative for a right click).
 const mouse=(ms,clicks=[])=>{const t0=t;for(let k=0;k<=ms;k+=40){const f=k/ms;script.push({t:t0+k,kind:'move',x:Math.sin(f*Math.PI*2)*.9,y:Math.sin(f*Math.PI*4)*.7})}
  for(const f of clicks){const right=f<0;script.push({t:t0+ms*Math.abs(f),kind:'click',button:right?'right':'left',combo:[right?'右键':'左键']})};script.sort((a,b)=>a.t-b.t);t=t0+ms+200};
 type('hello');type('world');type('quickbrownfox',70);combo(['Ctrl','S']);mouse(2200,[.35,-.7]);type('okk',150);combo(['Backspace']);mouse(900,[.5]);
 t+=3600;type('hi');t+=800;
 return {script,length:t};
}

// list: the <ol// list: the <ol> the keycast chips go in, or null for none.
export function createDemo(pet,list=null){
 const {script,length}=demoScript();
 const chips=createChips(list);
 let next=0;
 function events(now){
  if(now<(script[next-1]?.t??0)){next=0;chips.clear()}
  while(next<script.length&&script[next].t<=now){const e=script[next++];
   if(e.kind==='move'){pet.pointer(e.x,e.y,e.t);continue}
   if(e.kind==='click')pet.click(e.t,e.button);else if(e.combo){e.combo.slice(0,-1).forEach(k=>pet.light(k,e.t));pet.press(e.side,e.t,e.combo.at(-1))}else pet.press(e.side,e.t,e.text);
   chips.push(e.text!=null?{kind:'text',text:e.text}:{kind:e.kind==='click'?'mouse':'combo',keys:e.combo},e.t);
  }
 }
 return {script,length,
  draw(now){events(now);chips.render(now);pet.frame(now)},
  // Swap in another pet (the maker rebuilds her on every edit); the script
  // replays from the start of the current pass.
  setPet(value){pet=value;next=0;chips.clear()}};
}
