import { create } from 'zustand';
import axios from 'axios';

export interface UserProfile {
  id: string;
  username: string;
  email: string | null;
  display_name: string;
  role: string;
}

interface SessionState {
  booted: boolean;
  isGuest: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  syncStatus: 'offline' | 'idle' | 'syncing' | 'error';
  lastSyncedAt: string | null;
  finishBoot: () => void;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, email?: string) => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuest: () => void;
  setSyncStatus: (status: SessionState['syncStatus']) => void;
}

export const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'X-WebOS-Client': '1',
  },
});

export const useSessionStore = create<SessionState>((set, get) => ({
  booted: false,
  isGuest: true,
  user: null,
  accessToken: null,
  syncStatus: 'offline',
  lastSyncedAt: null,

  finishBoot: () => set({ booted: true }),

  continueAsGuest: () =>
    set({
      booted: true,
      isGuest: true,
      user: null,
      accessToken: null,
      syncStatus: 'offline',
    }),

  login: async (username, password) => {
    const res = await apiClient.post('/auth/login', { username, password });
    const data = res.data?.data;
    if (data?.access_token) {
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${data.access_token}`;
      set({
        isGuest: false,
        user: data.user,
        accessToken: data.access_token,
        syncStatus: 'idle',
        booted: true,
      });
    }
  },

  register: async (username, password, email) => {
    await apiClient.post('/auth/register', { username, password, email });
    await get().login(username, password);
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // ignore if offline
    }
    delete apiClient.defaults.headers.common['Authorization'];
    set({
      isGuest: true,
      user: null,
      accessToken: null,
      syncStatus: 'offline',
    });
  },

  setSyncStatus: (syncStatus) =>
    set({
      syncStatus,
      lastSyncedAt: syncStatus === 'idle' ? new Date().toISOString() : get().lastSyncedAt,
    }),
}));
