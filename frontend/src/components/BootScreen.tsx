import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useSessionStore } from '@/store/sessionStore';

export function BootScreen() {
  const finishBoot = useSessionStore((s) => s.finishBoot);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(48), 180);
    const t2 = setTimeout(() => setProgress(86), 420);
    const t3 = setTimeout(() => setProgress(100), 680);
    const t4 = setTimeout(() => finishBoot(), 880);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [finishBoot]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#0B0F19] text-slate-100"
      data-testid="boot-screen"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center gap-6"
      >
        <img src="/webos-logo.svg" alt="WebOS Logo" className="w-20 h-20 drop-shadow-[0_0_24px_rgba(59,130,246,0.5)]" />
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
            WebOS v2.0
          </h1>
          <p className="text-xs text-slate-400 mt-1">Initializing kernel, IndexedDB VFS &amp; ARIA MCP...</p>
        </div>
        <div className="w-64 h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.2 }}
          />
        </div>
        <button
          type="button"
          onClick={finishBoot}
          className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-4 cursor-pointer"
        >
          Skip Boot
        </button>
      </motion.div>
    </motion.div>
  );
}
