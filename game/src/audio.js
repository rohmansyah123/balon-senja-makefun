// All sound is synthesised: burner roar from filtered noise, a soft
// harbour bell for deliveries, thunder rumble in storm cells. No files.

export function makeAudio() {
  let ctx = null, master = null, burnerGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Looping noise through a lowpass = the burner, gain follows the flame.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    burnerGain = ctx.createGain();
    burnerGain.gain.value = 0;
    src.connect(filter).connect(burnerGain).connect(master);
    src.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(master);
    o.start(); o.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    burner(level) {
      if (burnerGain) burnerGain.gain.setTargetAtTime(level * 0.34, ctx.currentTime, 0.08);
    },
    pickup() { tone(880, 0.16, 'sine', 0.16, 1320); },
    drop() { tone(520, 0.28, 'sine', 0.10, 240); },
    delivered(centre) {
      tone(659, 0.5, 'sine', 0.18);
      setTimeout(() => tone(centre > 0.8 ? 1318 : 988, 0.7, 'sine', 0.18), 110);
    },
    miss() { tone(196, 0.4, 'triangle', 0.16, 130); },
    hurt() { tone(110, 0.35, 'sawtooth', 0.12, 70); },
    sand() { tone(340, 0.2, 'triangle', 0.10, 520); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'sine', 0.16), i * 140)); },
    lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'triangle', 0.14), i * 180)); },
  };
}
