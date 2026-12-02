// Procedural sound only: short WebAudio bleeps and chimes, no audio files,
// no network. The context starts on the first user gesture; every sound is
// guarded so a game with audio blocked still plays silently.

let context = null;
let muted = false;
let birdTimer = 6;

function ensure() {
  if (context) return context;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  } catch {
    return null;
  }
  return context;
}

function tone(freq, when, dur, type, gain) {
  const ctx = ensure();
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, ctx.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + when + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

export function unlockAudio() { ensure(); }

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

export function playSound(kind) {
  if (muted) return;
  if (kind === 'plant') { tone(220, 0, 0.12, 'triangle', 0.12); tone(330, 0.07, 0.14, 'triangle', 0.1); }
  else if (kind === 'water') { tone(880, 0, 0.08, 'sine', 0.06); tone(660, 0.08, 0.08, 'sine', 0.06); tone(520, 0.16, 0.12, 'sine', 0.06); }
  else if (kind === 'harvest') { tone(523, 0, 0.1, 'triangle', 0.14); tone(659, 0.08, 0.1, 'triangle', 0.14); tone(784, 0.16, 0.18, 'triangle', 0.14); }
  else if (kind === 'coin') { tone(988, 0, 0.09, 'square', 0.05); tone(1319, 0.07, 0.16, 'square', 0.05); }
  else if (kind === 'error') { tone(160, 0, 0.16, 'sawtooth', 0.06); }
  else if (kind === 'day') { tone(392, 0, 0.14, 'triangle', 0.12); tone(523, 0.12, 0.14, 'triangle', 0.12); tone(659, 0.24, 0.22, 'triangle', 0.12); }
  else if (kind === 'shoo') { tone(700, 0, 0.07, 'square', 0.05); tone(900, 0.07, 0.07, 'square', 0.05); }
  else if (kind === 'refill') { tone(440, 0, 0.1, 'sine', 0.08); tone(554, 0.09, 0.14, 'sine', 0.08); }
  else if (kind === 'click') { tone(600, 0, 0.05, 'triangle', 0.07); }
}

/** Occasional soft birdsong while playing, on the world's clock. */
export function ambient(dt) {
  birdTimer -= dt;
  if (birdTimer <= 0) {
    birdTimer = 7 + Math.random() * 9;
    tone(1568, 0, 0.09, 'sine', 0.03);
    tone(1760, 0.11, 0.09, 'sine', 0.03);
  }
}
