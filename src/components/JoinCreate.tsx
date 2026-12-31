import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { AVATARS, createOnlineRoom, enterAsGuest, fetchPremium, joinOnlineRoom } from '../lib/api';
import { GameMode, IntimacyLevel, Category } from '../types/game';
import { Users, User, Flame, Heart, Sparkles, Plus, ArrowRight, Shield, HelpCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import HelpModal from './HelpModal';
import SpicyPassModal from './SpicyPassModal';
import OurApps from './OurApps';

interface JoinCreateProps {
  playerName: string;
  playerAvatar: string;
  onAvatarChange: (avatar: string) => void;
  onJoin: (roomId: string, roomCode: string, isLocal: boolean, playerName: string) => void;
  onCreate: (roomId: string, roomCode: string, isLocal: boolean, playerName: string, settings?: any) => void;
}

export default function JoinCreate({ playerName, playerAvatar, onAvatarChange, onJoin, onCreate }: JoinCreateProps) {
  const sharedCode = (new URLSearchParams(window.location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const [view, setView] = useState<'initial' | 'create' | 'join'>(sharedCode.length === 6 ? 'join' : 'initial');
  const [localPlayerName, setLocalPlayerName] = useState(playerName);
  const [roomCode, setRoomCode] = useState(sharedCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  useEffect(() => { void fetchPremium().then(setIsPremium); }, []);

  // Create Settings
  const [isLocal, setIsLocal] = useState(false);
  const [mode, setMode] = useState<GameMode>('group');
  const [intimacy, setIntimacy] = useState<IntimacyLevel>(1);
  const [categories, setCategories] = useState<Category[]>(['funny', 'embarrassing']);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isLocal) {
        // Local mode: just generate a random ID, no server needed
        const localId = 'local-' + Math.random().toString(36).substring(2, 9);
        onCreate(localId, 'LOCAL', true, localPlayerName.trim() || playerName, { mode, intimacyLevel: intimacy, categories, hostName: localPlayerName.trim() || playerName, hostAvatar: playerAvatar });
        return;
      }

      const name = localPlayerName.trim() || playerName;
      const { online } = await enterAsGuest(name, playerAvatar);
      if (!online) {
        throw new Error("Online rooms are unavailable right now. Try 'Local Party' mode instead!");
      }
      const { room } = await createOnlineRoom({ mode, intimacyLevel: intimacy, categories, name, avatar: playerAvatar });
      onCreate(room.id, room.code, false, name);
    } catch (err: any) {
      const msg = err.message || String(err);
      setError(msg);
      // If it fails, maybe suggest local mode
      if (msg.includes('fetch') || msg.includes('unavailable')) {
        setError("Online connection failed. Try 'Local Party' mode instead!");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!roomCode) return;
    setLoading(true);
    setError(null);
    try {
      const name = localPlayerName.trim() || playerName;
      const { online } = await enterAsGuest(name, playerAvatar);
      if (!online) {
        throw new Error("Online rooms are unavailable right now. Try 'Local Party' mode instead!");
      }
      const { room } = await joinOnlineRoom(roomCode.trim().toUpperCase(), name, playerAvatar);
      onJoin(room.id, room.code, false, name);
    } catch (err: any) {
      console.error('Join error:', err);
      const msg = err.message || String(err);
      if (msg.includes('fetch') || msg.includes('unavailable')) {
        setError("Connection failed. Check your internet or try 'Local Party' mode!");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (cat: Category) => {
    if (cat === 'spicy' && !isPremium && !categories.includes(cat)) { setShowPass(true); return; }
    if (cat === 'spicy' && !categories.includes(cat) && intimacy < 2) setIntimacy(2);
    setCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
  };
  const selectIntimacy = (lvl: IntimacyLevel) => {
    if (lvl === 3 && !isPremium) { setShowPass(true); return; }
    setIntimacy(lvl);
    if (lvl === 1) setCategories(prev => {
      const next = prev.filter(c => c !== 'spicy');
      return next.length ? next : ['funny'];
    });
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-rose-500/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/4 w-[300px] h-[300px] bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none" />

      <HelpModal isOpen={showHelp} onClose={() => setShowHelp(false)} />
      <SpicyPassModal isOpen={showPass} onClose={() => setShowPass(false)} />

      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="absolute top-8 right-8 z-20"
      >
        <button
          onClick={() => setShowHelp(true)}
          className="p-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl flex items-center gap-2 transition-all group"
        >
          <HelpCircle className="w-5 h-5 text-rose-500 group-hover:rotate-12 transition-transform" />
          <span className="text-xs font-bold uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">Help</span>
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md z-10"
      >
        <div className="text-center mb-12">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            className="w-20 h-20 bg-rose-500 rounded-3xl flex items-center justify-center shadow-2xl shadow-rose-500/40 mx-auto mb-6 rotate-3"
          >
            <Flame className="w-12 h-12 text-white" />
          </motion.div>
          <h1 className="text-5xl font-black tracking-tighter mb-2">SpicyCircle</h1>
          <p className="text-white/40 font-medium">The ultimate truth or dare experience.</p>
        </div>

        <div className="mb-8 space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block text-left px-2">Your Display Name</label>
          <div className="relative">
            <input
              type="text"
              value={localPlayerName}
              onChange={(e) => setLocalPlayerName(e.target.value)}
              placeholder="Enter your name..." maxLength={40} autoComplete="nickname" aria-label="Your display name"
              className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-bold focus:outline-none focus:border-rose-500 transition-all pl-12"
            />
            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 block text-left px-2 pt-2">Your Avatar</span>
          <div className="flex flex-wrap gap-2 px-1" role="group" aria-label="Choose your avatar">
            {AVATARS.map((a) => (
              <button key={a} type="button" aria-label={`Avatar ${a}`} aria-pressed={playerAvatar === a}
                onClick={() => onAvatarChange(a)}
                className={`w-11 h-11 rounded-2xl text-xl border transition-all ${playerAvatar === a ? 'bg-rose-500/20 border-rose-500' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{a}</button>
            ))}
          </div>
        </div>

        {view === 'initial' && (
          <div className="flex flex-col gap-4">
            <button
              onClick={() => { setView('create'); setIsLocal(true); }}
              className="group relative overflow-hidden p-6 bg-white text-black font-bold rounded-3xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-between"
            >
              <div className="flex flex-col items-start">
                <span className="text-xl">Local Party</span>
                <span className="text-black/40 text-xs font-medium">Pass the phone around</span>
              </div>
              <User className="w-6 h-6" />
            </button>
            <button
              onClick={() => { setView('create'); setIsLocal(false); }}
              className="group p-6 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold rounded-3xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-between"
            >
              <div className="flex flex-col items-start">
                <span className="text-xl">Online Multiplayer</span>
                <span className="text-white/40 text-xs font-medium">Play with friends anywhere</span>
              </div>
              <Users className="w-6 h-6" />
            </button>
            <button
              onClick={() => setView('join')}
              className="group p-6 bg-white/5 hover:bg-white/10 border border-white/10 text-white/40 font-bold rounded-3xl transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
            >
              <ArrowRight className="w-5 h-5" />
              <span>Join Online Room</span>
            </button>
          </div>
        )}

        {view === 'create' && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-8"
          >
            <div className="flex items-center justify-between px-2">
              <span className="text-xs font-bold uppercase tracking-widest text-white/40">
                {isLocal ? 'Local Party Setup' : 'Online Room Setup'}
              </span>
              <button onClick={() => setView('initial')} className="text-xs text-rose-500 font-bold">Change</button>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-white/40 px-2">Game Mode</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setMode('group')}
                  className={cn(
                    "p-4 rounded-2xl border transition-all flex flex-col items-center gap-2",
                    mode === 'group' ? "bg-indigo-500/20 border-indigo-500 text-indigo-400" : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  <Users className="w-6 h-6" />
                  <span className="font-bold">Group</span>
                </button>
                <button
                  onClick={() => setMode('one-on-one')}
                  className={cn(
                    "p-4 rounded-2xl border transition-all flex flex-col items-center gap-2",
                    mode === 'one-on-one' ? "bg-rose-500/20 border-rose-500 text-rose-400" : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  <Heart className="w-6 h-6" />
                  <span className="font-bold">1-on-1</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-white/40 px-2 flex justify-between">
                Intimacy Level
                <span className="text-rose-400">Level {intimacy}</span>
              </label>
              <div className="flex gap-2">
                {[1, 2, 3].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => selectIntimacy(lvl as IntimacyLevel)} aria-pressed={intimacy === lvl}
                    className={cn(
                      "flex-1 py-3 rounded-xl border transition-all flex items-center justify-center gap-1",
                      intimacy === lvl ? "bg-rose-500 border-rose-500 text-white" : "bg-white/5 border-white/10 text-white/40"
                    )}
                  >
                    <Flame className={cn("w-4 h-4", intimacy >= lvl ? "fill-current" : "")} />
                    {lvl === 1 ? 'Chill' : lvl === 2 ? 'Medium' : isPremium ? 'Spicy' : 'Spicy 🔒'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-white/40 px-2">Categories</label>
              <div className="flex flex-wrap gap-2">
                {(['funny', 'embarrassing', 'deep', 'flirty', 'spicy', 'romantic'] as Category[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)} aria-pressed={categories.includes(cat)}
                    className={cn(
                      "px-4 py-2 rounded-full border text-xs font-bold transition-all",
                      categories.includes(cat) ? "bg-white text-black border-white" : "bg-white/5 border-white/10 text-white/40"
                    )}
                  >
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}{cat === 'spicy' && !isPremium ? ' 🔒' : ''}
                  </button>
                ))}
              </div>
            </div>

            {categories.length === 0 && <p className="text-amber-300 text-sm text-center">Pick at least one category to start.</p>}
            {!isPremium && <p className="text-white/40 text-xs text-center">Level 3 and the Spicy category are part of Spicy Pass. Everything else is free.</p>}
            {error && (
              <p role="alert" className="text-rose-500 text-sm text-center font-medium bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{error}</p>
            )}

            <div className="flex gap-3 pt-4">
              <button
                onClick={() => setView('initial')}
                className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl transition-all"
              >
                Back
              </button>
              <button
                onClick={handleCreate}
                disabled={loading || categories.length === 0}
                className="flex-[2] py-4 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold rounded-2xl shadow-xl shadow-rose-500/20 transition-all"
              >
                {loading ? 'Creating...' : isLocal ? 'Start Party' : 'Create Online Room'}
              </button>
            </div>
          </motion.div>
        )}

        {view === 'join' && (
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div className="space-y-4">
              <label className="text-xs font-bold uppercase tracking-widest text-white/40 px-2">Room Code</label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                onKeyDown={(e) => { if (e.key === 'Enter' && roomCode.length === 6) void handleJoin(); }}
                autoComplete="off" aria-label="Room code"
                placeholder="ENTER CODE"
                maxLength={6}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-6 text-center text-3xl font-black tracking-[0.5em] focus:outline-none focus:border-rose-500 transition-all placeholder:text-white/10"
              />
            </div>

            {error && (
              <p className="text-rose-500 text-sm text-center font-medium">{error}</p>
            )}

            <div className="flex gap-3 pt-4">
              <button
                onClick={() => setView('initial')}
                className="flex-1 py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl transition-all"
              >
                Back
              </button>
              <button
                onClick={handleJoin}
                disabled={loading || roomCode.length !== 6}
                className="flex-[2] py-4 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white font-bold rounded-2xl shadow-xl shadow-indigo-500/20 transition-all"
              >
                {loading ? 'Joining...' : 'Join Room'}
              </button>
            </div>
          </motion.div>
        )}

        <div className="mt-12 flex flex-col items-center justify-center gap-2 text-white/20">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            <span className="text-[10px] font-bold uppercase tracking-widest">18+ Only • Safe Play</span>
          </div>
          <span className="text-[10px] font-medium uppercase tracking-widest text-white/10">Made by Fidetvmedia Studio</span>
          <OurApps />
        </div>
      </motion.div>
    </div>
  );
}
