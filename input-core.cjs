// Turns raw global input (uiohook events) into what the pet window needs:
// which key she slaps, which modifiers were held, and what the keycast
// shows. Pure, so it can be tested without a hook. Nothing here is stored.

const MODIFIERS={29:'ctrl',3613:'ctrl',56:'alt',3640:'alt',42:'shift',54:'shift',3675:'meta',3676:'meta'};
// Named keys: [name the pet uses, label the keycast shows].
const SPECIAL={
 1:['escape','Esc'],14:['backspace','Backspace'],15:['tab','Tab'],28:['enter','Enter'],3612:['enter','Enter'],57:[' ','Space'],58:['capslock','CapsLock'],
 3657:['pageup','PgUp'],3665:['pagedown','PgDn'],3663:['end','End'],3655:['home','Home'],3666:['insert','Insert'],3667:['delete','Delete'],
 57416:['arrowup','↑'],57424:['arrowdown','↓'],57419:['arrowleft','←'],57421:['arrowright','→'],
 3639:['printscreen','PrtSc'],3653:['pause','Pause']
};
for(let n=1;n<=10;n++)SPECIAL[58+n]=['f'+n,'F'+n];
SPECIAL[87]=['f11','F11'];SPECIAL[88]=['f12','F12'];
// Printable keys by US layout position: the hook reports physical keys.
const PRINTABLE={
 2:'1',3:'2',4:'3',5:'4',6:'5',7:'6',8:'7',9:'8',10:'9',11:'0',12:'-',13:'=',
 16:'q',17:'w',18:'e',19:'r',20:'t',21:'y',22:'u',23:'i',24:'o',25:'p',26:'[',27:']',43:'\\',
 30:'a',31:'s',32:'d',33:'f',34:'g',35:'h',36:'j',37:'k',38:'l',39:';',40:"'",41:'`',
 44:'z',45:'x',46:'c',47:'v',48:'b',49:'n',50:'m',51:',',52:'.',53:'/',
 71:'7',72:'8',73:'9',74:'-',75:'4',76:'5',77:'6',78:'+',79:'1',80:'2',81:'3',82:'0',83:'.',55:'*',3637:'/'
};
const MOD_LABEL={ctrl:'Ctrl',alt:'Alt',shift:'Shift',meta:'Win'},MAC_LABEL={ctrl:'⌃',alt:'⌥',shift:'⇧',meta:'⌘'};
const ORDER=['ctrl','alt','shift','meta'];
const held=event=>ORDER.filter(name=>event?.[name+'Key']===true);

// One keydown -> {kind:'mod',mod} for a lone modifier, or
// {kind:'key',key,mods,cast}; cast is the keycast item or null. typed: show
// plain typing in the keycast too (off by default: it shows passwords).
function describeKey(event,{platform=process.platform,typed=false}={}){
 const code=Number(event?.keycode);
 if(!Number.isInteger(code))return null;
 if(MODIFIERS[code])return {kind:'mod',mod:MODIFIERS[code]};
 const special=SPECIAL[code],printable=PRINTABLE[code];
 if(!special&&!printable)return null;
 const mods=held(event),label=special?special[1]:printable.toUpperCase();
 const modLabels=mods.map(m=>(platform==='darwin'?MAC_LABEL:MOD_LABEL)[m]);
 const commanding=mods.some(m=>m!=='shift');
 // The pet treats Win/Cmd as Ctrl, so Cmd+S reacts like Ctrl+S.
 const petMods=[...new Set(mods.map(m=>m==='meta'?'ctrl':m))];
 let cast=null;
 if(commanding||special&&code!==57)cast={kind:'combo',keys:[...modLabels,label]};
 else if(typed)cast={kind:'text',text:code===57?'␣':mods.includes('shift')&&/^[a-z]$/.test(printable)?printable.toUpperCase():printable};
 return {kind:'key',key:special?special[0]:printable,mods:petMods,cast};
}
const BUTTONS={1:['left','左键'],2:['right','右键'],3:['middle','中键']};
function describeClick(event){
 const b=BUTTONS[Number(event?.button)];if(!b)return null;
 return {kind:'click',button:b[0]==='right'?'right':'left',cast:{kind:'mouse',keys:[...held(event).map(m=>MOD_LABEL[m]),b[1]]}};
}
// The pointer as -1..1 each way across the display it is on.
function pointerOn(point,bounds){
 const f=(v,start,size)=>Math.max(-1,Math.min(1,((v-start)/Math.max(1,size))*2-1));
 return {x:f(point.x,bounds.x,bounds.width),y:f(point.y,bounds.y,bounds.height)};
}
module.exports={describeKey,describeClick,pointerOn};
