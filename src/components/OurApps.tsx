import React from 'react';
import { LayoutGrid } from 'lucide-react';

const APPS = [
  { name: 'FideTV', href: 'https://fidetv.online' },
  { name: 'Attendix', href: 'https://attendixv2.fidetv.online' },
  { name: 'UKADA', href: 'https://ukada.fidetv.online' },
  { name: 'SpicyCircle', href: 'https://spicycircle.fidetv.online', current: true },
  { name: 'WhatsApp Manager', href: 'https://whatsapp.fidetv.online' },
  { name: 'Style Hub', href: 'https://fashionstore.fidetv.online' },
  { name: 'Portfolio', href: 'https://fidelissibe.fidetv.online' },
] as const;

/**
 * Discreet FideTV app switcher for the home/lobby footer only.
 * Deliberately not rendered inside GameRoom so it never interrupts play
 * or risks a player leaving a live room by accident.
 */
export default function OurApps() {
  return (
    <nav aria-label="Our Apps" className="mt-4 flex flex-col items-center gap-2">
      <a
        href="https://fidetv.online/apps"
        className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-white/35 transition-colors hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-full px-2 py-1"
      >
        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
        Our Apps
      </a>
      <ul className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 max-w-md">
        {APPS.map((app, i) => (
          <li key={app.href} className="flex items-center">
            {i > 0 && <span aria-hidden="true" className="text-white/15 text-[10px]">·</span>}
            <a
              href={app.href}
              aria-current={'current' in app && app.current ? 'page' : undefined}
              className={`px-1.5 py-0.5 text-[11px] font-medium rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                'current' in app && app.current
                  ? 'text-rose-400'
                  : 'text-white/35 hover:text-white/80'
              }`}
            >
              {app.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
