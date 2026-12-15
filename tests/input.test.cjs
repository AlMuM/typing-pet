// Global input -> what the pet and the keycast get.
const test=require('node:test'),assert=require('node:assert/strict');
const {describeKey,describeClick,pointerOn}=require('../input-core.cjs');
const {normalize}=require('../settings.cjs');

test('letters slap their key; typing stays out of the keycast unless asked',()=>{
 assert.deepEqual(describeKey({keycode:31},{platform:'win32'}),{kind:'key',key:'s',mods:[],cast:null});
 assert.deepEqual(describeKey({keycode:31},{platform:'win32',typed:true}).cast,{kind:'text',text:'s'});
 assert.deepEqual(describeKey({keycode:57},{platform:'win32',typed:true}),{kind:'key',key:' ',mods:[],cast:{kind:'text',text:'␣'}});
});
test('shortcuts and special keys show; Win/Cmd counts as Ctrl for the pet',()=>{
 assert.deepEqual(describeKey({keycode:31,ctrlKey:true},{platform:'win32'}),{kind:'key',key:'s',mods:['ctrl'],cast:{kind:'combo',keys:['Ctrl','S']}});
 assert.deepEqual(describeKey({keycode:31,metaKey:true},{platform:'darwin'}).mods,['ctrl']);
 assert.deepEqual(describeKey({keycode:14},{platform:'win32'}),{kind:'key',key:'backspace',mods:[],cast:{kind:'combo',keys:['Backspace']}});
 assert.deepEqual(describeKey({keycode:29}),{kind:'mod',mod:'ctrl'});
 assert.equal(describeKey({keycode:99999}),null);
});
test('clicks and the pointer',()=>{
 assert.deepEqual(describeClick({button:2}),{kind:'click',button:'right',cast:{kind:'mouse',keys:['右键']}});
 assert.equal(describeClick({button:9}),null);
 assert.deepEqual(pointerOn({x:960,y:0},{x:0,y:0,width:1920,height:1080}),{x:0,y:-1});
});
test('settings refuse junk',()=>{
 assert.equal(normalize({pet:'../x'}).pet,'builtin:priestess');
 assert.equal(normalize({pet:'saved:custom-1'}).pet,'saved:custom-1');
 assert.equal(normalize({size:5}).size,.8);
});
