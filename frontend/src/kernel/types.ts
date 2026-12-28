import type { LazyExoticComponent, ComponentType } from 'react';

export type ThemeId = 'dark' | 'light' | 'cyberpunk' | 'retro' | 'forest';

export type AppCategory = 'productivity' | 'system' | 'creative' | 'internet' | 'games' | 'ai';

export type AppPermission =
  | 'fs:read'
  | 'fs:write'
  | 'fs:delete'
  | 'wm:control'
  | 'notifications:send'
  | 'network:fetch'
  | 'mcp:invoke';

export interface AppLaunchProps {
  windowId: string;
  filePath?: string;
  initialUrl?: string;
  args?: Record<string, unknown>;
}

export interface WebOSAppManifest {
  id: string;
  title: string;
  description: string;
  category: AppCategory;
  icon: string;
  defaultSize: { width: number; height: number };
  minSize: { width: number; height: number };
  singleton?: boolean;
  permissions: AppPermission[];
  fileAssociations?: string[];
  pinned?: boolean;
  component: LazyExoticComponent<ComponentType<AppLaunchProps>>;
}

export type SnapZone =
  | 'none'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'maximize';

export interface WindowInstance {
  id: string;
  appId: string;
  title: string;
  icon: string;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  snapZone: SnapZone;
  workspace: number;
  launchProps?: Omit<AppLaunchProps, 'windowId'>;
}

export type VFSNodeType = 'file' | 'dir';
export type SyncStatus = 'synced' | 'pending' | 'conflict';

export interface VFSNode {
  localId?: number;
  path: string;
  parentPath: string;
  name: string;
  nodeType: VFSNodeType;
  mimeType: string;
  contentText: string;
  sizeBytes: number;
  contentHash: string;
  version: number;
  isDeleted: boolean;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface SyncOutboxItem {
  seq?: number;
  nodePath: string;
  opType: 'write' | 'mkdir' | 'delete' | 'move';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  appId: string;
  level: 'info' | 'success' | 'warning' | 'error';
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface GameHighScore {
  id?: number;
  gameId: 'tetris' | 'minesweeper' | 'chess';
  playerName: string;
  score: number;
  meta?: string;
  achievedAt: string;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: 'streamable_http' | 'sse';
  endpointUrl: string;
  enabled: boolean;
}
