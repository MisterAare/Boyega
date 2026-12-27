let audioCtx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Synthesize steam catapult hiss + twin afterburner roar for Carrier Fighter Jets */
export function playJetLaunchAudio(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 2.6;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(160, now);
  filter.frequency.exponentialRampToValueAtTime(680, now + 0.9);
  filter.frequency.exponentialRampToValueAtTime(210, now + duration);
  filter.Q.value = 0.85;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.11, now + 0.45);
  gain.gain.exponentialRampToValueAtTime(0.17, now + 1.15);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration);
}

/** Synthesize punchy vertical rocket ignition & whoosh for Destroyer VLS Missiles */
export function playMissileLaunchAudio(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Punchy low thump ignition
  const thump = ctx.createOscillator();
  thump.type = 'triangle';
  thump.frequency.setValueAtTime(135, now);
  thump.frequency.exponentialRampToValueAtTime(42, now + 0.45);
  const tGain = ctx.createGain();
  tGain.gain.setValueAtTime(0.18, now);
  tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  thump.connect(tGain);
  tGain.connect(ctx.destination);
  thump.start(now);
  thump.stop(now + 0.52);

  // Rising supersonic rocket hiss
  const duration = 2.0;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(1950, now + 1.2);
  filter.Q.value = 1.1;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(0.15, now + 0.14);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration);
}

/** Synthesize rhythmic rotor spool & lift-off for Supply Ship Helicopters */
export function playHelicopterAudio(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 2.2;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(290, now);

  // Amplitude modulation for rotor blade chop
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(8, now);
  lfo.frequency.linearRampToValueAtTime(15, now + 1.5);
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.06;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.07, now);
  master.gain.linearRampToValueAtTime(0.11, now + 0.8);
  master.gain.exponentialRampToValueAtTime(0.001, now + duration);

  lfo.connect(lfoGain);
  lfoGain.connect(master.gain);
  noise.connect(filter);
  filter.connect(master);
  master.connect(ctx.destination);

  lfo.start(now);
  noise.start(now);
  lfo.stop(now + duration);
  noise.stop(now + duration);
}

/** Synthesize rising/falling Doppler bandpass jet roar for low-altitude Air Show flyovers */
export function playJetFlybyAudio(enabled: boolean, duration = 2.6): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.25;
  filter.frequency.setValueAtTime(980, now);
  filter.frequency.exponentialRampToValueAtTime(1450, now + duration * 0.34);
  filter.frequency.exponentialRampToValueAtTime(220, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + duration * 0.36);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration);
}

/** Synthesize brief muted pop cue for countermeasure flare release */
export function playFlarePopAudio(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.22;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(540, now);
  filter.frequency.exponentialRampToValueAtTime(180, now + duration);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + duration);
}

