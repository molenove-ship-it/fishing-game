// Every sound is synthesised in WebAudio — no audio files, no network.
// The context is created on the first user gesture; M mutes everything.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol = 0.15, freq = 900, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    cast() { noise(0.35, 0.12, 1400); tone(320, 0.3, 'sine', 0.05, 640); },
    splash() { noise(0.28, 0.2, 700); tone(210, 0.18, 'sine', 0.1, 90); },
    bite() { tone(880, 0.09, 'square', 0.08); tone(1174, 0.12, 'square', 0.08, null, 0.09); },
    hook(perfect) {
      tone(perfect ? 1046 : 784, 0.14, 'triangle', 0.18);
      tone(perfect ? 1568 : 1046, 0.2, 'triangle', 0.16, null, 0.08);
      noise(0.15, 0.14, 1000);
    },
    reelTick() { tone(1500 + Math.random() * 300, 0.03, 'square', 0.03); },
    catchFish(tier) {
      const base = [523, 587, 698, 880][tier] || 523;
      [0, 4, 7, 12].forEach((semi, i) => {
        tone(base * Math.pow(2, semi / 12), 0.22, 'triangle', 0.16, null, i * 0.09);
      });
      noise(0.3, 0.12, 800);
    },
    snap() { noise(0.12, 0.25, 2400); tone(220, 0.3, 'sawtooth', 0.08, 60, 0.03); },
    escape() { tone(392, 0.25, 'sine', 0.1, 196); noise(0.2, 0.1, 600); },
    sell() { [1318, 1568, 2093].forEach((f, i) => tone(f, 0.14, 'square', 0.06, null, i * 0.07)); },
    buy() { tone(659, 0.12, 'triangle', 0.14); tone(988, 0.18, 'triangle', 0.14, null, 0.09); },
    dayEnd() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'sine', 0.12, null, i * 0.16)); },
  };
}
