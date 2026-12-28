import Dexie, { type Table } from 'dexie';
import type {
  GameHighScore,
  NotificationItem,
  SyncOutboxItem,
  VFSNode,
} from '@/kernel/types';

export interface SettingRecord {
  key: string;
  category: string;
  value: unknown;
  updatedAt: string;
}

export class WebOSDatabase extends Dexie {
  fsNodes!: Table<VFSNode, number>;
  syncOutbox!: Table<SyncOutboxItem, number>;
  settings!: Table<SettingRecord, string>;
  notifications!: Table<NotificationItem, string>;
  highScores!: Table<GameHighScore, number>;

  constructor() {
    super('WebOS_VFS_v2');
    this.version(1).stores({
      fsNodes: '++localId, &path, parentPath, nodeType, updatedAt, syncStatus',
      syncOutbox: '++seq, nodePath, opType, createdAt',
      settings: '&key, category, updatedAt',
      notifications: '&id, isRead, createdAt',
      highScores: '++id, gameId, score, achievedAt',
    });
  }
}

export const db = new WebOSDatabase();
