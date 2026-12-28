import { useState } from 'react';
import { Users, Share2, LogOut, Copy, Check } from 'lucide-react';
import { useCollabStore } from '@/store/collabStore';
import { useSessionStore } from '@/store/sessionStore';
import { useNotificationStore } from '@/store/notificationStore';

export function PresenceBar() {
  const roomId = useCollabStore((s) => s.roomId);
  const peers = useCollabStore((s) => s.peers);
  const joinRoom = useCollabStore((s) => s.joinRoom);
  const leaveRoom = useCollabStore((s) => s.leaveRoom);
  const user = useSessionStore((s) => s.user);
  const notify = useNotificationStore((s) => s.notify);
  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    const nextRoom = roomId ?? `webos-${Math.random().toString(36).slice(2, 8)}`;
    if (!roomId) {
      joinRoom(nextRoom, user?.display_name ?? 'Host');
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${nextRoom}`;
    void navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    notify({
      appId: 'system',
      level: 'success',
      title: roomId ? 'Invite Link Copied' : 'Multiplayer Room Active',
      body: `Room: ${nextRoom}`,
    });
  };

  if (!roomId) {
    return (
      <button
        type="button"
        onClick={handleShare}
        title="Share Workspace (Yjs + WebRTC)"
        className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer text-[11px]"
      >
        <Share2 className="w-3.5 h-3.5" />
        <span className="hidden xl:inline">Share</span>
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px]">
      <Users className="w-3.5 h-3.5 text-emerald-400" />
      <span className="font-mono text-emerald-300 hidden xl:inline">{roomId}</span>
      <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/25 text-emerald-200 font-semibold">
        {peers.length + 1}
      </span>
      <div className="flex -space-x-1">
        {peers.slice(0, 3).map((peer) => (
          <span
            key={peer.clientId}
            title={peer.name}
            className="w-4 h-4 rounded-full border border-slate-900 inline-flex items-center justify-center text-[9px] font-bold text-white"
            style={{ backgroundColor: peer.color }}
          >
            {peer.name.charAt(0).toUpperCase()}
          </span>
        ))}
      </div>
      <button type="button" onClick={handleShare} title="Copy Room Invite Link" className="p-0.5 hover:text-white cursor-pointer">
        {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
      </button>
      <button type="button" onClick={leaveRoom} title="Leave Room" className="p-0.5 hover:text-rose-300 cursor-pointer">
        <LogOut className="w-3 h-3" />
      </button>
    </div>
  );
}
