const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskwell', {
  getState: () => ipcRenderer.invoke('deskwell:getState'),
  updateSettings: (patch) => ipcRenderer.invoke('deskwell:updateSettings', patch),
  completeAction: (type) => ipcRenderer.invoke('deskwell:completeAction', type),
  snoozeAction: (type, minutes) => ipcRenderer.invoke('deskwell:snoozeAction', type, minutes),
  triggerNow: (type, routineId) => ipcRenderer.invoke('deskwell:triggerNow', type, routineId),
  dismissReminder: () => ipcRenderer.invoke('deskwell:dismissReminder'),
  testNotification: (type) => ipcRenderer.invoke('deskwell:testNotification', type),
  togglePin: () => ipcRenderer.invoke('deskwell:togglePin'),
  hideWindow: () => ipcRenderer.invoke('deskwell:hideWindow'),
  quitApp: () => ipcRenderer.invoke('deskwell:quit'),

  onState: (cb) => {
    const handler = (_event, state) => cb(state);
    ipcRenderer.on('deskwell:state', handler);
    return () => ipcRenderer.removeListener('deskwell:state', handler);
  },
  onReminder: (cb) => {
    const handler = (_event, reminder) => cb(reminder);
    ipcRenderer.on('deskwell:reminder', handler);
    return () => ipcRenderer.removeListener('deskwell:reminder', handler);
  },
  onSelectRoutine: (cb) => {
    const handler = (_event, routineId) => cb(routineId);
    ipcRenderer.on('deskwell:selectRoutine', handler);
    return () => ipcRenderer.removeListener('deskwell:selectRoutine', handler);
  },
  onPinChanged: (cb) => {
    const handler = (_event, pinned) => cb(pinned);
    ipcRenderer.on('deskwell:pinChanged', handler);
    return () => ipcRenderer.removeListener('deskwell:pinChanged', handler);
  },
});
