import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="h-8 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-xs font-medium text-[#eef1f6] flex items-center gap-1.5 whitespace-nowrap shrink-0"
        aria-label="Install app on device"
      >
        <Download className="w-3.5 h-3.5 text-[#f59e0b]" />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 px-2.5 rounded-md bg-white/8 hover:bg-white/14 text-xs font-medium text-[#eef1f6] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          aria-label="Install on iOS"
        >
          <Download className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-sm rounded-xl bg-[#141922] border border-white/14 p-5 text-[#eef1f6] shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-semibold">Install ANIMATRIX 3D</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-md text-[#9aa6b8] hover:bg-white/10"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#b7c0cf] leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full h-9 rounded-md bg-[#f59e0b] text-[#0d1015] text-xs font-semibold"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-[#0d1015] shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline — local editing active</span>
    </div>
  );
}
