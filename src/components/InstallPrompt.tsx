import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, X, Download } from 'lucide-react';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const handler = (e: any) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();
      // Stash the event so it can be triggered later.
      setDeferredPrompt(e);
      
      // Check if user has already dismissed it this session
      const isDismissed = sessionStorage.getItem('spicy_install_dismissed');
      if (!isDismissed) {
        // Delay showing the prompt for a better UX
        setTimeout(() => setShowPrompt(true), 3000);
      }
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowPrompt(false);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    sessionStorage.setItem('spicy_install_dismissed', 'true');
  };

  return (
    <AnimatePresence>
      {showPrompt && deferredPrompt && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.9 }}
            className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-xl p-6 pointer-events-auto relative"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-rose-500" />
            
            <button
              onClick={handleDismiss}
              className="absolute top-4 right-4 p-2 bg-neutral-900 hover:bg-neutral-800 text-white/40 rounded-lg transition-all"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-rose-500 rounded-lg flex items-center justify-center">
                <Flame className="w-10 h-10 text-white" />
              </div>
              
              <div>
                <h3 className="text-xl font-black text-white tracking-tight">Install SpicyCircle</h3>
                <p className="text-sm text-white/40 mt-1">
                  Get the full experience on your home screen for faster access and better performance.
                </p>
              </div>

              <div className="w-full grid grid-cols-2 gap-3 pt-2">
                <button
                  onClick={handleDismiss}
                  className="py-4 bg-neutral-900 hover:bg-neutral-800 text-white/60 font-bold rounded-lg transition-all text-sm"
                >
                  Not Now
                </button>
                <button
                  onClick={handleInstall}
                  className="py-4 bg-white text-black font-black rounded-lg transition-all text-sm flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Install
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
