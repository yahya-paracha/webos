import mitt from 'mitt';

export type WebOSEvents = {
  'fs:changed': { path: string; op: 'write' | 'mkdir' | 'delete' | 'move' };
  'window:opened': { windowId: string; appId: string };
  'window:closed': { windowId: string; appId: string };
  'theme:changed': { theme: string };
  'sync:status': { status: 'idle' | 'syncing' | 'error' | 'offline' };
  'aria:open': undefined;
  'command-palette:toggle': undefined;
};

export const eventBus = mitt<WebOSEvents>();
