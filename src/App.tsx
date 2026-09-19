import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { startSupabaseKeepAlive } from './services/supabaseKeepAlive';
import JoinCreate from './components/JoinCreate';
import GameRoom from './components/GameRoom';
import InstallPrompt from './components/InstallPrompt';
import OfflineIndicator from './components/OfflineIndicator';
import { Flame, LogIn } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [displayName, setDisplayName] = useState(() => localStorage.getItem('spicy_displayName') || '');
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(() => localStorage.getItem('spicy_roomId'));
  const [currentRoomCode, setCurrentRoomCode] = useState<string | null>(() => localStorage.getItem('spicy_roomCode'));
  const [isLocal, setIsLocal] = useState(() => localStorage.getItem('spicy_isLocal') === 'true');
  const [localSettings, setLocalSettings] = useState<any>(() => {
    const saved = localStorage.getItem('spicy_localSettings');
    return saved ? JSON.parse(saved) : null;
  });
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('spicy_soundEnabled') !== 'false');
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    }).catch(err => {
      console.error('Supabase session error:', err);
      setConnectionError(true);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    const stopKeepAlive = startSupabaseKeepAlive();

    return () => {
      subscription.unsubscribe();
      if (stopKeepAlive) stopKeepAlive();
    };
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
  }, [displayName, currentRoomId, currentRoomCode, isLocal, localSettings, soundEnabled]);

  const handleLogin = async () => {
    const name = displayName.trim() || `Player ${Math.random().toString(36).substr(2, 4)}`;
    
    if (!isSupabaseConfigured) {
      // Automatic fallback for preview
      setSession({ user: { id: 'guest-' + Math.random().toString(36).substr(2, 9), user_metadata: { full_name: name } } });
      return;
    }

    // For MVP, we'll use anonymous login.
    try {
      const { data, error } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            full_name: name
          }
        }
      });
      if (error) throw error;
    } catch (error) {
      console.error('Login error:', error);
      // Fallback: simulate session for preview if Supabase is not configured
      setSession({ user: { id: 'guest-' + Math.random().toString(36).substr(2, 9), user_metadata: { full_name: name } } });
    }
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
          {connectionError && (
            <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-500 text-sm font-medium">
              Supabase connection failed. Online features may be unavailable.
            </div>
          )}
          <p className="text-white/40 text-lg mb-8 leading-relaxed">
            Bold, spicy, and deep conversations for friends and couples.
          </p>

          <div className="mb-6 space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block text-left px-2">Your Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter your name..."
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-5 text-white text-center font-bold focus:outline-none focus:border-rose-500 transition-all"
            />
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
              playerId={session.user.id}
              playerName={displayName || session.user.user_metadata?.full_name || `Player ${session.user.id.slice(0, 4)}`}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              onExit={() => { 
                setCurrentRoomId(null); 
                setCurrentRoomCode(null); 
                setIsLocal(false); 
                setLocalSettings(null); 
                localStorage.removeItem('spicy_roomId');
                localStorage.removeItem('spicy_roomCode');
                localStorage.removeItem('spicy_localSettings');
              }}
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
            <JoinCreate
              playerName={displayName || session.user.user_metadata?.full_name || `Player ${session.user.id.slice(0, 4)}`}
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
