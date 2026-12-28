import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import { Toaster } from 'sonner';
import { BootScreen } from '@/components/BootScreen';
import { Desktop } from '@/components/Desktop';
import { useSessionStore } from '@/store/sessionStore';
import { vfs } from '@/kernel/vfs';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

export function App() {
  const booted = useSessionStore((s) => s.booted);

  useEffect(() => {
    void vfs.init();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AnimatePresence>{!booted && <BootScreen />}</AnimatePresence>
      <Desktop />
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}

export default App;
