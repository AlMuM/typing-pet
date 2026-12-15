// Settings kept in the user's app data folder as one small JSON file.
const fs=require('node:fs'),path=require('node:path');
const DEFAULTS={pet:'builtin:priestess',size:.8,keycast:true,typed:true,locked:false,position:null};
const SIZES=[.6,.8,1];
function normalize(v){
 const out={...DEFAULTS};
 if(typeof v?.pet==='string'&&/^(?:builtin|saved):[a-z0-9_-]{1,64}$/.test(v.pet))out.pet=v.pet;
 if(SIZES.includes(v?.size))out.size=v.size;
 for(const key of ['keycast','typed','locked'])if(typeof v?.[key]==='boolean')out[key]=v[key];
 if(Number.isFinite(v?.position?.x)&&Number.isFinite(v?.position?.y))out.position={x:Math.round(v.position.x),y:Math.round(v.position.y)};
 return out;
}
function createSettings(dir){
 const file=path.join(dir,'settings.json');
 let value,isNew=false;try{value=normalize(JSON.parse(fs.readFileSync(file,'utf8')))}catch(error){isNew=error?.code==='ENOENT';value=normalize({})}
 return {isNew,get:()=>({...value}),set(patch){value=normalize({...value,...patch});try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,1))}catch{}return {...value}}};
}
module.exports={createSettings,normalize,DEFAULTS,SIZES};
