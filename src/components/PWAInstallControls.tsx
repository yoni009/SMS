import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './shared';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print px-4 sm:px-6 lg:px-8 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
      <span className="font-medium">
        Offline mode active — cached workspace views remain available and edits resume once reconnected.
      </span>
    </div>
  );
}

export function PWAInstallButton({
  variant = 'compact',
  className = '',
}: {
  variant?: 'compact' | 'hero' | 'sidebar';
  className?: string;
}) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const isEmbedded =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    if (!appUrl || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <>
      {variant === 'hero' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`erp-btn-secondary px-4 py-3 text-sm border-[#BFDBFE] text-[#0052CC] bg-[#F4F8FF] hover:bg-[#EEF5FF] ${className}`}
        >
          <Smartphone className="w-4 h-4 text-[#0066FF]" />
          <span>{isInstallable ? 'Install Mobile App' : 'Get Mobile App'}</span>
        </button>
      ) : variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0052CC] bg-[#EEF5FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DCEBFF] transition-colors cursor-pointer ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0 text-[#0066FF]" />
          <span className="truncate">{isInstallable ? 'Install App' : 'Mobile App'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          title="Install AddisCore Mobile App"
          className={`erp-btn-secondary py-1.5 px-2.5 sm:px-3 text-xs border-[#BFDBFE] text-[#0052CC] bg-[#F4F8FF] hover:bg-[#EEF5FF] ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#0066FF] shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">
            {isInstallable ? 'Install App' : 'Mobile App'}
          </span>
        </button>
      )}

      <Modal
        open={showGuide}
        title="Install AddisCore Mobile App"
        subtitle="Add AddisCore School ERP directly to your Android or iPhone home screen with offline shell support."
        onClose={() => setShowGuide(false)}
      >
          <div className="space-y-4 text-xs text-slate-700">
            <div className="p-4 rounded-xl bg-[#F8FAFF] border border-[#DCEBFF] flex items-center gap-3.5">
              <img
                src="/pwa-192x192.png"
                alt="AddisCore App Icon"
                width={48}
                height={48}
                className="w-12 h-12 rounded-xl border border-[#BFDBFE] shrink-0"
              />
              <div>
                <div className="text-sm font-bold text-slate-900">AddisCore School ERP</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Standalone full-screen app · Home screen launcher · Offline shell ready
                </div>
              </div>
            </div>

            {isEmbedded && (
              <div className="p-3.5 rounded-xl bg-[#EEF5FF] border border-[#BFDBFE] text-[#003D99] space-y-2">
                <div className="font-semibold">Opening from Preview Frame</div>
                <p className="text-[11px] leading-relaxed">
                  Browser security blocks automatic install prompts inside embedded preview panes. Copy or open the app URL directly in mobile Chrome or Safari to trigger the native install banner:
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    readOnly
                    value={appUrl}
                    aria-label="Mobile App URL"
                    className="erp-input font-mono text-[11px] py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="erp-btn-primary py-1.5 px-3 text-[11px] shrink-0"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`p-4 rounded-xl border ${
                  !isIOS ? 'border-[#0066FF] bg-[#FAFCFF]' : 'border-slate-200 bg-white'
                } space-y-2`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Android (Chrome)</span>
                  {!isIOS && (
                    <span className="text-[10px] font-semibold text-[#0066FF]">Recommended</span>
                  )}
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
                  <li>Open the app URL in Google Chrome on Android.</li>
                  <li>
                    Tap the browser menu (<span className="font-mono font-semibold">⋮</span>) in the top right.
                  </li>
                  <li>
                    Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </li>
                </ol>
              </div>

              <div
                className={`p-4 rounded-xl border ${
                  isIOS ? 'border-[#0066FF] bg-[#FAFCFF]' : 'border-slate-200 bg-white'
                } space-y-2`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">iPhone / iPad (Safari)</span>
                  {isIOS && (
                    <span className="text-[10px] font-semibold text-[#0066FF]">Your Device</span>
                  )}
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
                  <li>Open the app URL in Apple Safari.</li>
                  <li>
                    Tap the <span className="inline-flex items-center gap-0.5 font-semibold text-slate-900"><Share className="w-3 h-3 text-[#0066FF]" /> Share</span> button at the bottom bar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </Modal>
    </>
  );
}
