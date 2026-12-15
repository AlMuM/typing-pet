// Keycast motion, shared by keycast.mjs and the desk-pet preview. The newest
// row cuts straight into the same slot every time, from the side away from
// her; the rows it replaces slide aside and fade away over a couple of seconds.
export const NEWS_MS=420,SHIFT_MS=200,FADE_MS=2000;
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Starts an animation `from` ms in; `freeze` holds it there (for a recorder
// that steps time by hand, or a row rebuilt every frame).
function run(node,frames,options,from,freeze){
 if(!node.animate||from>=options.duration&&options.fill!=='forwards')return;
 const anim=node.animate(frames,options);anim.currentTime=Math.min(from,options.duration);if(freeze)anim.pause();return anim;
}
// The newest row cuts in. dir: 1 from the right, -1 from the left.
export function newsIn(row,dir=1,{from=0,freeze=false}={}){
 if(reduced())return;
 const s=dir<0?-1:1;
 run(row,[
  {transform:`translateX(${s*120}%) skewX(${-s*16}deg)`,opacity:0},
  {opacity:1,offset:.15},
  {transform:`translateX(${-s*5}%) skewX(${s*6}deg)`,offset:.55},
  {transform:`translateX(${s*1.5}%) skewX(${-s*2}deg)`,offset:.78},
  {transform:'none',opacity:1}],{duration:NEWS_MS,easing:'ease-out'},from,freeze);
}
// An older row slides `shift` px (from where it was) as the new one takes its place.
export function slideAside(row,shift,{from=0,freeze=false}={}){
 if(reduced()||!shift)return;
 run(row,[{transform:`translateY(${shift}px)`},{transform:'none'}],{duration:SHIFT_MS,easing:'cubic-bezier(.2,.8,.2,1)'},from,freeze);
}
// Once replaced, a row fades out over FADE_MS. Kept even with reduced motion:
// it is how old keys leave, not a flourish.
export function fadeAway(row,{from=0,freeze=false}={}){
 run(row,[{opacity:.85},{opacity:0}],{duration:FADE_MS,easing:'ease-in',fill:'forwards'},from,freeze);
}
// Which way rows come in, from where the strip sits beside her.
export const newsDir=side=>side==='left'?-1:1;
