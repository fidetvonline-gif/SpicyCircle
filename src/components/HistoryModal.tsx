import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, History, MessageSquare, Heart, Flame, User } from 'lucide-react';
import { Prompt } from '../types/game';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: {
    prompt: Prompt;
    responses: { [playerId: string]: { text?: string | null; image?: string | null } };
    reactions: { [playerId: string]: string };
  }[];
  players: { id: string; name: string }[];
}

export default function HistoryModal({ isOpen, onClose, history, players }: HistoryModalProps) {
  const getPlayerName = (id: string) => players.find(p => p.id === id)?.name || "Unknown Player";

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-md"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-2xl bg-neutral-900 border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center">
                  <History className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-white tracking-tight">Game History</h2>
                  <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">{history.length} Rounds Played</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 bg-white/5 hover:bg-white/10 text-white/40 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
              {history.length === 0 ? (
                <div className="text-center py-20 space-y-4">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto">
                    <MessageSquare className="w-8 h-8 text-white/20" />
                  </div>
                  <p className="text-white/40 font-medium tracking-tight">No history yet. Start playing!</p>
                </div>
              ) : (
                history.map((round, idx) => (
                  <div key={idx} className="space-y-3 p-5 bg-white/5 border border-white/5 rounded-3xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-3 opacity-20 group-hover:opacity-40 transition-opacity">
                      {round.prompt.type === 'truth' ? <Heart className="w-12 h-12 text-indigo-500" /> : <Flame className="w-12 h-12 text-rose-500" />}
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <span className={round.prompt.type === 'truth' ? "text-[10px] font-black uppercase tracking-widest text-indigo-400" : "text-[10px] font-black uppercase tracking-widest text-rose-400"}>
                        {round.prompt.type}
                      </span>
                      <span className="text-[10px] text-white/20">•</span>
                      <span className="text-[10px] text-white/40 font-bold uppercase tracking-widest">{round.prompt.category}</span>
                    </div>

                    <p className="text-lg font-bold text-white leading-tight pr-10">{round.prompt.text}</p>

                    <div className="space-y-2 pt-2 border-t border-white/5">
                      {Object.entries(round.responses).map(([pId, res]) => (
                        <div key={pId} className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <User className="w-3 h-3 text-white/40" />
                            <span className="text-xs font-bold text-white/60">{getPlayerName(pId)}</span>
                          </div>
                          <div className="p-3 bg-white/5 rounded-2xl border border-white/5">
                            <p className="text-sm text-white/80 italic">"{res.text || "No response"}"</p>
                            {res.image && (
                              <img src={res.image} alt="Proof" className="mt-2 rounded-xl max-h-32 object-cover" referrerPolicy="no-referrer" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {Object.keys(round.reactions).length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-2">
                        {Object.entries(round.reactions).map(([pId, emoji]) => (
                          <div key={pId} className="px-2 py-1 bg-white/5 rounded-full text-xs flex items-center gap-1 border border-white/5">
                            <span className="text-[10px] font-bold text-white/40">{getPlayerName(pId).split(' ')[0]}</span>
                            <span>{emoji}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-white/10 bg-black/40 text-center">
              <button
                onClick={onClose}
                className="w-full py-4 bg-white text-black font-black rounded-2xl hover:bg-white/90 transition-all"
              >
                Close History
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
