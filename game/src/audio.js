// GEARWORKS sound: every effect is synthesised with WebAudio — no audio files,
// so the game stays a handful of static files and plays offline.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain = 0.15, lowpass = 1200, delay = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A soft wooden thud, scaled by impact strength 0..1. */
    thud(strength = 0.5) {
      tone(140 - strength * 60, 0.12, 'triangle', 0.05 + strength * 0.14, 60);
      noise(0.06, 0.03 + strength * 0.08, 900);
    },
    click() { tone(900, 0.05, 'square', 0.05, 500); },
    place() { tone(520, 0.09, 'triangle', 0.1, 340); },
    spring() { tone(300, 0.18, 'sine', 0.1, 900); },
    portal() { tone(700, 0.25, 'sine', 0.1, 1400); },
    explosion() {
      noise(0.5, 0.3, 500);
      tone(90, 0.4, 'sine', 0.25, 35);
    },
    bell() {
      tone(1180, 0.9, 'sine', 0.16);
      tone(1760, 0.7, 'sine', 0.08, null, 0.02);
    },
    gearClick() { tone(220, 0.04, 'square', 0.04, 180); },
    /** Win fanfare: a rising little arpeggio. */
    fanfare() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.12, null, i * 0.11));
      tone(1319, 0.4, 'triangle', 0.1, null, 0.48);
    },
    domino() { tone(700 + Math.random() * 300, 0.05, 'triangle', 0.06, 400); },
  };
}
