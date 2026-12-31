import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, Check, X, Sparkles, Zap, ShieldCheck } from 'lucide-react';
import { cn } from '../lib/utils';
import { createCheckoutSession, enterAsGuest, loadGuest } from '../lib/api';

interface SpicyPassModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FEATURES = [
  {
    title: 'Unlock Extra Spicy Level',
    description: 'The ultimate intimacy level for the most daring players.',
    icon: Flame,
    color: 'text-rose-500'
  },
  {
    title: 'Spicy & Bold Categories',
    description: 'Access the boldest prompts in the circle, designed to push boundaries.',
    icon: Sparkles,
    color: 'text-amber-500'
  },
  {
    title: 'AI Custom Prompts',
    description: 'Extra custom truths and dares when the server prompt service is available.',
    icon: Zap,
    color: 'text-indigo-500'
  }
];

export default function SpicyPassModal({ isOpen, onClose }: SpicyPassModalProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [email, setEmail] = React.useState('');

  if (!isOpen) return null;

  const handlePaystackCheckout = async () => {
    setLoading(true);
    setError(null);
    try {
      const guest = loadGuest();
      if (!guest?.token) await enterAsGuest(guest?.name || 'Player', guest?.avatar);
      const data = await createCheckoutSession(email.trim());
      if (data.url) window.location.href = data.url;
      else throw new Error('Failed to create checkout session');
    } catch (err: any) {
      console.error('Checkout error:', err);
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      >
        <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose} />
        
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 40 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 40 }}
          className="relative w-full max-w-md bg-neutral-900 border border-rose-500/30 rounded-[3rem] overflow-hidden shadow-[0_0_50px_-12px_rgba(244,63,94,0.3)]"
        >
          {/* Header Image/Gradient */}
          <div className="h-48 bg-gradient-to-br from-rose-600 via-rose-500 to-orange-400 p-8 flex flex-col justify-end relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Flame className="w-32 h-32 rotate-12" />
            </div>
            <div className="absolute top-4 right-4">
               <button onClick={onClose} aria-label="Close Spicy Pass" className="p-2 bg-black/20 hover:bg-black/40 rounded-full text-white backdrop-blur-md transition-colors">
                 <X className="w-5 h-5" />
               </button>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-black/20 backdrop-blur-md rounded-full w-fit mb-3">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest">Premium Content</span>
            </div>
            <h2 className="text-4xl font-black text-white leading-tight">Spicy Pass</h2>
          </div>

          <div className="p-8 space-y-6">
            <div className="space-y-5">
              {FEATURES.map((feature, i) => (
                <div key={i} className="flex gap-4">
                  <div className={cn("w-10 h-10 rounded-2xl bg-white/5 flex items-center justify-center shrink-0 border border-white/10", feature.color)}>
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-white font-bold text-sm tracking-tight">{feature.title}</h4>
                    <p className="text-white/40 text-xs mt-1 leading-relaxed">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>

            {error && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-500 text-center">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="pass-email" className="text-[10px] font-black uppercase tracking-widest text-white/40 block">Email for Paystack receipt</label>
              <input id="pass-email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-bold focus:outline-none focus:border-rose-500" />
            </div>
            <div className="pt-4 space-y-4">
              <button
                onClick={handlePaystackCheckout}
                disabled={loading}
                className={cn(
                  "w-full py-5 text-black font-black rounded-2xl transition-all shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed",
                  loading ? "bg-neutral-800 text-white/50" : "bg-white hover:bg-rose-500 hover:text-white"
                )}
              >
                <span>{loading ? 'Opening Paystack...' : 'Unlock with Paystack — ₦1,500'}</span>
                {!loading && <Zap className="w-4 h-4 fill-current" />}
              </button>
              <p className="text-[10px] text-center text-white/20 px-8">
                Secure checkout via Paystack (card, transfer, USSD). Spicy Pass unlocks only after our server verifies your payment. If checkout is unavailable, no payment is taken.
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
