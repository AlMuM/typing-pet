const {contextBridge,ipcRenderer}=require('electron');
// What the pages may do: the pet hears input and settings and reports the
// saved templates; the maker can ask to use one. Nothing else.
contextBridge.exposeInMainWorld('typingPet',{
 onInput:callback=>{ipcRenderer.on('pet:input',(_,value)=>callback(value))},
 onSettings:callback=>{ipcRenderer.on('pet:settings',(_,value)=>callback(value))},
 getSettings:()=>ipcRenderer.invoke('pet:get-settings'),
 reportTemplates:list=>ipcRenderer.send('pet:templates',list),
 openMenu:()=>ipcRenderer.send('pet:menu'),
 use:id=>ipcRenderer.send('pet:use',id),
});
