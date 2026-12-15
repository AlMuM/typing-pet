import {EVENTS,KEY_REACT_MS,parseTemplate,faceForKey} from './desk-pet-template.mjs';
// Desk pet, plan 2: Shu's round form sits behind a desk at the bottom of the
// screen. Each key press slaps a paw on the keyboard in front of her, a mouse
// click slaps the mouse. Art is a set of separate sprites (desk-pet/shu/);
// this file only decides where each one goes and when.
//
// Everything is driven by frame(now), never by timers, so a recorder can step
// a fixed clock.

// Sprite sizes are in scene units: the 2720x1530 canvas the art was drawn on.
// The files themselves are stored at half that size.
const SPRITES={
 body:{w:1517,h:1118},face_lazy:{w:761,h:373},face_sleepy:{w:656,h:338},face_happy:{w:803,h:449},
 leaf:{w:795,h:535},zzz:{w:574,h:463},sparkles:{w:527,h:589},keycaps:{w:673,h:579},
 keyboard:{w:1510,h:605},mouse:{w:246,h:197},fin:{w:356,h:399},
};
// Where the faces sit on the body, in the body sprite's own units.
const FACES={lazy:{x:107,y:375},sleepy:{x:140,y:334},happy:{x:41,y:354}};
const BODY={x:1043,y:256,s:.8};
// Her tail fin is a separate piece that wags about where it joins her tail.
const FIN={x:1161,y:605,pivot:[1245,870]};
// Springs for the follow-through: sway leans her top toward the paw that
// slapped and lets it wobble back; squash presses her down a little.
const SPRING={sway:{k:150,c:9},squash:{k:260,c:13},fin:{k:60,c:5}};
// How much of the sway reaches a height in her body (sprite units): none at
// the desk, all of it at the top of her crest.
const sway=y=>Math.max(0,Math.min(1,(900-y)/800))**1.4;
// Paws are drawn, not sprites: round yellow balls that float beside her, like
// mitts with no arms. Each pose is a point in scene units; a slap swings the
// ball from its resting spot to the target, stretching on the way and
// squashing flat against the keys.
const PAW_R=96,LINE=17;
// The desk edge: a straight line in scene units, y = DESK.y0 + DESK.k*x (its
// top), DESK.w thick. Desk and edge are drawn in code; the keyboard is a
// sprite pushed up against the edge, scaled down, its top edge drawn along
// the desk edge as in the original art.
const DESK={y0:656.8,k:.1737,w:19};
const deskY=x=>DESK.y0+DESK.k*x;
// The keyboard sprite came from (979,917) on the art canvas; its top edge
// ran from x=1385 to x=2480 along the desk edge. KEYBOARD.x is where that
// edge now starts; scale shrinks it.
const KEYBOARD={src:[979,917],edge:[1385,2480],x:1290,s:.72};
const onKeyboard=(x,y)=>[KEYBOARD.x+(x-KEYBOARD.edge[0])*KEYBOARD.s,deskY(KEYBOARD.x)+DESK.w/2+(y-deskY(KEYBOARD.edge[0])-DESK.w/2)*KEYBOARD.s];
const PAWS={
 L:{up:[1035,735],keys:onKeyboard(1640,1090)},
 R:{up:[1880,850],keys:onKeyboard(2180,1190)},
};
const INK='#0b0b0b',TIP='#f3d54d';
const DOWN_MS=45,HOLD_MS=70,UP_MS=90;
const ease=t=>t*t*(3-2*t);
function envelope(dt){
 if(dt<0||dt>DOWN_MS+HOLD_MS+UP_MS)return 0;
 if(dt<DOWN_MS)return ease(dt/DOWN_MS);
 if(dt<DOWN_MS+HOLD_MS)return 1;
 return 1-ease((dt-DOWN_MS-HOLD_MS)/UP_MS);
}
// Where the little keycap burst pops, just beside each landing paw.
const HITS={L:{keys:onKeyboard(1830,1150)},R:{keys:onKeyboard(2390,1260)}};
// The mouse moves with the real one, inside a small pad: its home is the
// centre, RANGE how far it slides each way. She faces the user and is
// right-handed, so her right paw, on the left of the screen, rides on top
// of it while the mouse is in use.
const MOUSE={home:[647,815],range:[60,22],grip:[150,-14]};
const HAND='L';
// The part of the scene the window shows.
export const VIEW={x:560,y:40,w:2060,h:1250};
const SLAP_MS=DOWN_MS+HOLD_MS;

// Keys on the keyboard art. keys.json lists each keycap's outline in the
// keyboard sprite's own pixels, and its rows, each left to right on screen.
// The keyboard faces her: row 0 (space bar) is nearest her, and her left is
// on the right of the screen. A key the user presses lights the cap where it
// sits on her keyboard, and the paw on that side slaps it.
const ROW_KEYS={1:'zxcvbnm,./',2:"asdfghjkl;'",3:'qwertyuiop[]',4:'`1234567890-='};
const NAMED={' ':[0,3],space:[0,3],ctrl:[0,5],control:[0,5],alt:[0,4],option:[0,4],meta:[0,2],cmd:[0,2],win:[0,2],
 shift:[1,-1],enter:[2,0],return:[2,0],capslock:[2,-1],tab:[3,-1],backspace:[4,0],delete:[4,0]};
function capFor(keys,key){
 if(key==null)return null;
 const name=String(key).toLowerCase(),rows=keys.rows;
 if(NAMED[name]){const [r,i]=NAMED[name];return rows[r].at(i)}
 for(const [r,letters] of Object.entries(ROW_KEYS)){
  const j=letters.indexOf(name);if(j<0||name.length!==1)continue;
  // The wide keys at each end of a row are modifiers; letters use the middle,
  // mirrored, because her left is the user's left.
  const middle=rows[r].slice(1,-1).reverse();
  return middle[Math.round(j*(middle.length-1)/Math.max(1,letters.length-1))];
 }
 return null;
}
const KEY_LIT_MS=260;

// Codex pets (the pet.json + spritesheet.webp skins people share for the
// Codex desktop app) can stand in for Shu: the sheet is 8 columns by 9 rows
// of 192x208 cells, one animation per row, frame counts fixed by the format.
const CODEX_CELL=[192,208];
const CODEX_ROWS={idle:[0,6],waving:[3,4],jumping:[4,5],failed:[5,8],waiting:[6,6],running:[7,6],review:[8,6]};
// How each pet sits behind the desk. x is the middle of her cell and top its
// top edge, both in scene units; s scales a sheet pixel to scene units. desk
// is the row of the cell the desk edge cuts at, so her lean grows from there
// up. Each mood names a row: work plays while keys are coming in, happy once
// when she is pleased, sleep holds one frame of its row. paws are where her
// paws float at rest, beside her rather than beside Shu. Apple Le works
// from her idle row: the others wave her own round hands about, which next
// to the floating paws reads as four hands; her jumping row is squashed
// out of shape, so she is pleased with sparkles only. Her own hands are erased from
// the sheet (scripts/prepare_apple_le.py) for the same reason.
export const CODEX_PETS={
 priestess:{x:1660,top:110,s:7,desk:118,paw:'#f3f1f6',tint:'#6a55a3',
  moods:{idle:'idle',work:'review',happy:'waving',sleep:['failed',4]},paws:{L:[1240,760],R:[2080,880]}},
 'apple-le':{x:1660,top:236,s:4.3,desk:164,paw:'#fffaf2',pawR:62,dream:'bun',tint:'#c8352a',
  moods:{idle:'idle',work:'idle',happy:'idle',sleep:['failed',4]},paws:{L:[1260,830],R:[2070,905]}},
};
// A pet with no entry of its own gets these.
const CODEX_DEFAULT={x:1660,top:200,s:5.4,desk:130,paw:'#fffaf2',tint:'#2f56a8',
 moods:{idle:'idle',work:'review',happy:'jumping',sleep:['failed',0]},paws:{L:[1180,760],R:[2140,880]}};

// Whole-figure pets come from templates (desk-pet-template.mjs): one picture
// per face, all drawn on the same page in the same pose, so swapping the
// picture changes only her face. The three that ship are desk-pet/<id>/pet.json;
// people make their own in desk-pet-maker.html. Priestess the cat-eared rice
// ball's pictures were drawn one by one and the hair moved between them, so
// every face was cut out and laid on the idle picture's body and hair.
// A template's layout: x is the middle of the page and top its top edge in
// scene units; scale is scene units per page pixel, the page being 512
// pixels tall whatever the pictures' own size; desk is the page row the desk
// edge cuts at.
const PAGE=512;

function picture(src,name){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('missing '+name));img.src=src})}
const load=(base,name)=>picture(base+name+'.webp',name);
// Loads desk-pet/<id>/pet.json (or any folder holding one) as a template.
export async function loadTemplate(base){
 const res=await fetch(new URL('pet.json',base));if(!res.ok)throw new Error('missing pet.json');
 return parseTemplate(await res.text());
}

export async function createDeskPet(canvas,{base=new URL('./desk-pet/shu/',import.meta.url).href,sleepMs=15000,fastPerSecond=6,happyMs=1200,tint='#2f56a8',codex=null,figure=null,template=null,templateBase=null}={}){
 // template: a parsed template (parseTemplate), its pictures relative to
 // templateBase unless they are data URLs. figure: {base}, a folder holding
 // pet.json, as a shorthand for loading one.
 if(figure&&!template){template=await loadTemplate(figure.base);templateBase=figure.base}
 let fig=null,pawColor=null;
 if(template){
  tint=template.colors.tint;pawColor=template.colors.paw;
  if(template.kind==='figure'){
   const {layout}=template;
   fig={...layout,s:layout.scale,pawR:layout.pawSize,events:template.events,effects:template.effects,template};
   fig.images=Object.fromEntries(await Promise.all(Object.entries(template.faces).map(async([name,file])=>[name,await picture(new URL(file,templateBase||location.href).href,name)])));
  }
 }
 // codex: {base, id}, the folder holding a Codex pet's spritesheet.webp.
 let pet=null;
 if(codex){
  pet={...CODEX_DEFAULT,...CODEX_PETS[codex.id]};tint=pet.tint;
  pet.sheet=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('missing spritesheet for '+codex.id));img.src=codex.base+'spritesheet.webp'});
 }
 const skin=pet||fig;
 const paws=skin?{L:{...PAWS.L,up:skin.paws.L},R:{...PAWS.R,up:skin.paws.R}}:PAWS;
 const inkPaw=pawColor||(skin?skin.paw:TIP);
 // A pet can ask for smaller paws (pawR); the outline thins with them.
 const pawR=skin?.pawR||PAW_R,pawLine=LINE*Math.sqrt(pawR/PAW_R);
 const keys=await fetch(base+'keys.json').then(r=>r.json());
 const images=Object.fromEntries(await Promise.all(Object.keys(SPRITES).map(async name=>[name,await load(base,name)])));
 const ctx=canvas.getContext('2d');
 const state={L:{at:-1e9,target:'keys',keyAt:-1e9,rest:null},R:{at:-1e9,target:'keys',keyAt:-1e9,rest:null},last:null,presses:[],happyUntil:-1e9,hits:[],mouseAt:-1e9,
  pointer:{x:0,y:0,at:-1e9},mouse:{x:0,y:0},react:{face:null,until:-1e9},mods:{ctrl:-1e9,alt:-1e9,shift:-1e9}};
 // A face that answers one thing she saw (an event in EVENTS: a wink for a
 // click, tears for Backspace, ...), or the face a key binding names.
 const REACT_MS=Object.fromEntries(EVENTS.filter(e=>e.ms).map(e=>[e.id,e.ms]));
 const react=(event,time)=>{if(fig)state.react={face:fig.events[event],until:time+REACT_MS[event]}};
 const reactFace=(face,time)=>{state.react={face,until:time+KEY_REACT_MS}};
 // How long her paw stays on the mouse after the last mouse use.
 const MOUSE_HOLD_MS=4000;
 const springs={sway:{x:0,v:0},squash:{x:0,v:0},fin:{x:0,v:0},at:null};
 const kick=(side,strength=1)=>{springs.sway.v+=(side==='L'?-1:1)*260*strength;springs.squash.v+=.35*strength};
 // Waking her up pleases her for a moment.
 const wake=time=>{if(state.last!=null&&time-state.last>sleepMs){state.happyUntil=time+happyMs*.7;react('wake',time)}};

 // Where a keycap is in the scene.
 const capAt=index=>{const [x,y]=keys.caps[index].c;return onKeyboard(x+KEYBOARD.src[0],y+KEYBOARD.src[1])};
 const lit=new Map();
 // Light a key without a slap, e.g. the Ctrl of a Ctrl+S.
 const MOD_OF={ctrl:'ctrl',control:'ctrl',meta:'ctrl',cmd:'ctrl',alt:'alt',option:'alt',shift:'shift'};
 function light(key,time){const cap=capFor(keys,key);if(cap!=null)lit.set(cap,time);const mod=MOD_OF[String(key).toLowerCase()];if(mod)state.mods[mod]=time}
 // A key press. key names the key ('a', 'Enter', ' ', ...); when it is on
 // her keyboard, the paw on that side slaps that very key. side ('L' or 'R',
 // on screen) is only used for keys she has no cap for. mods lists the
 // modifiers held with it ('ctrl', 'alt', 'shift'); left out, a modifier
 // lit in the 60 ms before counts.
 function press(side,time,key,mods=null){
  const cap=capFor(keys,key),mid=onKeyboard(1730,1000)[0];
  let target=null;
  if(cap!=null){lit.set(cap,time);target=capAt(cap);side=target[0]<mid?'L':'R';target=[target[0],target[1]-pawR*.45]}
  const which=side==='R'?'R':'L',paw=state[which];
  const name=String(key??'').toLowerCase(),woke=state.last!=null&&time-state.last>sleepMs;
  wake(time);paw.at=time;paw.target=target||'keys';state.last=time;state.presses.push(time);
  mods??=Object.keys(state.mods).filter(mod=>time-state.mods[mod]<60);
  if(!woke){const bound=fig&&faceForKey(fig.template,key,mods);
   if(bound)reactFace(bound,time);else if(name==='backspace'||name==='delete')react('backspace',time);else if(mods.includes('ctrl'))react('shortcut',time)}
  paw.keyAt=time;
  state.presses=state.presses.filter(at=>time-at<1000);
  if(state.presses.length>=fastPerSecond)state.happyUntil=time+happyMs;
  const land=target||PAWS[which].keys;
  state.hits.push({time,at:[land[0]+(which==='L'?-110:110),land[1]-60]});kick(which);
 }
 // A mouse click: her mouse paw presses the mouse it is holding, and the
 // button that was clicked ('left' or 'right') lights up.
 const buttons=new Map();
 function click(time,button='left'){
  buttons.set(button==='right'?'right':'left',time);
  const woke=state.last!=null&&time-state.last>sleepMs;
  wake(time);if(!woke)react(button==='right'?'rightClick':'click',time);state[HAND].at=time;state[HAND].target='mouse';state.last=time;state.mouseAt=time;state.pointer.at=time;
  state.hits.push({time,at:[MOUSE.home[0]+state.mouse.x+MOUSE.grip[0]+60,MOUSE.home[1]+state.mouse.y-90]});kick(HAND,.8);
 }
 // The real pointer moved: x and y are its place on screen, -1..1 each way.
 function pointer(x,y,time){
  const clamp=v=>Math.max(-1,Math.min(1,Number(v)||0));
  wake(time);state.pointer={x:clamp(x),y:clamp(y),at:time};state.last=time;
 }

 function draw(name,x,y,s=1,alpha=1){
  const size=SPRITES[name];if(alpha<=0)return;
  ctx.globalAlpha=Math.min(1,alpha);ctx.drawImage(images[name],x,y,size.w*s,size.h*s);ctx.globalAlpha=1;
 }

 // A ball paw at p. stretch>0 elongates it along the direction it is moving
 // (dir, a unit vector); squash>0 flattens it against the surface below.
 function drawPaw(p,dir=[0,1],stretch=0,squash=0){
  const r=pawR;
  ctx.save();ctx.translate(p[0],p[1]+r*squash*.5);
  ctx.rotate(Math.atan2(dir[1],dir[0]));ctx.scale(1+stretch,1/(1+stretch));ctx.rotate(-Math.atan2(dir[1],dir[0]));
  ctx.scale(1+squash*.35,1-squash*.45);
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=inkPaw;ctx.fill();
  ctx.lineWidth=pawLine;ctx.strokeStyle=INK;ctx.stroke();
  ctx.restore();
 }

 // A pineapple bun, drawn: a golden dome with a crackled, criss-crossed
 // crust over a paler bread rim, in the same thick ink as the paws. Little
 // bubbles lead up to it from her head, the way a dream does.
 function drawDreamBun(x,y,alpha,time){
  if(alpha<=0)return;
  ctx.save();ctx.globalAlpha=alpha;ctx.lineJoin='round';ctx.lineCap='round';
  for(const [dx,dy,r] of [[-300,190,16],[-225,125,26]]){ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=9;ctx.strokeStyle=INK;ctx.stroke()}
  const w=150,h=105,tilt=Math.sin(time/900)*.05;
  ctx.translate(x,y);ctx.rotate(tilt);
  const bun=()=>{ctx.beginPath();ctx.moveTo(-w,18);ctx.bezierCurveTo(-w*1.02,-h*1.3,w*1.02,-h*1.3,w,18);ctx.bezierCurveTo(w,40,-w,40,-w,18);ctx.closePath()};
  // Bread rim showing under the crust.
  ctx.beginPath();ctx.ellipse(0,30,w*.98,30,0,0,Math.PI*2);ctx.fillStyle='#f7dfa6';ctx.fill();ctx.lineWidth=11;ctx.strokeStyle=INK;ctx.stroke();
  bun();const g=ctx.createLinearGradient(0,-h,0,30);g.addColorStop(0,'#f8cd5c');g.addColorStop(1,'#e39a2d');ctx.fillStyle=g;ctx.fill();
  // The crackle: two sets of slanted lines, clipped to the dome.
  ctx.save();bun();ctx.clip();ctx.strokeStyle='#b8661a';ctx.lineWidth=6;
  for(let k=-5;k<=5;k++){ctx.beginPath();ctx.moveTo(k*52-110,-h-30);ctx.lineTo(k*52+110,50);ctx.stroke();ctx.beginPath();ctx.moveTo(k*52+110,-h-30);ctx.lineTo(k*52-110,50);ctx.stroke()}
  // A shine on top.
  ctx.fillStyle='#fff6';ctx.beginPath();ctx.ellipse(-48,-h*.6,34,14,-.35,0,Math.PI*2);ctx.fill();
  ctx.restore();
  bun();ctx.lineWidth=12;ctx.strokeStyle=INK;ctx.stroke();
  ctx.restore();
 }

 // A dreamed picture (one of the template's pictures), with the same bubble
 // trail, fitted into the cloud. Priestess dreams of the chibi Doctor miumiu
 // picked, cut out of its old-TV frame (scripts/cut_tv_doctor.py).
 function drawDream(img,x,y,alpha,time){
  if(alpha<=0)return;
  ctx.save();ctx.globalAlpha=alpha;
  for(const [dx,dy,r] of [[-400,300,18],[-320,230,30]]){ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=9;ctx.strokeStyle=INK;ctx.stroke()}
  ctx.translate(x,y);
  // A thought cloud: a ring of bumps round an oval. Every bump is stroked
  // first and filled after, so only the cloud's outer edge keeps the ink.
  const W=230,H=165,bumps=[];
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2;bumps.push([Math.cos(a)*W*.78,Math.sin(a)*H*.72,58+12*Math.sin(i*2.3)])}
  bumps.push([0,0,Math.min(W,H)*.85]);
  ctx.lineWidth=18;ctx.strokeStyle=INK;
  for(const [bx,by,r] of bumps){ctx.beginPath();ctx.arc(bx,by,r,0,Math.PI*2);ctx.stroke()}
  ctx.fillStyle='#fff';
  for(const [bx,by,r] of bumps){ctx.beginPath();ctx.arc(bx,by,r,0,Math.PI*2);ctx.fill()}
  // What she dreams of inside, bobbing gently: a picture, or a drawing.
  ctx.rotate(Math.sin(time/900)*.05);
  if(typeof img==='function')img();else{const size=300,k=size/Math.max(img.naturalWidth,img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;ctx.drawImage(img,-w/2,-h/2+8,w,h)}
  ctx.restore();
 }

 function frame(time){
  if(state.last==null||time<state.last)state.last=time;
  const idle=time-state.last,asleep=idle>sleepMs;
  const {width,height}=canvas;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
  const k=Math.min(width/VIEW.w,height/VIEW.h);
  ctx.setTransform(k,0,0,k,(width-VIEW.w*k)/2-VIEW.x*k,height-VIEW.h*k-VIEW.y*k);
  // Follow-through: step the springs to now. A slap only kicks them, so the
  // lean and wobble settle on their own after she stops.
  const step=springs.at==null||time<springs.at?1e3:time-springs.at;
  if(springs.at==null||time<springs.at){springs.sway={x:0,v:0};springs.squash={x:0,v:0};springs.fin={x:0,v:0};springs.at=time}
  for(let t=springs.at;t<time;t+=8){
   const dt=Math.min(8,time-t)/1000;
   for(const [name,target] of [['sway',0],['squash',0],['fin',-springs.sway.x*.004]]){const sp=springs[name],{k,c}=SPRING[name];sp.v+=(-k*(sp.x-target)-c*sp.v)*dt;sp.x+=sp.v*dt}
  }
  springs.at=time;
  // Breathing when still, slower and deeper asleep.
  const breath=idle>500?Math.sin(time/(asleep?900:650))*(asleep?.018:.008):0;
  const sy=1-springs.squash.x*.05+breath,sx=1+springs.squash.x*.03-breath*.5;
  let mood=asleep?'sleepy':time<state.happyUntil?'happy':'lazy';
  if(fig){
   // Her face: asleep, then any reaction, then pleased, typing, idle.
   // Idle she blinks now and then, and looks up as she grows drowsy.
   const blink=(time%4300)<130||((time+1900)%6900)<130;
   const ev=fig.events;
   const face=asleep?ev.sleep:time<state.react.until?state.react.face:mood==='happy'?ev.fast:time-state.last<800?ev.typing:
    idle>sleepMs*.6?ev.drowsy:blink?ev.blink:ev.idle;
   const img=fig.images[face]||fig.images[ev.idle]||fig.images.idle,n=PAGE,foot=fig.top+n*fig.s,mid=fig.x,unit=img.naturalHeight/n,w=n*fig.s*img.naturalWidth/img.naturalHeight;
   ctx.save();ctx.translate(mid,foot);ctx.scale(sx,sy);ctx.translate(-mid,-foot);
   // Drawn in thin rows so the sway bends her like Shu.
   for(let y=0;y<n;y+=4){
    const lean=Math.max(0,Math.min(1,(fig.desk-y)/fig.desk))**1.4,dx=springs.sway.x*lean;
    ctx.drawImage(img,0,y*unit,img.naturalWidth,4*unit,mid-w/2+dx,fig.top+y*fig.s,w,4*fig.s+.5);
   }
   ctx.restore();
  }else if(pet){
   // Her sheet: the row for her mood, at its own pace; it plays while keys
   // are coming in, and the happy row plays once through.
   const typing=time-state.last<700,name=asleep?pet.moods.sleep[0]:mood==='happy'?pet.moods.happy:typing?pet.moods.work:pet.moods.idle;
   const [row,count]=CODEX_ROWS[name];
   const col=asleep?pet.moods.sleep[1]:mood==='happy'?Math.min(count-1,Math.floor((1-(state.happyUntil-time)/happyMs)*count)):Math.floor(time/(typing?130:190))%count;
   const [cw,ch]=CODEX_CELL,foot=pet.top+ch*pet.s,mid=pet.x;
   ctx.save();ctx.translate(mid,foot);ctx.scale(sx,sy);ctx.translate(-mid,-foot);
   ctx.imageSmoothingQuality='high';
   for(let y=0;y<ch;y+=2){
    const lean=Math.max(0,Math.min(1,(pet.desk-y)/pet.desk))**1.4,dx=springs.sway.x*lean;
    ctx.drawImage(pet.sheet,col*cw,row*ch+y,cw,2,mid-cw*pet.s/2+dx,pet.top+y*pet.s,cw*pet.s,2*pet.s+.5);
   }
   ctx.restore();
  }else{
   const bw=SPRITES.body.w*BODY.s,bh=SPRITES.body.h*BODY.s,foot=BODY.y+bh;
   ctx.save();ctx.translate(BODY.x+bw/2,foot);ctx.scale(sx,sy);ctx.translate(-(BODY.x+bw/2),-foot);
   // Her body is drawn in thin rows, each shifted by the sway for its height,
   // so she bends like a soft rice cake instead of tilting like a board.
   const img=images.body,unit=img.naturalHeight/SPRITES.body.h,ROW=10;
   for(let y=0;y<SPRITES.body.h;y+=ROW){
    const h=Math.min(ROW+1,SPRITES.body.h-y),dx=springs.sway.x*sway(y);
    ctx.drawImage(img,0,y*unit,img.naturalWidth,h*unit,BODY.x+dx,BODY.y+y*BODY.s,SPRITES.body.w*BODY.s,h*BODY.s);
   }
   // Tail fin: a lazy wag, plus a flick after each slap.
   {const [px,py]=FIN.pivot,dx=springs.sway.x*sway(py),angle=Math.sin(time/560)*.06+springs.fin.x;
    ctx.save();ctx.translate(BODY.x+px*BODY.s+dx,BODY.y+py*BODY.s);ctx.rotate(angle);
    draw('fin',(FIN.x-px)*BODY.s,(FIN.y-py)*BODY.s,BODY.s);ctx.restore()}
   // Blinks every few seconds while awake and idle-eyed.
   const blink=(time%4300)<120||((time+1900)%6900)<120;
   if(mood==='lazy'&&blink)mood='sleepy';
   const face=FACES[mood],faceDx=springs.sway.x*sway(face.y+170)*1.08;
   draw('face_'+mood,BODY.x+face.x*BODY.s+faceDx,BODY.y+face.y*BODY.s,BODY.s);
   // A leaf drifts onto her head when she dozes off.
   if(asleep){const t=Math.min(1,(idle-sleepMs)/700);draw('leaf',1380+springs.sway.x,170+120*t,.3,t)}
   ctx.restore();
  }
  // Desk: white below the edge, then the edge line.
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(-200,deskY(-200)+DESK.w/2);ctx.lineTo(3200,deskY(3200)+DESK.w/2);ctx.lineTo(3200,2400);ctx.lineTo(-200,2400);ctx.closePath();ctx.fill();
  ctx.strokeStyle=INK;ctx.lineWidth=DESK.w;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(-200,deskY(-200)+DESK.w/2);ctx.lineTo(3200,deskY(3200)+DESK.w/2);ctx.stroke();
  {const [x,y]=onKeyboard(...KEYBOARD.src);draw('keyboard',x,y,KEYBOARD.s);
   // Its top edge, which in the art was the desk edge itself.
   const a=onKeyboard(KEYBOARD.edge[0],deskY(KEYBOARD.edge[0])+DESK.w/2),b=onKeyboard(KEYBOARD.edge[1],deskY(KEYBOARD.edge[1])+DESK.w/2);
   ctx.lineWidth=DESK.w*KEYBOARD.s*1.1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}
  // Lit keycaps: full colour on the press, fading out after.
  ctx.fillStyle=tint;
  for(const [cap,at] of lit){
   const t=time-at;if(t<0)continue;if(t>KEY_LIT_MS){lit.delete(cap);continue}
   ctx.globalAlpha=t<120?.9:.9*(1-(t-120)/(KEY_LIT_MS-120));
   ctx.beginPath();keys.caps[cap].p.forEach(([x,y],i)=>{const q=onKeyboard(x+KEYBOARD.src[0],y+KEYBOARD.src[1]);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath();ctx.fill();
  }
  ctx.globalAlpha=1;
  // The mouse glides after the real pointer.
  const follow=1-Math.exp(-step/70);
  state.mouse.x+=(state.pointer.x*MOUSE.range[0]-state.mouse.x)*follow;state.mouse.y+=(state.pointer.y*MOUSE.range[1]-state.mouse.y)*follow;
  const mx=MOUSE.home[0]+state.mouse.x,my=MOUSE.home[1]+state.mouse.y;
  const clickT=time-state.mouseAt,clicking=clickT>=0&&clickT<SLAP_MS;
  draw('mouse',mx,my+(clicking?7:0));
  // The clicked button, in the same colour as a lit key.
  ctx.fillStyle=tint;
  for(const [button,at] of buttons){
   const t=time-at;if(t<0)continue;if(t>KEY_LIT_MS){buttons.delete(button);continue}
   ctx.globalAlpha=t<120?.9:.9*(1-(t-120)/(KEY_LIT_MS-120));
   ctx.beginPath();keys.mouse[button].forEach(([x,y],i)=>{const q=[mx+x,my+y+(clicking?7:0)];i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.closePath();ctx.fill();
  }
  ctx.globalAlpha=1;
  // Her mouse paw holds the mouse while it is in use; typing with that paw
  // takes it away until the mouse moves again.
  const hand=state[HAND];
  const onMouse=!asleep&&state.pointer.at>hand.keyAt&&time-state.pointer.at<MOUSE_HOLD_MS;
  const grip=[mx+MOUSE.grip[0],my+MOUSE.grip[1]];
  const restHand=onMouse?grip:asleep?paws[HAND].keys:paws[HAND].up;
  if(!hand.rest)hand.rest=[...restHand];
  // The paw travels to and from the mouse rather than jumping.
  const travel=1-Math.exp(-step/(onMouse?60:120));
  hand.rest[0]+=(restHand[0]-hand.rest[0])*travel;hand.rest[1]+=(restHand[1]-hand.rest[1])*travel;
  // Paws: swing from rest to the target and back, with a little arc, a
  // stretch while moving and a squash at the bottom. At rest they bob.
  for(const [i,side] of ['L','R'].entries()){
   const poses=paws[side],paw=state[side];
   const rest=side===HAND?hand.rest:asleep?poses.keys:poses.up;
   const dt=time-paw.at;
   // A click is a press in place on the mouse, not a swing.
   const clickPress=side===HAND&&paw.target==='mouse';
   const to=asleep?rest:clickPress?rest:Array.isArray(paw.target)?paw.target:poses.keys;
   const d=asleep||clickPress?0:envelope(dt);
   const held=side===HAND&&onMouse;
   const bob=held?0:Math.sin(time/(asleep?900:520)+i*2.1)*(asleep?4:9)*(1-d);
   const p=[rest[0]+(to[0]-rest[0])*d,rest[1]+(to[1]-rest[1])*d-Math.sin(Math.PI*d)*40+bob];
   const len=Math.hypot(to[0]-rest[0],to[1]-rest[1])||1,dir=[(to[0]-rest[0])/len,(to[1]-rest[1])/len];
   // Moving fastest mid-swing; flat while held on the key.
   const moving=clickPress?0:dt>=0&&dt<DOWN_MS?Math.sin(Math.PI*dt/DOWN_MS):dt>=DOWN_MS+HOLD_MS&&dt<DOWN_MS+HOLD_MS+UP_MS?Math.sin(Math.PI*(dt-DOWN_MS-HOLD_MS)/UP_MS)*.6:0;
   const pressed=dt>=DOWN_MS*.8&&dt<DOWN_MS+HOLD_MS?Math.sin(Math.PI*Math.min(1,(dt-DOWN_MS*.8)/(HOLD_MS+DOWN_MS*.2))):0;
   if(clickPress&&clicking)p[1]+=7;
   drawPaw(p,dir,asleep?0:.28*moving,asleep?.18:held&&!clicking?.12:.5*pressed);
  }
  // A keycap burst where each slap lands.
  state.hits=state.hits.filter(hit=>time-hit.time<240&&hit.time<=time);
  for(const hit of state.hits){const t=(time-hit.time)/240,s=.22+.08*t;draw('keycaps',hit.at[0]-SPRITES.keycaps.w*s/2,hit.at[1]-SPRITES.keycaps.h*s*.9-40*t,s,1-t)}
  // Sparkles while she is pleased; a Zzz bubble that bobs while she sleeps.
  if(mood==='happy'&&fig?.effects.sparkles!==false){const t=(state.happyUntil-time)/happyMs;draw('sparkles',2150,300+Math.sin(time/120)*6,.42,t*3)}
  // Zzz sits where the sparkles do, above her right side. A pet with a
  // dream dreams of it instead: a bubble trail up to a pineapple bun.
  const sleepFx=fig?.effects.sleep;
  if(asleep&&pet?.dream==='bun'){const t=Math.min(1,(idle-sleepMs)/600);drawDreamBun(2260,400+Math.sin(time/700)*14,t,time)}
  else if(asleep&&sleepFx?.type==='dream'){const t=Math.min(1,(idle-sleepMs)/600);drawDream(fig.images[sleepFx.picture],2300,330+Math.sin(time/700)*14,t,time)}
  else if(asleep&&sleepFx?.type!=='none'){const t=Math.min(1,(idle-sleepMs)/600);draw('zzz',2150,326+Math.sin(time/700)*14,.42,t)}
 }
 return {press,light,click,pointer,frame};
}
