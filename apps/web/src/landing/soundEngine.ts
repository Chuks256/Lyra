// Procedural Web Audio sound engine — no audio files needed.
// All sounds synthesised at runtime.

let _ctx: AudioContext | null = null;
let _master: GainNode | null = null;
let _enabled = false;
let _ambientNodes: AudioNode[] = [];
const _listeners: Array<(enabled: boolean) => void> = [];

function getCtx(): AudioContext {
  if (!_ctx) {
    _ctx = new AudioContext();
    _master = _ctx.createGain();
    _master.gain.value = 0.55;
    _master.connect(_ctx.destination);
  }
  return _ctx;
}

function notify() {
  _listeners.forEach((fn) => fn(_enabled));
}

export function onSoundChange(fn: (enabled: boolean) => void): () => void {
  _listeners.push(fn);
  return () => {
    const i = _listeners.indexOf(fn);
    if (i !== -1) _listeners.splice(i, 1);
  };
}

export function isEnabled(): boolean {
  return _enabled;
}

export function enable() {
  if (_enabled) return;
  _enabled = true;
  const c = getCtx();
  if (c.state === 'suspended') c.resume();
  startAmbient();
  notify();
}

export function disable() {
  if (!_enabled) return;
  _enabled = false;
  stopAmbient();
  notify();
}

export function toggle() {
  _enabled ? disable() : enable();
}

// ── Ambient drone ────────────────────────────────────────
function startAmbient() {
  if (!_ctx || !_master) return;
  const c = _ctx;
  const now = c.currentTime;

  // Three harmonic sine drones that fade in slowly
  const layers: Array<{ freq: number; gain: number; lfoRate: number; lfoDepth: number }> = [
    { freq: 55,  gain: 0.014, lfoRate: 0,    lfoDepth: 0 },
    { freq: 110, gain: 0.007, lfoRate: 0.18, lfoDepth: 0.003 },
    { freq: 220, gain: 0.004, lfoRate: 0.37, lfoDepth: 0.0015 },
  ];

  layers.forEach(({ freq, gain, lfoRate, lfoDepth }) => {
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const gainNode = c.createGain();
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(gain, now + 3);

    if (lfoRate > 0) {
      const lfo = c.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = lfoRate;
      const lfoGain = c.createGain();
      lfoGain.gain.value = lfoDepth;
      lfo.connect(lfoGain);
      lfoGain.connect(gainNode.gain);
      lfo.start(now);
      _ambientNodes.push(lfo, lfoGain);
    }

    osc.connect(gainNode);
    gainNode.connect(_master!);
    osc.start(now);
    _ambientNodes.push(osc, gainNode);
  });
}

function stopAmbient() {
  _ambientNodes.forEach((n) => {
    try {
      if (n instanceof OscillatorNode) n.stop();
    } catch {
      // already stopped
    }
  });
  _ambientNodes = [];
}

// ── Noise buffer (reused for key clicks) ─────────────────
function makeNoiseBuffer(c: AudioContext, durationSec = 0.03): AudioBuffer {
  const len = Math.ceil(c.sampleRate * durationSec);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// ── Typewriter key click ─────────────────────────────────
export function typeKey() {
  if (!_enabled || !_ctx || !_master) return;
  const c = _ctx;
  const now = c.currentTime;

  const src = c.createBufferSource();
  src.buffer = makeNoiseBuffer(c, 0.022);

  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1600 + Math.random() * 800;
  filter.Q.value = 1.8;

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(_master);
  src.start(now);
}

// ── Agent spawn chime ────────────────────────────────────
export function agentSpawn(index = 0) {
  if (!_enabled || !_ctx || !_master) return;
  const c = _ctx;
  const delay = index * 0.1;
  const now = c.currentTime + delay;

  // Ascending pentatonic: 660 → 880 → 990 → 1100
  const freqs = [660, 770, 880, 1100];
  const freq = freqs[index % freqs.length];

  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;

  const gain = c.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

  osc.connect(gain);
  gain.connect(_master);
  osc.start(now);
  osc.stop(now + 0.2);
}

// ── UI click ─────────────────────────────────────────────
export function uiClick() {
  if (!_enabled || !_ctx || !_master) return;
  const c = _ctx;
  const now = c.currentTime;

  const src = c.createBufferSource();
  src.buffer = makeNoiseBuffer(c, 0.018);

  const filter = c.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 2200;

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(_master);
  src.start(now);
}

// ── Hover tick ───────────────────────────────────────────
export function hoverTick() {
  if (!_enabled || !_ctx || !_master) return;
  const c = _ctx;
  const now = c.currentTime;

  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 1200;

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.025, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

  osc.connect(gain);
  gain.connect(_master);
  osc.start(now);
  osc.stop(now + 0.035);
}
