const audioCtx = typeof window !== 'undefined' ? new (window.AudioContext || (window as any).webkitAudioContext)() : null;

function playTone(freq: number, type: OscillatorType, duration: number, volume: number) {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

export const sounds = {
  spin: () => {
    playTone(440, 'sine', 0.1, 0.1);
    setTimeout(() => playTone(554.37, 'sine', 0.1, 0.1), 50);
  },
  complete: () => {
    playTone(523.25, 'sine', 0.3, 0.1);
    setTimeout(() => playTone(659.25, 'sine', 0.3, 0.1), 100);
    setTimeout(() => playTone(783.99, 'sine', 0.5, 0.1), 200);
  },
  start: () => {
    playTone(392, 'sine', 0.5, 0.1);
    setTimeout(() => playTone(523.25, 'sine', 0.5, 0.1), 150);
  },
  notification: () => {
    playTone(880, 'sine', 0.1, 0.05);
    setTimeout(() => playTone(1320, 'sine', 0.1, 0.05), 80);
  },
  click: () => {
    playTone(1000, 'sine', 0.05, 0.05);
  }
};
