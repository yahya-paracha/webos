import {
  Folder,
  FileCode2,
  Terminal,
  Globe,
  Palette,
  Music,
  Calculator,
  Settings,
  Store,
  Crown,
  Gamepad2,
  Bomb,
  Sparkles,
  AppWindow,
  MonitorPlay,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Folder,
  FileCode2,
  Terminal,
  Globe,
  Palette,
  Music,
  Calculator,
  Settings,
  Store,
  Crown,
  Gamepad2,
  Bomb,
  Sparkles,
  MonitorPlay,
};

export function AppIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? AppWindow;
  return <Icon className={className} />;
}
