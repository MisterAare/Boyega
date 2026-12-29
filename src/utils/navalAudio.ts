import type { FpvMode } from '../data/fleetData';

export type JetAudioPhase = 'spool' | 'catapult' | 'climb' | 'cruise';
export type HeloAudioPhase = 'spool' | 'hover' | 'depart' | 'patrol';

export interface RadioCommsEvent {
  callsign: string;
  text: string;
  channel: 'VHF' | 'UHF' | '1MC' | 'INTERCOM';
  active: boolean;
}

interface RadioLine {
  callsign: string;
  text: string;
  channel: RadioCommsEvent['channel'];
  pitch: number;
  rate: number;
}

const JET_CRUISE_LINES: RadioLine[] = [
  { callsign: 'STRIKE CTRL', text: 'Eagle One, Strike Control, angels two zero, picture clean out to eight zero miles.', channel: 'UHF', pitch: 0.84, rate: 1.06 },
  { callsign: 'EAGLE 1', text: 'Eagle One copies, radar clear, holding starboard orbit over Mother.', channel: 'UHF', pitch: 0.92, rate: 1.08 },
  { callsign: 'EAGLE 2', text: 'Eagle Two, visual on Lead, tucked in tight off the right wing.', channel: 'UHF', pitch: 0.96, rate: 1.06 },
  { callsign: 'HAWKEYE 1', text: 'Hawkeye One on station, bogey dope negative, all tracks friendly.', channel: 'UHF', pitch: 0.78, rate: 1.03 },
  { callsign: 'MOTHER', text: 'Eagle One, Mother holds you bearing zero four zero, state six point two.', channel: 'UHF', pitch: 0.86, rate: 1.05 },
];

const HELO_PATROL_LINES: RadioLine[] = [
  { callsign: 'REDCROWN', text: 'Seahawk Two, Redcrown, contact bearing one one zero, track Sierra four.', channel: 'UHF', pitch: 0.82, rate: 1.04 },
  { callsign: 'SEAHAWK 2', text: 'Seahawk Two copies, descending to search altitude over the starboard screen.', channel: 'UHF', pitch: 0.92, rate: 1.04 },
  { callsign: 'BOSS', text: 'Seahawk Two, Air Boss, deck remains green for recovery on your call.', channel: 'UHF', pitch: 0.74, rate: 1.0 },
  { callsign: 'SEAHAWK 2', text: 'Seahawk Two, ops normal, fuel state three point eight, sector Bravo clear.', channel: 'UHF', pitch: 0.9, rate: 1.03 },
];

const BRIDGE_CHATTER_LINES: RadioLine[] = [
  { callsign: 'LOOKOUT 1', text: 'Bridge, Lookout One, surface contact bearing zero four five, range six miles.', channel: 'INTERCOM', pitch: 0.94, rate: 1.05 },
  { callsign: 'TAO', text: 'Bridge, Tactical Action Officer, Destroyer Vanguard reports all VLS cells green.', channel: 'VHF', pitch: 0.8, rate: 1.01 },
  { callsign: 'PRI-FLY', text: 'Primary Fly to Bridge, wind over the deck two eight knots, green deck.', channel: 'VHF', pitch: 0.9, rate: 1.06 },
  { callsign: 'HELM', text: 'Bridge, Helm, steady on course zero zero zero, rudder amidships.', channel: 'INTERCOM', pitch: 0.86, rate: 1.0 },
  { callsign: 'CRUSADER 2', text: 'Bridge, Crusader Two requests permission to shift station starboard.', channel: 'VHF', pitch: 0.95, rate: 1.03 },
  { callsign: 'CAPTAIN', text: 'Bridge aye, Crusader Two, you are cleared to maneuver starboard screen. Maintain speed two two knots.', channel: 'VHF', pitch: 0.72, rate: 0.96 },
  { callsign: 'COMBAT', text: 'Bridge, Combat Information, Seahawk Two steady in patrol orbit, no subsurface threats.', channel: 'INTERCOM', pitch: 0.82, rate: 1.04 },
  { callsign: 'QUARTERMASTER', text: 'Bridge, Quartermaster, deep water confirmed, all stations stand by.', channel: 'INTERCOM', pitch: 0.88, rate: 1.01 },
];

let audioCtx: AudioContext | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
let sharedBrownBuf: AudioBuffer | null = null;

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

function getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) return sharedNoiseBuf;
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  sharedNoiseBuf = buf;
  return buf;
}

function getBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedBrownBuf && sharedBrownBuf.sampleRate === ctx.sampleRate) return sharedBrownBuf;
  const len = ctx.sampleRate * 3;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.03 * w) / 1.03;
    data[i] = last * 3.1;
  }
  sharedBrownBuf = buf;
  return buf;
}

let lastRadioCaption: RadioCommsEvent | null = null;

function emitRadioCaption(event: RadioCommsEvent): void {
  lastRadioCaption = event.active ? event : null;
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<RadioCommsEvent>('radio-comms-update', { detail: event }));
}

export function getActiveRadioCaption(): RadioCommsEvent | null {
  return lastRadioCaption;
}

function clearRadioCaption(): void {
  emitRadioCaption({ callsign: '', text: '', channel: 'VHF', active: false });
}

/** Synthesize steam catapult hiss + twin afterburner roar for Carrier Fighter Jets */
export function playJetLaunchAudio(enabled: boolean): void {
  if (!enabled) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 2.6;
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);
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

  const duration = 2.0;
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);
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
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(290, now);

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
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);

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
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);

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

/** Short VHF/UHF mic-key squelch chirp before/after radio calls */
function playSquelchClick(ctx: AudioContext, end = false): void {
  const now = ctx.currentTime;
  const dur = end ? 0.09 : 0.11;
  const noise = ctx.createBufferSource();
  noise.buffer = getWhiteNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(end ? 1900 : 2150, now);
  bp.Q.value = 2.6;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(end ? 0.036 : 0.045, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + dur);

  if (!end) {
    // Crisp soft PTT chirp
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.018, now + 0.008);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}

/** Crisp cockpit caution/ready tone or ship 1MC chime */
function playCockpitTone(ctx: AudioContext, kind: 'catReady' | 'radarPing' | '1mc' | 'sonar'): void {
  const now = ctx.currentTime;
  if (kind === 'catReady') {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1120, now + 0.085);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.024, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } else if (kind === '1mc') {
    [523.25, 659.25].forEach((freq, i) => {
      const t = now + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  } else if (kind === 'sonar') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1640, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.014, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);
  } else {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.016, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}

interface ActiveLoop {
  mode: FpvMode;
  master: GainNode;
  stops: Array<{ stop: () => void }>;
  // Dynamic modulation handles
  jetFilter?: BiquadFilterNode;
  jetGain?: GainNode;
  jetTurbine?: OscillatorNode;
  jetTurbineGain?: GainNode;
  heloLfo?: OscillatorNode;
  heloLfoGain?: GainNode;
  heloFilter?: BiquadFilterNode;
  heloGain?: GainNode;
  heloWhine?: OscillatorNode;
  heloWhineGain?: GainNode;
  bridgeWindFilter?: BiquadFilterNode;
  bridgeWindGain?: GainNode;
}

let activeLoop: ActiveLoop | null = null;
let currentMode: FpvMode = 'none';
let currentEnabled = false;
let chatterTimer = 0;
let pingTimer = 0;
let clearCaptionTimer = 0;
let lastJetPhase: JetAudioPhase | '' = '';
let lastHeloPhase: HeloAudioPhase | '' = '';
let jetLineIdx = 0;
let heloLineIdx = 0;
let bridgeLineIdx = 0;
let speechReady = false;
let cachedVoices: SpeechSynthesisVoice[] = [];
let commsSeq = 0;

function loadVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    cachedVoices = window.speechSynthesis.getVoices() || [];
    speechReady = cachedVoices.length > 0;
  } catch {
    speechReady = false;
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

const MALE_VOICE_RE =
  /\b(male|david|mark|guy|george|richard|eric|andrew|brian|christopher|steffan|ryan|connor|liam|william|james|roger|davis|tony|jason|daniel|alex|aaron|arthur|fred|oliver|gordon|tom|lee|nathan|rishi|evan|reed|rocko|eddy|ralph|grandpa|bruce|junior|thomas|peter|charles|paul|michael|john|matthew)\b/i;

const FEMALE_VOICE_RE =
  /\b(female|samantha|victoria|karen|moira|tessa|fiona|kate|serena|allison|ava|susan|zira|hazel|aria|jenny|libby|sonia|natasha|neerja|shelley|sandy|flo|kathy|nicky|veena|martha|catherine|emma|michelle|sara|ana|clara|emily|allison|linda|heather|monica|alice|melinda|google us english|google uk english female)\b/i;

function pickMaleEnglishVoice(offset: number): { voice: SpeechSynthesisVoice | null; isKnownMale: boolean } {
  if (!speechReady) loadVoices();
  const en = cachedVoices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!en.length) return { voice: null, isKnownMale: false };

  const confirmedMale = en.filter((v) => MALE_VOICE_RE.test(v.name) && !FEMALE_VOICE_RE.test(v.name));
  if (confirmedMale.length > 0) {
    return { voice: confirmedMale[offset % confirmedMale.length], isKnownMale: true };
  }

  const nonFemale = en.filter((v) => !FEMALE_VOICE_RE.test(v.name));
  if (nonFemale.length > 0) {
    return { voice: nonFemale[offset % nonFemale.length], isKnownMale: false };
  }

  return { voice: en[0], isKnownMale: false };
}

function cancelSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

function clearTimers(): void {
  if (typeof window === 'undefined') return;
  if (chatterTimer) {
    window.clearTimeout(chatterTimer);
    chatterTimer = 0;
  }
  if (pingTimer) {
    window.clearTimeout(pingTimer);
    pingTimer = 0;
  }
  if (clearCaptionTimer) {
    window.clearTimeout(clearCaptionTimer);
    clearCaptionTimer = 0;
  }
}

function stopLoop(): void {
  commsSeq += 1;
  clearTimers();
  cancelSpeech();
  clearRadioCaption();
  lastJetPhase = '';
  lastHeloPhase = '';

  if (!activeLoop) return;
  const loop = activeLoop;
  activeLoop = null;
  const ctx = audioCtx;
  if (ctx) {
    const now = ctx.currentTime;
    try {
      loop.master.gain.cancelScheduledValues(now);
      loop.master.gain.setValueAtTime(Math.max(0.0001, loop.master.gain.value), now);
      loop.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    } catch {
      // ignore param errors
    }
    window.setTimeout(() => {
      for (const s of loop.stops) {
        try {
          s.stop();
        } catch {
          // already stopped
        }
      }
      try {
        loop.master.disconnect();
      } catch {
        // already disconnected
      }
    }, 200);
  }
}

function speakRadioLine(line: RadioLine, voiceSeed = 0, onDone?: () => void): void {
  if (!currentEnabled || currentMode === 'none') return;
  const ctx = ensureCtx();
  const seq = ++commsSeq;
  if (ctx) {
    if (line.channel === '1MC') playCockpitTone(ctx, '1mc');
    else playSquelchClick(ctx, false);
  }

  emitRadioCaption({ callsign: line.callsign, text: line.text, channel: line.channel, active: true });

  const finish = () => {
    if (seq !== commsSeq) return;
    if (audioCtx && currentEnabled && line.channel !== '1MC') {
      playSquelchClick(audioCtx, true);
    }
    if (clearCaptionTimer) window.clearTimeout(clearCaptionTimer);
    clearCaptionTimer = window.setTimeout(() => {
      if (seq === commsSeq) clearRadioCaption();
    }, 650);
    onDone?.();
  };

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      cancelSpeech();
      const utter = new SpeechSynthesisUtterance(line.text);
      utter.lang = 'en-US';
      utter.volume = 0.62;
      const { voice: v, isKnownMale } = pickMaleEnglishVoice(voiceSeed);
      utter.pitch = isKnownMale ? Math.min(0.96, Math.max(0.68, line.pitch)) : Math.min(0.76, Math.max(0.62, line.pitch * 0.78));
      utter.rate = line.rate;
      if (v) utter.voice = v;

      let settled = false;
      const safeFinish = () => {
        if (settled) return;
        settled = true;
        finish();
      };
      utter.onend = safeFinish;
      utter.onerror = safeFinish;
      window.speechSynthesis.speak(utter);

      // Fallback timer in case browser suppresses onend callback
      window.setTimeout(safeFinish, Math.max(3200, line.text.length * 75));
      return;
    } catch {
      // Fall through to caption-only duration
    }
  }

  window.setTimeout(finish, Math.max(2600, line.text.length * 55));
}

function scheduleNextChatter(mode: FpvMode, delayMs: number): void {
  if (chatterTimer) window.clearTimeout(chatterTimer);
  if (!currentEnabled || currentMode !== mode || mode === 'none') return;

  chatterTimer = window.setTimeout(() => {
    if (!currentEnabled || currentMode !== mode) return;
    if (mode === 'jetPilot') {
      const line = JET_CRUISE_LINES[jetLineIdx % JET_CRUISE_LINES.length];
      jetLineIdx += 1;
      speakRadioLine(line, jetLineIdx, () => scheduleNextChatter(mode, 7800 + Math.random() * 3200));
    } else if (mode === 'heloPilot') {
      const line = HELO_PATROL_LINES[heloLineIdx % HELO_PATROL_LINES.length];
      heloLineIdx += 1;
      speakRadioLine(line, heloLineIdx + 1, () => scheduleNextChatter(mode, 8400 + Math.random() * 3500));
    } else if (mode === 'carrierCaptain') {
      const line = BRIDGE_CHATTER_LINES[bridgeLineIdx % BRIDGE_CHATTER_LINES.length];
      bridgeLineIdx += 1;
      speakRadioLine(line, bridgeLineIdx, () => scheduleNextChatter(mode, 6200 + Math.random() * 2800));
    }
  }, delayMs);
}

function scheduleCockpitPings(mode: FpvMode): void {
  if (pingTimer) window.clearTimeout(pingTimer);
  if (!currentEnabled || currentMode !== mode || mode === 'none') return;

  const interval = mode === 'carrierCaptain' ? 5200 + Math.random() * 3600 : 7500 + Math.random() * 4500;
  pingTimer = window.setTimeout(() => {
    if (!currentEnabled || currentMode !== mode) return;
    const ctx = ensureCtx();
    if (ctx) {
      playCockpitTone(ctx, mode === 'carrierCaptain' ? 'sonar' : 'radarPing');
    }
    scheduleCockpitPings(mode);
  }, interval);
}

function startJetLoop(ctx: AudioContext): ActiveLoop {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.95, now + 0.25);
  master.connect(ctx.destination);

  // Cockpit canopy wind & muffled twin-jet rush
  const jetNoise = ctx.createBufferSource();
  jetNoise.buffer = getBrownNoiseBuffer(ctx);
  jetNoise.loop = true;
  const jetFilter = ctx.createBiquadFilter();
  jetFilter.type = 'bandpass';
  jetFilter.frequency.setValueAtTime(280, now);
  jetFilter.Q.value = 0.7;
  const jetGain = ctx.createGain();
  jetGain.gain.setValueAtTime(0.06, now);
  jetNoise.connect(jetFilter);
  jetFilter.connect(jetGain);
  jetGain.connect(master);

  // Soft turbine spool harmonic inside helmet/canopy
  const jetTurbine = ctx.createOscillator();
  jetTurbine.type = 'sawtooth';
  jetTurbine.frequency.setValueAtTime(220, now);
  const turbLp = ctx.createBiquadFilter();
  turbLp.type = 'lowpass';
  turbLp.frequency.setValueAtTime(640, now);
  const jetTurbineGain = ctx.createGain();
  jetTurbineGain.gain.setValueAtTime(0.012, now);
  jetTurbine.connect(turbLp);
  turbLp.connect(jetTurbineGain);
  jetTurbineGain.connect(master);

  // Subtle steady VHF cockpit static floor
  const radioNoise = ctx.createBufferSource();
  radioNoise.buffer = getWhiteNoiseBuffer(ctx);
  radioNoise.loop = true;
  const radioBp = ctx.createBiquadFilter();
  radioBp.type = 'bandpass';
  radioBp.frequency.setValueAtTime(1850, now);
  radioBp.Q.value = 1.4;
  const radioGain = ctx.createGain();
  radioGain.gain.setValueAtTime(0.0038, now);
  radioNoise.connect(radioBp);
  radioBp.connect(radioGain);
  radioGain.connect(master);

  jetNoise.start(now);
  jetTurbine.start(now);
  radioNoise.start(now);

  return {
    mode: 'jetPilot',
    master,
    stops: [jetNoise, jetTurbine, radioNoise],
    jetFilter,
    jetGain,
    jetTurbine,
    jetTurbineGain,
  };
}

function startHeloLoop(ctx: AudioContext): ActiveLoop {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.95, now + 0.25);
  master.connect(ctx.destination);

  // Main rotor blade chop (whop-whop-whop) via LFO amplitude modulation
  const rotorNoise = ctx.createBufferSource();
  rotorNoise.buffer = getBrownNoiseBuffer(ctx);
  rotorNoise.loop = true;
  const heloFilter = ctx.createBiquadFilter();
  heloFilter.type = 'lowpass';
  heloFilter.frequency.setValueAtTime(210, now);

  const heloGain = ctx.createGain();
  heloGain.gain.setValueAtTime(0.11, now);

  const heloLfo = ctx.createOscillator();
  heloLfo.type = 'sine';
  heloLfo.frequency.setValueAtTime(5.2, now);
  const heloLfoGain = ctx.createGain();
  heloLfoGain.gain.setValueAtTime(0.075, now);

  heloLfo.connect(heloLfoGain);
  heloLfoGain.connect(heloGain.gain);
  rotorNoise.connect(heloFilter);
  heloFilter.connect(heloGain);
  heloGain.connect(master);

  // Turboshaft / gearbox whine
  const heloWhine = ctx.createOscillator();
  heloWhine.type = 'triangle';
  heloWhine.frequency.setValueAtTime(165, now);
  const whineLp = ctx.createBiquadFilter();
  whineLp.type = 'lowpass';
  whineLp.frequency.setValueAtTime(480, now);
  const heloWhineGain = ctx.createGain();
  heloWhineGain.gain.setValueAtTime(0.011, now);
  heloWhine.connect(whineLp);
  whineLp.connect(heloWhineGain);
  heloWhineGain.connect(master);

  rotorNoise.start(now);
  heloLfo.start(now);
  heloWhine.start(now);

  return {
    mode: 'heloPilot',
    master,
    stops: [rotorNoise, heloLfo, heloWhine],
    heloLfo,
    heloLfoGain,
    heloFilter,
    heloGain,
    heloWhine,
    heloWhineGain,
  };
}

function startBridgeLoop(ctx: AudioContext): ActiveLoop {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.95, now + 0.3);
  master.connect(ctx.destination);

  // Soft sea wind rushing past open bridge wing
  const wind = ctx.createBufferSource();
  wind.buffer = getBrownNoiseBuffer(ctx);
  wind.loop = true;
  const bridgeWindFilter = ctx.createBiquadFilter();
  bridgeWindFilter.type = 'bandpass';
  bridgeWindFilter.frequency.setValueAtTime(340, now);
  bridgeWindFilter.Q.value = 0.55;
  const bridgeWindGain = ctx.createGain();
  bridgeWindGain.gain.setValueAtTime(0.055, now);
  wind.connect(bridgeWindFilter);
  bridgeWindFilter.connect(bridgeWindGain);
  bridgeWindGain.connect(master);

  // Subtle low-end carrier hull / bow-wave hum
  const hullHum = ctx.createOscillator();
  hullHum.type = 'sine';
  hullHum.frequency.setValueAtTime(64, now);
  const hullGain = ctx.createGain();
  hullGain.gain.setValueAtTime(0.018, now);
  hullHum.connect(hullGain);
  hullGain.connect(master);

  // Quiet VHF bridge guard radio bed
  const vhfNoise = ctx.createBufferSource();
  vhfNoise.buffer = getWhiteNoiseBuffer(ctx);
  vhfNoise.loop = true;
  const vhfBp = ctx.createBiquadFilter();
  vhfBp.type = 'bandpass';
  vhfBp.frequency.setValueAtTime(1600, now);
  vhfBp.Q.value = 1.6;
  const vhfGain = ctx.createGain();
  vhfGain.gain.setValueAtTime(0.003, now);
  vhfNoise.connect(vhfBp);
  vhfBp.connect(vhfGain);
  vhfGain.connect(master);

  wind.start(now);
  hullHum.start(now);
  vhfNoise.start(now);

  return {
    mode: 'carrierCaptain',
    master,
    stops: [wind, hullHum, vhfNoise],
    bridgeWindFilter,
    bridgeWindGain,
  };
}

/** Sync continuous FPV ambience & radio callsign chatter with active mode and audioEnabled state */
export function syncFpvAudioState(mode: FpvMode, enabled: boolean): void {
  if (mode === currentMode && enabled === currentEnabled) return;
  const modeChanged = mode !== currentMode;
  currentMode = mode;
  currentEnabled = enabled;

  if (!enabled || mode === 'none') {
    stopLoop();
    return;
  }

  const ctx = ensureCtx();
  if (!ctx) return;

  if (!activeLoop || activeLoop.mode !== mode || modeChanged) {
    stopLoop();
    // stopLoop resets lastJetPhase/lastHeloPhase & timers; restore active state
    currentMode = mode;
    currentEnabled = enabled;
    if (mode === 'jetPilot') {
      activeLoop = startJetLoop(ctx);
      playCockpitTone(ctx, 'catReady');
      scheduleCockpitPings('jetPilot');
    } else if (mode === 'heloPilot') {
      activeLoop = startHeloLoop(ctx);
      scheduleCockpitPings('heloPilot');
    } else if (mode === 'carrierCaptain') {
      activeLoop = startBridgeLoop(ctx);
      scheduleCockpitPings('carrierCaptain');
      speakRadioLine(
        {
          callsign: 'OOD',
          text: 'Captain on the bridge. Course zero zero zero, speed two two knots, all escorts in station.',
          channel: '1MC',
          pitch: 0.84,
          rate: 1.03,
        },
        0,
        () => scheduleNextChatter('carrierCaptain', 3400),
      );
    }
  }
}

/** Dynamically shape Jet Pilot turbine, afterburner, and catapult launch radio calls */
export function updateJetAudioPhase(phase: JetAudioPhase, airspeedKts = 340): void {
  if (!currentEnabled || !activeLoop || activeLoop.mode !== 'jetPilot' || !audioCtx) return;
  const now = audioCtx.currentTime;
  const speedNorm = Math.min(1, Math.max(0, airspeedKts / 380));

  if (activeLoop.jetFilter && activeLoop.jetGain && activeLoop.jetTurbine && activeLoop.jetTurbineGain) {
    if (phase === 'spool') {
      activeLoop.jetFilter.frequency.setTargetAtTime(240 + speedNorm * 400, now, 0.14);
      activeLoop.jetGain.gain.setTargetAtTime(0.085, now, 0.15);
      activeLoop.jetTurbine.frequency.setTargetAtTime(235 + speedNorm * 220, now, 0.14);
      activeLoop.jetTurbineGain.gain.setTargetAtTime(0.022, now, 0.14);
    } else if (phase === 'catapult') {
      activeLoop.jetFilter.frequency.setTargetAtTime(640 + speedNorm * 320, now, 0.12);
      activeLoop.jetGain.gain.setTargetAtTime(0.145, now, 0.09);
      activeLoop.jetTurbine.frequency.setTargetAtTime(495, now, 0.12);
      activeLoop.jetTurbineGain.gain.setTargetAtTime(0.028, now, 0.1);
    } else if (phase === 'climb') {
      activeLoop.jetFilter.frequency.setTargetAtTime(480, now, 0.25);
      activeLoop.jetGain.gain.setTargetAtTime(0.105, now, 0.25);
      activeLoop.jetTurbine.frequency.setTargetAtTime(410, now, 0.28);
      activeLoop.jetTurbineGain.gain.setTargetAtTime(0.018, now, 0.25);
    } else {
      activeLoop.jetFilter.frequency.setTargetAtTime(360 + speedNorm * 90, now, 0.3);
      activeLoop.jetGain.gain.setTargetAtTime(0.072, now, 0.3);
      activeLoop.jetTurbine.frequency.setTargetAtTime(325, now, 0.3);
      activeLoop.jetTurbineGain.gain.setTargetAtTime(0.012, now, 0.3);
    }
  }

  if (phase !== lastJetPhase) {
    lastJetPhase = phase;
    if (phase === 'spool') {
      speakRadioLine(
        {
          callsign: 'SHOOTER',
          text: 'Eagle One, catapult one armed, tension good, cleared for launch.',
          channel: 'UHF',
          pitch: 0.8,
          rate: 1.12,
        },
        0,
      );
    } else if (phase === 'catapult') {
      speakRadioLine(
        {
          callsign: 'EAGLE 1',
          text: 'Eagle One rolling, full afterburner!',
          channel: 'UHF',
          pitch: 0.92,
          rate: 1.14,
        },
        1,
      );
    } else if (phase === 'climb') {
      speakRadioLine(
        {
          callsign: 'DEPARTURE',
          text: 'Eagle One, airborne, positive rate, climb angels two zero.',
          channel: 'UHF',
          pitch: 0.84,
          rate: 1.08,
        },
        2,
        () => scheduleNextChatter('jetPilot', 4800),
      );
    } else if (phase === 'cruise' && !chatterTimer) {
      scheduleNextChatter('jetPilot', 1800);
    }
  }
}

/** Dynamically shape Helo Pilot rotor blade chop, torque whine, and lift-off radio calls */
export function updateHeloAudioPhase(phase: HeloAudioPhase, rotorNrPct = 100): void {
  if (!currentEnabled || !activeLoop || activeLoop.mode !== 'heloPilot' || !audioCtx) return;
  const now = audioCtx.currentTime;
  const nrNorm = Math.min(1, Math.max(0.32, rotorNrPct / 100));

  if (
    activeLoop.heloLfo &&
    activeLoop.heloLfoGain &&
    activeLoop.heloFilter &&
    activeLoop.heloGain &&
    activeLoop.heloWhine &&
    activeLoop.heloWhineGain
  ) {
    if (phase === 'spool') {
      activeLoop.heloLfo.frequency.setTargetAtTime(4.5 + nrNorm * 6.5, now, 0.16);
      activeLoop.heloLfoGain.gain.setTargetAtTime(0.06 + nrNorm * 0.04, now, 0.18);
      activeLoop.heloFilter.frequency.setTargetAtTime(175 + nrNorm * 135, now, 0.18);
      activeLoop.heloGain.gain.setTargetAtTime(0.095 + nrNorm * 0.045, now, 0.18);
      activeLoop.heloWhine.frequency.setTargetAtTime(150 + nrNorm * 115, now, 0.18);
      activeLoop.heloWhineGain.gain.setTargetAtTime(0.014, now, 0.18);
    } else if (phase === 'hover') {
      // Heavy deep blade-slap lift-off thump & torque surge
      activeLoop.heloLfo.frequency.setTargetAtTime(11.4, now, 0.15);
      activeLoop.heloLfoGain.gain.setTargetAtTime(0.115, now, 0.15);
      activeLoop.heloFilter.frequency.setTargetAtTime(340, now, 0.16);
      activeLoop.heloGain.gain.setTargetAtTime(0.155, now, 0.14);
      activeLoop.heloWhine.frequency.setTargetAtTime(282, now, 0.18);
      activeLoop.heloWhineGain.gain.setTargetAtTime(0.02, now, 0.16);
    } else if (phase === 'depart') {
      activeLoop.heloLfo.frequency.setTargetAtTime(11.9, now, 0.2);
      activeLoop.heloLfoGain.gain.setTargetAtTime(0.095, now, 0.2);
      activeLoop.heloFilter.frequency.setTargetAtTime(310, now, 0.2);
      activeLoop.heloGain.gain.setTargetAtTime(0.132, now, 0.2);
      activeLoop.heloWhine.frequency.setTargetAtTime(268, now, 0.2);
      activeLoop.heloWhineGain.gain.setTargetAtTime(0.016, now, 0.2);
    } else {
      activeLoop.heloLfo.frequency.setTargetAtTime(10.8, now, 0.25);
      activeLoop.heloLfoGain.gain.setTargetAtTime(0.072, now, 0.25);
      activeLoop.heloFilter.frequency.setTargetAtTime(245, now, 0.25);
      activeLoop.heloGain.gain.setTargetAtTime(0.1, now, 0.25);
      activeLoop.heloWhine.frequency.setTargetAtTime(240, now, 0.25);
      activeLoop.heloWhineGain.gain.setTargetAtTime(0.012, now, 0.25);
    }
  }

  if (phase !== lastHeloPhase) {
    lastHeloPhase = phase;
    if (phase === 'spool') {
      speakRadioLine(
        {
          callsign: 'TOWER',
          text: 'Seahawk Two, Tower, rotor turning, green deck, cleared to lift spot four.',
          channel: 'UHF',
          pitch: 0.82,
          rate: 1.07,
        },
        0,
      );
    } else if (phase === 'hover') {
      speakRadioLine(
        {
          callsign: 'SEAHAWK 2',
          text: 'Seahawk Two lifting, torque good, rotor green.',
          channel: 'UHF',
          pitch: 0.92,
          rate: 1.08,
        },
        1,
      );
    } else if (phase === 'depart') {
      speakRadioLine(
        {
          callsign: 'SEAHAWK 2',
          text: 'Seahawk Two clearing deck edge, departing port toward patrol station.',
          channel: 'UHF',
          pitch: 0.9,
          rate: 1.06,
        },
        1,
        () => scheduleNextChatter('heloPilot', 5200),
      );
    } else if (phase === 'patrol' && !chatterTimer) {
      scheduleNextChatter('heloPilot', 2200);
    }
  }
}

/** Stop any continuous FPV sound & spoken radio comms cleanly */
export function stopFpvAudio(): void {
  currentMode = 'none';
  stopLoop();
}
