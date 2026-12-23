// 화면 코드(app/)와 main.js를 잇는 다리. 화면 코드는 main.js의 calls에 적힌 일만 시킬 수 있다.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('main', {
  call: (name, ...args) => ipcRenderer.invoke('call', name, ...args),
  on: (name, listen) => {
    ipcRenderer.on(name, (_, ...args) => listen(...args));
  },
});
