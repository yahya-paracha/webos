import { create } from 'zustand';
import {
  broadcastCursor,
  startCollabSession,
  stopCollabSession,
  type PeerPresence,
} from '@/services/collaboration';

interface CollabState {
  roomId: string | null;
  connected: boolean;
  peers: PeerPresence[];
  joinRoom: (roomId: string, displayName?: string) => void;
  leaveRoom: () => void;
  updateCursor: (x: number, y: number) => void;
}

export const useCollabStore = create<CollabState>((set, get) => ({
  roomId: null,
  connected: false,
  peers: [],

  joinRoom: (roomId, displayName = 'WebOS User') => {
    const clean = roomId.trim();
    if (!clean) return;
    startCollabSession(
      clean,
      displayName,
      (peers) => set({ peers }),
      (connected) => set({ connected }),
    );
    set({ roomId: clean, connected: true });
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('room', clean);
      window.history.replaceState({}, '', url.toString());
    }
  },

  leaveRoom: () => {
    stopCollabSession();
    set({ roomId: null, connected: false, peers: [] });
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  },

  updateCursor: (x, y) => {
    if (!get().roomId) return;
    broadcastCursor(x, y);
  },
}));
