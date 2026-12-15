// Saved templates live in this origin's IndexedDB, shared by the pet window
// and the maker. A BroadcastChannel tells the pet when the list changes.
function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open('desk-pet-templates',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('templates',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function store(mode,fn){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction('templates',mode),req=fn(tx.objectStore('templates'));
 tx.oncomplete=()=>{db.close();resolve(req?.result)};tx.onerror=()=>{db.close();reject(tx.error)}})}
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('desk-pet-templates'):null;
const changed=()=>channel?.postMessage('changed');
export const listSaved=()=>store('readonly',s=>s.getAll());
export const getSaved=id=>store('readonly',s=>s.get(id));
export const putSaved=async record=>{await store('readwrite',s=>s.put(record));changed()};
export const deleteSaved=async id=>{await store('readwrite',s=>s.delete(id));changed()};
export const onSavedChange=callback=>{if(channel)channel.onmessage=()=>callback()};
