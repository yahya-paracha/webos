import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { IndexeddbPersistence } from 'y-indexeddb';

export interface PeerPresence {
  clientId: number;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
}

const PEER_COLORS = ['#3B82F6', '#06B6D4', '#22C55E', '#EAB308', '#EC4899', '#A855F7', '#F97316'];

let activeDoc: Y.Doc | null = null;
let activeProvider: WebrtcProvider | null = null;
let activePersistence: IndexeddbPersistence | null = null;
let activeRoomId: string | null = null;

function pickColor(seed: number): string {
  return PEER_COLORS[Math.abs(seed) % PEER_COLORS.length] ?? '#3B82F6';
}

export function getSharedDoc(): Y.Doc | null {
  return activeDoc;
}

export function getActiveRoomId(): string | null {
  return activeRoomId;
}

export function startCollabSession(
  roomId: string,
  displayName: string,
  onPeersChange: (peers: PeerPresence[]) => void,
  onConnectionChange: (connected: boolean) => void,
): Y.Doc {
  if (activeDoc && activeRoomId === roomId) {
    return activeDoc;
  }
  stopCollabSession();

  const doc = new Y.Doc();
  activeDoc = doc;
  activeRoomId = roomId;

  try {
    activePersistence = new IndexeddbPersistence(`webos-yjs-${roomId}`, doc);
  } catch {
    activePersistence = null;
  }

  const provider = new WebrtcProvider(`webos-v25-${roomId}`, doc);
  activeProvider = provider;

  const localColor = pickColor(doc.clientID);
  provider.awareness.setLocalStateField('user', {
    name: displayName,
    color: localColor,
  });
  provider.awareness.setLocalStateField('cursor', null);

  const emitPeers = () => {
    const states = provider.awareness.getStates();
    const peers: PeerPresence[] = [];
    states.forEach((state, clientId) => {
      if (clientId === doc.clientID) return;
      const user = state['user'] as { name?: string; color?: string } | undefined;
      const cursor = state['cursor'] as { x: number; y: number } | null | undefined;
      peers.push({
        clientId,
        name: user?.name ?? `Peer-${clientId.toString().slice(-3)}`,
        color: user?.color ?? pickColor(clientId),
        cursor: cursor ?? null,
      });
    });
    onPeersChange(peers);
  };

  provider.awareness.on('change', emitPeers);
  provider.on('status', (event: { connected: boolean }) => {
    onConnectionChange(event.connected);
  });

  onConnectionChange(true);
  emitPeers();
  return doc;
}

export function getActiveAwareness(): WebrtcProvider['awareness'] | null {
  return activeProvider?.awareness ?? null;
}

export function broadcastCursor(x: number, y: number): void {
  if (!activeProvider) return;
  activeProvider.awareness.setLocalStateField('cursor', { x, y });
}

export function stopCollabSession(): void {
  try {
    activeProvider?.destroy();
  } catch {
    // ignore cleanup errors
  }
  try {
    void activePersistence?.destroy();
  } catch {
    // ignore cleanup errors
  }
  try {
    activeDoc?.destroy();
  } catch {
    // ignore cleanup errors
  }
  activeProvider = null;
  activePersistence = null;
  activeDoc = null;
  activeRoomId = null;
}
