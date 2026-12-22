import { useEffect, useState } from 'react';
import { PROFILE } from '../data/villageData';

interface SceneLoaderProps {
  visible: boolean;
}

export function SceneLoader({ visible }: SceneLoaderProps) {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), 620);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div
      aria-hidden={!visible}
      className={`no-print fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#1f64b5] via-[#4c94cf] to-[#87c3e4] text-white transition-opacity duration-500 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex flex-col items-center gap-4 px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-white/18 border border-white/35 flex items-center justify-center shadow-xl">
          <span className="font-display text-xl font-bold tracking-tight">{PROFILE.initials}</span>
        </div>
        <div>
          <p className="font-display text-lg sm:text-xl font-semibold tracking-tight">
            {PROFILE.name}
          </p>
          <p className="text-xs sm:text-sm text-white/85 mt-0.5">
            Loading coastal village portfolio…
          </p>
        </div>
        <div className="w-40 h-1 rounded-full bg-white/25 overflow-hidden">
          <div className="h-full w-3/4 rounded-full bg-white/90" />
        </div>
      </div>
    </div>
  );
}
