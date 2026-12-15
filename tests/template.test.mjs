// Desk-pet templates (app/desk-pet-template.mjs): the three that ship parse,
// defaults fill in, and bad templates are refused with a message.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTemplate,normalizeKey,faceForKey,BUILTIN_PETS,EVENTS} from '../app/desk-pet-template.mjs';

const read=id=>readFileSync(new URL('../app/desk-pet/'+id+'/pet.json',import.meta.url),'utf8');
for(const {id} of BUILTIN_PETS){
 const t=parseTemplate(read(id));
 assert.equal(t.id,id);
 if(t.kind==='figure'){
  for(const e of EVENTS)assert.ok(t.faces[t.events[e.id]],id+' '+e.id+' names a face');
  if(t.effects.sleep.type==='dream')assert.ok(t.faces[t.effects.sleep.picture]);
  for(const file of Object.values(t.faces))readFileSync(new URL('../app/desk-pet/'+id+'/'+file,import.meta.url));
 }
}

const PNG='data:image/png;base64,iVBORw0KGgo=';
const base={format:'catgirlfriend-desk-pet',version:1,name:'测试',faces:{idle:PNG,happy:PNG}};
// Missing events fall back to idle; layout and colours get defaults.
{const t=parseTemplate(base);
 assert.equal(t.events.fast,'idle');assert.equal(t.events.idle,'idle');
 assert.equal(t.layout.scale,2.6);assert.equal(t.colors.tint,'#2f56a8');assert.equal(t.effects.sleep.type,'zzz')}
// Out-of-range layout is clamped, not refused.
assert.equal(parseTemplate({...base,layout:{scale:99}}).layout.scale,12);

const refuses=(raw,pattern)=>assert.throws(()=>parseTemplate(raw),pattern);
refuses({...base,format:'x'},/不是桌宠模板/);
refuses({...base,faces:{happy:PNG}},/idle/);
refuses({...base,faces:{idle:'../secret.png'}},/文件名无效/);
refuses({...base,faces:{idle:'data:image/svg+xml;base64,AAAA'}},/只支持/);
refuses({...base,faces:{idle:PNG,'Bad Name':PNG}},/差分图名/);
refuses({...base,colors:{tint:'red'}},/#RRGGBB/);
refuses({...base,keys:[{key:'Ctrl+',face:'happy'}]},/主键/);
refuses({...base,keys:[{key:'ctrl+s',face:'nope'}]},/不存在/);
refuses({...base,keys:[{key:'Ctrl+S',face:'happy'},{key:'s+ctrl',face:'idle'}]},/两次/);
refuses({...base,effects:{sleep:{type:'dream'}}},/梦里/);
refuses('{',/JSON/);

// Key bindings.
assert.equal(normalizeKey('S + Control'),'ctrl+s');
assert.equal(normalizeKey('Space'),' ');
{const t=parseTemplate({...base,keys:[{key:'Ctrl+S',face:'happy'},{key:'Enter',face:'happy'}]});
 assert.equal(faceForKey(t,'S',['ctrl']),'happy');
 assert.equal(faceForKey(t,'s',[]),null);
 assert.equal(faceForKey(t,'Enter'),'happy');}

