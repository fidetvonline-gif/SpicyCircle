import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Volume2, VolumeX, Shield, Sparkles, Heart, Flame, X, Check, Lock, Laugh, EyeOff } from 'lucide-react';
import { IntimacyLevel, Category } from '../types/game';
import { cn } from '../lib/utils';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  // Room settings (only for host)
  isHost: boolean;
  intimacyLevel?: IntimacyLevel;
  setIntimacyLevel?: (level: IntimacyLevel) => void;
  categories?: Category[];
  setCategories?: (categories: Category[]) => void;
  onUpdateRoomSettings?: (level: IntimacyLevel, categories: Category[]) => void;
  isPremium: boolean;
  onSpicyAttempt: () => void;
}

const CATEGORIES: { id: Category; label: string; icon: any; color: string; premium?: boolean }[] = [
  { id: 'deep', label: 'Deep Conversations', icon: Sparkles, color: 'text-indigo-400' },
  { id: 'funny', label: 'Fun & Casual', icon: Heart, color: 'text-pink-400' },
  { id: 'spicy', label: 'Spicy & Bold', icon: Flame, color: 'text-rose-400', premium: true },
  { id: 'flirty', label: 'Flirty', icon: Sparkles, color: 'text-amber-400' },
  { id: 'embarrassing', label: 'Embarrassing', icon: EyeOff, color: 'text-orange-400' },
  { id: 'romantic', label: 'Romantic', icon: Heart, color: 'text-pink-300' },
];

const INTIMACY_LEVELS: { id: IntimacyLevel; label: string; icon: any; description: string; premium?: boolean }[] = [
  { id: 1, label: 'Level 1: Mild', icon: Shield, description: 'Safe for everyone. Casual and lighthearted.' },
  { id: 2, label: 'Level 2: Hot', icon: Flame, description: 'Getting personal. Deeper secrets and fun dares.' },
  { id: 3, label: 'Level 3: Extra Spicy', icon: Heart, description: 'Very bold. High intimacy and challenging prompts.', premium: true },
];

export default function SettingsModal({
  isOpen,
  onClose,
  soundEnabled,
  setSoundEnabled,
  isHost,
  intimacyLevel,
  setIntimacyLevel,
  categories,
  setCategories,
  onUpdateRoomSettings,
  isPremium,
  onSpicyAttempt
}: SettingsModalProps) {
  if (!isOpen) return null;

  const handleLevelSelect = (level: IntimacyLevel, isLocked: boolean) => {
    if (isLocked) {
      onSpicyAttempt();
      return;
    }
    const next = level === 1 && categories?.includes('spicy')
      ? (categories.filter(c => c !== 'spicy').length ? categories.filter(c => c !== 'spicy') : ['funny'] as Category[])
      : (categories || []);
    if (onUpdateRoomSettings) onUpdateRoomSettings(level, next);
    else { setIntimacyLevel?.(level); if (level === 1) setCategories?.(next); }
  };

  const toggleCategory = (catId: Category, isLocked: boolean) => {
    if (isLocked) {
      onSpicyAttempt();
      return;
    }
    if (!categories || !setCategories) return;
    if (categories.includes(catId)) {
      if (categories.length > 1) {
        const next = categories.filter(c => c !== catId);
        if (onUpdateRoomSettings && intimacyLevel) onUpdateRoomSettings(intimacyLevel, next);
        else setCategories(next);
      }
    } else {
      const next = [...categories, catId];
      const level = catId === 'spicy' && intimacyLevel === 1 ? 2 : (intimacyLevel || 1);
      if (onUpdateRoomSettings) onUpdateRoomSettings(level as IntimacyLevel, next);
      else { if (level !== intimacyLevel) setIntimacyLevel?.(level as IntimacyLevel); setCategories(next); }
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      >
        <div className="absolute inset-0 bg-black/90" onClick={onClose} />
        
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="relative w-full max-w-lg bg-neutral-900 border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl" role="dialog" aria-modal="true" aria-label="Settings"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-white/5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-rose-500/10 rounded-xl flex items-center justify-center">
                <Settings className="w-5 h-5 text-rose-500" />
              </div>
              <h2 className="text-xl font-black text-white tracking-tight">Settings</h2>
            </div>
            <button
              onClick={onClose} aria-label="Close settings"
              className="p-2 hover:bg-white/5 rounded-full text-white/40 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
            {/* Sound Preferences */}
            <section className="space-y-4">
              <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest pl-1">Preferences</h3>
              <button
                onClick={() => setSoundEnabled(!soundEnabled)} aria-pressed={soundEnabled}
                className={cn(
                  "w-full flex items-center justify-between p-4 rounded-2xl border transition-all",
                  soundEnabled 
                    ? "bg-rose-500/5 border-rose-500/20 text-white" 
                    : "bg-white/5 border-transparent text-white/40"
                )}
              >
                <div className="flex items-center gap-3">
                  {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  <span className="font-bold">Sound Effects</span>
                </div>
                <div className={cn(
                  "w-10 h-5 rounded-full relative transition-colors",
                  soundEnabled ? "bg-rose-500" : "bg-neutral-800"
                )}>
                  <motion.div
                    animate={{ x: soundEnabled ? 20 : 2 }}
                    className="absolute top-1 left-0 w-3 h-3 bg-white rounded-full shadow-sm"
                  />
                </div>
              </button>
            </section>

            {/* Room Settings (Only for Host) */}
            {isHost && intimacyLevel && setIntimacyLevel && categories && setCategories && (
              <>
                <section className="space-y-4">
                  <div className="flex items-center justify-between pl-1">
                    <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest">Intimacy Level</h3>
                    <div className="px-2 py-0.5 bg-rose-500/10 rounded text-[10px] font-black text-rose-500 uppercase">Host Only</div>
                  </div>
                  <div className="grid gap-2">
                    {INTIMACY_LEVELS.map((level) => {
                      const isLocked = !!level.premium && !isPremium;
                      return (
                        <button
                          key={level.id}
                          onClick={() => handleLevelSelect(level.id, isLocked)}
                          className={cn(
                            "flex items-start gap-4 p-4 rounded-2xl border transition-all text-left group",
                            intimacyLevel === level.id 
                              ? "bg-rose-500/10 border-rose-500/40" 
                              : "bg-white/5 border-transparent hover:bg-white/10",
                            isLocked && "opacity-80"
                          )}
                        >
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-active:scale-95",
                            intimacyLevel === level.id ? "bg-rose-500 text-white" : "bg-white/5 text-white/20",
                            isLocked && "bg-amber-500/10 text-amber-500"
                          )}>
                            {isLocked ? <Lock className="w-5 h-5" /> : <level.icon className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className={cn(
                              "font-bold text-sm mb-0.5 flex items-center gap-2",
                              intimacyLevel === level.id ? "text-white" : "text-white/60"
                            )}>
                              {level.label}
                              {isLocked && <span className="text-[10px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded font-black uppercase tracking-widest">Locked</span>}
                            </div>
                            <div className="text-xs text-white/40 leading-relaxed">{level.description}</div>
                          </div>
                          {intimacyLevel === level.id && !isLocked && (
                            <div className="ml-auto flex items-center justify-center w-5 h-5 bg-rose-500 rounded-full">
                              <Check className="w-3 h-3 text-white" strokeWidth={4} />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-4 pb-4">
                  <div className="flex items-center justify-between pl-1">
                    <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest">Categories</h3>
                    <div className="px-2 py-0.5 bg-rose-500/10 rounded text-[10px] font-black text-rose-500 uppercase">Host Only</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {CATEGORIES.map((cat) => {
                      const isLocked = !!cat.premium && !isPremium;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => toggleCategory(cat.id, isLocked)}
                          className={cn(
                            "flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all relative group",
                            categories.includes(cat.id)
                              ? "bg-rose-500/10 border-rose-500/40"
                              : "bg-white/5 border-transparent hover:bg-white/10"
                          )}
                        >
                          {isLocked && (
                            <div className="absolute top-2 right-2">
                              <Lock className="w-3 h-3 text-amber-500" />
                            </div>
                          )}
                          <div className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center transition-transform group-active:scale-95", 
                            categories.includes(cat.id) ? "bg-rose-500/20" : "bg-white/5",
                            isLocked && "bg-amber-500/10"
                          )}>
                            {isLocked ? (
                              <Sparkles className="w-4 h-4 text-amber-500" />
                            ) : (
                              <cat.icon className={cn("w-4 h-4", categories.includes(cat.id) ? "text-rose-500" : "text-white/20")} />
                            )}
                          </div>
                          <span className={cn(
                            "text-xs font-bold text-center",
                            categories.includes(cat.id) ? "text-white" : "text-white/40"
                          )}>
                            {cat.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {!isHost && (
              <div className="p-4 bg-white/5 rounded-2xl border border-white/5 text-center">
                <p className="text-xs text-white/40 italic">Only the host can modify room-wide settings like difficulty and categories.</p>
              </div>
            )}
          </div>

          <div className="p-6 bg-neutral-950/50">
            <button
              onClick={onClose}
              className="w-full py-4 bg-white text-black font-black rounded-2xl hover:bg-rose-500 hover:text-white transition-all shadow-xl"
            >
              Done
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
