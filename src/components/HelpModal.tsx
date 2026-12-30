import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, HelpCircle, Users, Zap, Shield, MessageSquare, Info } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const sections = [
    {
      title: "How to Play",
      icon: <Zap className="w-5 h-5 text-amber-400" />,
      content: [
        "1. Pick a Game Mode: 'Local Party' for one phone, or 'Online' to play with friends anywhere.",
        "2. Add Players: Enter names for everyone joining the circle.",
        "3. The Asker: On each turn, one player is the 'Asker'. They pick Truth or Dare.",
        "4. The Target: In 1-on-1, the Asker picks a specific target. In Group mode, everyone else answers!",
        "5. Respond: The target (1-on-1) or everyone except the asker (Group) answers on their own screen. You can always skip.",
        "6. React: Once submitted, everyone sees the result and can leave emoji reactions."
      ]
    },
    {
      title: "Game Modes",
      icon: <Users className="w-5 h-5 text-indigo-400" />,
      content: [
        "Local Party: Perfect for hanging out in person. Use the 'Playing As' switcher at the bottom to pass the phone between players.",
        "Online Multiplayer: Share your room code with friends. They join from their own devices; the room syncs every couple of seconds. Refreshing restores your room, but the host pressing Exit closes it for good, and rooms close after 2 hours inactive.",
        "1-on-1: A focused battle between two people. Roles switch after every response.",
        "Group Mode: One person asks, and the entire circle responds. Great for parties!"
      ]
    },
    {
      title: "FAQ",
      icon: <MessageSquare className="w-5 h-5 text-rose-400" />,
      content: [
        "Is it free? The core game is free. Spicy Pass is an optional one-time unlock for Level 3 and the Spicy category on your device.",
        "Can I play with strangers? Currently, you need a room code to join, so it's best for friends or couples.",
        "What are Intimacy Levels? Chill (1) is light, Medium (2) adds edge, and Extra Spicy (3, Spicy Pass) is bold adult conversation (18+). The Spicy category needs Medium or higher.",
        "Does it work offline? Local Party mode works without an internet connection if you've already loaded the app!"
      ]
    },
    {
      title: "Safety & Privacy",
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      content: [
        "SpicyCircle is intended for players aged 18 and over.",
        "Play responsibly and respect everyone's boundaries. You can always 'Skip' a dare if it feels uncomfortable.",
        "Rooms close permanently when the host exits or after 2 hours inactive, and a closed room cannot be reopened. Only play with people you trust — answers and photos you submit are shown to everyone in the room."
      ]
    }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/95"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-2xl bg-neutral-900 border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]" role="dialog" aria-modal="true" aria-label="Game guide"
          >
            {/* Header */}
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-500 rounded-xl flex items-center justify-center">
                  <HelpCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-white tracking-tight">Game Guide</h2>
                  <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Everything you need to know</p>
                </div>
              </div>
              <button
                onClick={onClose} aria-label="Close help"
                className="p-2 bg-white/5 hover:bg-white/10 text-white/40 rounded-full transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8 no-scrollbar">
              {sections.map((section, idx) => (
                <div key={idx} className="space-y-4">
                  <div className="flex items-center gap-2">
                    {section.icon}
                    <h3 className="text-lg font-bold text-white">{section.title}</h3>
                  </div>
                  <div className="grid gap-3">
                    {section.content.map((item, i) => (
                      <div key={i} className="flex gap-3 p-4 bg-white/5 border border-white/5 rounded-2xl">
                        <div className="w-5 h-5 bg-white/10 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold text-white/40">
                          {i + 1}
                        </div>
                        <p className="text-sm text-white/60 leading-relaxed">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="p-6 bg-rose-500/10 border border-rose-500/20 rounded-[2rem] text-center space-y-2">
                <Info className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                <h4 className="text-rose-500 font-black">Ready to start?</h4>
                <p className="text-sm text-rose-500/60">The best way to learn is to play. Grab some friends and enter the circle!</p>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-white/10 bg-black/40 text-center">
              <button
                onClick={onClose}
                className="w-full py-4 bg-white text-black font-black rounded-2xl hover:bg-white/90 transition-all"
              >
                Got it, let's play!
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
