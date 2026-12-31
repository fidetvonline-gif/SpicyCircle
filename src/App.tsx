import React, { useState, useEffect, useCallback } from 'react';
import { AVATARS, enterAsGuest, loadGuest, verifyPremium, type Guest } from './lib/api';
import JoinCreate from './components/JoinCreate';
import GameRoom from './components/GameRoom';
import InstallPrompt from './components/InstallPrompt';
import OurApps from './components/OurApps';
import OfflineIndicator from './components/OfflineIndicator';
import { Flame, LogIn } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [session, setSession] = useState<Guest | null>(() => loadGuest());
  const [displayName, setDisplayName] = useState(() => localStorage.getItem('spicy_displayName') || '');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(() => localStorage.getItem('spicy_roomId'));
  const [currentRoomCode, setCurrentRoomCode] = useState<string | null>(() => localStorage.getItem('spicy_roomCode'));
  const [isLocal, setIsLocal] = useState(() => localStorage.getItem('spicy_isLocal') === 'true');
  const [localSettings, setLocalSettings] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('spicy_localSettings');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [avatar, setAvatar] = useState(() => loadGuest()?.avatar || localStorage.getItem('spicy_avatar') || '🔥');
  const [notice, setNotice] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('spicy_soundEnabled') !== 'false');
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);

  useEffect(() => {
    setLoading(false);
    const payment = new URLSearchParams(window.location.search).get('payment');
    // Premium unlocks only after server verification with Paystack.
    // A bare ?payment=success link must never unlock it.
    localStorage.removeItem('spicy_pass_unlocked');
    const reference = new URLSearchParams(window.location.search).get('reference')
      || new URLSearchParams(window.location.search).get('trxref');
    if (payment === 'paystack' && reference) {
      verifyPremium(reference)
        .then(() => setNotice('Payment verified — Spicy Pass is unlocked. Extra Spicy is open.'))
        .catch(() => setNotice('Payment could not be verified yet, so Spicy Pass stays locked.'));
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (payment === 'success') {
      setNotice('Payment could not be verified, so Spicy Pass stays locked.');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (payment === 'cancel') {
      setNotice('Checkout cancelled. No payment was taken.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (displayName) localStorage.setItem('spicy_displayName', displayName);
    if (currentRoomId) localStorage.setItem('spicy_roomId', currentRoomId);
    else localStorage.removeItem('spicy_roomId');
    if (currentRoomCode) localStorage.setItem('spicy_roomCode', currentRoomCode);
    else localStorage.removeItem('spicy_roomCode');
    localStorage.setItem('spicy_isLocal', String(isLocal));
    if (localSettings) localStorage.setItem('spicy_localSettings', JSON.stringify(localSettings));
    else localStorage.removeItem('spicy_localSettings');
    localStorage.setItem('spicy_soundEnabled', String(soundEnabled));
    localStorage.setItem('spicy_avatar', avatar);
  }, [displayName, currentRoomId, currentRoomCode, isLocal, localSettings, soundEnabled, avatar]);

  const handleExitRoom = useCallback(() => {
    setCurrentRoomId(null); setCurrentRoomCode(null);
    setIsLocal(false); setLocalSettings(null);
    localStorage.removeItem('spicy_roomId');
    localStorage.removeItem('spicy_roomCode');
    localStorage.removeItem('spicy_localSettings');
  }, []);
  const handleToggleSound = useCallback(() => setSoundEnabled(s => !s), []);

  const handleLogin = async () => {
    const name = displayName.trim() || `Player ${Math.random().toString(36).slice(2, 6)}`;
    const { guest, online } = await enterAsGuest(name, avatar);
    setConnectionError(!online);
    setSession(guest);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Flame className="w-12 h-12 text-rose-500" />
        </motion.div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-rose-500/10 via-transparent to-transparent" />
        
        <InstallPrompt />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="z-10 max-w-sm"
        >
          <div className="w-24 h-24 bg-rose-500 rounded-[2rem] flex items-center justify-center shadow-2xl shadow-rose-500/40 mx-auto mb-8 rotate-6">
            <Flame className="w-14 h-14 text-white" />
          </div>
          <h1 className="text-6xl font-black tracking-tighter mb-4">SpicyCircle</h1>
          {notice && (
            <div role="status" className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-300 text-sm font-medium">{notice}</div>
          )}
          {connectionError && (
            <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-500 text-sm font-medium">
              Online rooms are unavailable right now. Local Party still works.
            </div>
          )}
          <p className="text-white/40 text-lg mb-8 leading-relaxed">
            Bold, spicy, and deep conversations for friends and couples.
          </p>

          <div className="mb-6 space-y-2">
            <label htmlFor="display-name" className="text-[10px] font-black uppercase tracking-widest text-white/40 block text-left px-2">Your Display Name</label>
            <input
              id="display-name"
              type="text"
              maxLength={40}
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleLogin(); }}
              placeholder="Enter your name..."
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-white text-center font-bold focus:outline-none focus:border-rose-500 transition-all"
            />
            <span className="text-[10px] font-black uppercase tracking-widest text-white/40 block text-left px-2 pt-2">Your Avatar</span>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Choose your avatar">
              {AVATARS.map((a) => (
                <button key={a} type="button" aria-label={`Avatar ${a}`} aria-pressed={avatar === a}
                  onClick={() => setAvatar(a)}
                  className={`w-11 h-11 rounded-2xl text-xl border transition-all ${avatar === a ? 'bg-rose-500/20 border-rose-500' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{a}</button>
              ))}
            </div>
          </div>
          
          <button
            onClick={handleLogin}
            className="w-full py-5 bg-white text-black font-black text-xl rounded-3xl shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
          >
            <LogIn className="w-6 h-6" />
            Enter the Circle
          </button>
          
          <p className="mt-8 text-[10px] text-white/20 uppercase tracking-[0.2em] font-bold">
            By entering, you confirm you are 18+
          </p>
          <p className="mt-2 text-[10px] text-white/10 uppercase tracking-widest font-medium">
            Made by Fidetvmedia Studio
          </p>
          <OurApps />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950">
      <InstallPrompt />
      <OfflineIndicator />
      <AnimatePresence mode="wait">
        {currentRoomId ? (
          <motion.div
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            <GameRoom
              roomId={currentRoomId}
              roomCode={currentRoomCode || ''}
              isLocal={isLocal}
              localSettings={localSettings}
              playerId={session.id}
              playerName={displayName || session.name || `Player ${session.id.slice(0, 4)}`}
              playerAvatar={avatar}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              onExit={handleExitRoom}
            />
          </motion.div>
        ) : (
          <motion.div
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            {notice && <div role="status" className="fixed top-4 left-1/2 -translate-x-1/2 z-[250] max-w-sm w-[calc(100%-2rem)] p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-200 text-sm font-medium text-center">{notice}</div>}
            <JoinCreate
              playerName={displayName || session.name || `Player ${session.id.slice(0, 4)}`}
              playerAvatar={avatar}
              onAvatarChange={setAvatar}
              onJoin={(id, code, local, name) => { 
                setDisplayName(name);
                setCurrentRoomId(id); 
                setCurrentRoomCode(code); 
                setIsLocal(local); 
              }}
              onCreate={(id, code, local, name, settings) => { 
                setDisplayName(name);
                setCurrentRoomId(id); 
                setCurrentRoomCode(code);
                setIsLocal(local); 
                if (settings) setLocalSettings(settings);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
