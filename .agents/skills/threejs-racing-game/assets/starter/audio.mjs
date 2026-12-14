// Build the loop on the browser's audio clock. Call only from a user gesture.
export function makeAudio() {
  const ctx = new AudioContext();
  const bus = ctx.createGain(), engine = ctx.createOscillator();
  const motor = ctx.createGain(), music = ctx.createGain(), filter = ctx.createBiquadFilter();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  engine.type = 'sawtooth';
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  motor.gain.value = 0.09;
  engine.connect(filter).connect(motor).connect(bus);
  engine.start();

  // An original eight-beat bass motif with a short descending kick.
  const notes = [110,165,220,165,131,196,247,196,98,147,196,147,82,123,165,196];
  const beat = 60 / 128;
  const buf = ctx.createBuffer(1, Math.round(ctx.sampleRate * beat * 8), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate, p = t % (beat / 2), q = t % beat;
    const freq = notes[Math.floor(t * 2 / beat) % notes.length];
    const env = Math.min(1, p * 150, (beat / 2 - p) * 130) * Math.exp(-p * 10);
    const kick = Math.sin(2 * Math.PI * (49 * q + 2.6 * (1 - Math.exp(-q * 42))));
    data[i] = 0.45 * env * Math.sin(2 * Math.PI * freq * p) + 0.5 * kick * Math.exp(-q * 22);
  }
  const score = ctx.createBufferSource();
  score.buffer = buf;
  score.loop = true;
  score.connect(music).connect(bus);
  score.start();
  const set = (param, value) => param.setTargetAtTime(value, ctx.currentTime, 0.04);
  return {
    resume() { return ctx.resume(); },
    volume(on) { set(bus.gain, on ? 0.8 : 0); },
    update(g) {
      const ratio = g.v < 19 ? 285 : g.v < 27 ? 220 : 178;
      const rpm = Math.min(7600, Math.max(1100, g.v * ratio + g.slide * 500));
      set(engine.frequency, rpm * 2 / 60);
      set(filter.frequency, 260 + rpm * 0.089 + (g.boost > 0 ? 550 : 0));
      set(motor.gain, g.y > 0 ? 0.035 : g.boost > 0 ? 0.13 : 0.08);
      set(music.gain, g.impact > 0 ? 0.11 : 0.22);
    }
  };
}
