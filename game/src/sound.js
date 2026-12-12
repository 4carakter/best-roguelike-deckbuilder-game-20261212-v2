// Tiny WebAudio sound effects: short oscillator beeps, no audio files, no network.
// Sound starts muted-safe: it only makes noise after the player first interacts, and M toggles it.
export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function beep(freq, duration, type, volume, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const start = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    playCard() { beep(520, 0.09, 'triangle', 0.12); beep(780, 0.08, 'triangle', 0.08, 0.05); },
    hit() { beep(160, 0.12, 'sawtooth', 0.1); },
    hurt() { beep(110, 0.2, 'sawtooth', 0.12); beep(82, 0.22, 'sawtooth', 0.1, 0.08); },
    win() { beep(523, 0.12, 'triangle', 0.12); beep(659, 0.12, 'triangle', 0.12, 0.1); beep(784, 0.2, 'triangle', 0.12, 0.2); },
    lose() { beep(220, 0.25, 'sine', 0.12); beep(165, 0.35, 'sine', 0.12, 0.2); },
    coin() { beep(988, 0.07, 'sine', 0.09); beep(1319, 0.12, 'sine', 0.09, 0.06); },
    click() { beep(440, 0.05, 'square', 0.05); },
  };
}
