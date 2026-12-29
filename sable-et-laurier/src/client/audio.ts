import type { ArenaId } from '../shared/types';

/** Tous les sons sont synthétisés dans le navigateur : aucun fichier, aucun droit à gérer. */
let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, noiseBuf: AudioBuffer;
let crowdGain: GainNode | null = null;
let stopAmbience: (() => void) | null = null;
const read = () => { try { return localStorage.getItem('laurier-son') !== 'non'; } catch { return true; } };
let enabled = read();

export const soundOn = () => enabled;
export function setSound(on: boolean) {
  enabled = on;
  try { localStorage.setItem('laurier-son', on ? 'oui' : 'non'); } catch { /* stockage indisponible */ }
  if (on) unlock();
  if (ctx) master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.05);
}
/** À appeler depuis un geste du joueur : les navigateurs refusent le son avant. */
export function unlock() {
  if (!enabled) return;
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.55;
    const limiter = ctx.createDynamicsCompressor(); master.connect(limiter).connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}

function tone(freq: number, dur: number, o: { type?: OscillatorType; gain?: number; to?: number; at?: number; out?: AudioNode } = {}) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o.out ?? master); osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur: number, freq: number, o: { type?: BiquadFilterType; gain?: number; to?: number; q?: number; at?: number; out?: AudioNode; attack?: number } = {}) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime + (o.at ?? 0);
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(freq, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(o.out ?? master); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
const steel = (gain: number, base = 1900) => [1, 1.48, 2.13, 2.97].forEach((m, i) => tone(base * m * (0.97 + Math.random() * 0.06), 0.34 - i * 0.06, { type: 'triangle', gain: gain / (i + 1) }));
const roar = (gain: number, dur = 1.4) => { noise(dur, 700, { gain, q: 0.6, attack: 0.18 }); noise(dur * 0.8, 1500, { gain: gain * 0.5, q: 0.8, attack: 0.25 }); };

export const sfx = {
  tap: () => tone(620, 0.06, { type: 'triangle', gain: 0.08, to: 480 }),
  swing: (heavy: boolean) => noise(heavy ? 0.28 : 0.16, heavy ? 500 : 1100, { gain: heavy ? 0.2 : 0.11, to: heavy ? 1600 : 3000, q: 2 }),
  hit: (heavy: boolean, crit: boolean) => {
    noise(0.12, 420, { type: 'lowpass', gain: 0.6 }); tone(heavy ? 95 : 140, 0.18, { gain: 0.5, to: 45 });
    if (crit) { steel(0.16, 1500); noise(0.4, 3200, { gain: 0.18, to: 900 }); roar(0.22); } else if (heavy) roar(0.12, 0.8);
  },
  block: () => { steel(0.13); tone(210, 0.12, { type: 'square', gain: 0.07, to: 130 }); },
  parry: () => { steel(0.24, 2400); tone(3200, 0.7, { gain: 0.06 }); },
  dodge: () => noise(0.22, 2200, { gain: 0.12, to: 500, q: 1.6 }),
  break: () => { noise(0.35, 900, { type: 'lowpass', gain: 0.6, to: 160 }); steel(0.12, 900); },
  bleed: () => tone(260, 0.12, { type: 'sine', gain: 0.1, to: 120 }),
  skill: (id: string) => {
    switch (id) {
      case 'filet': noise(0.5, 900, { gain: 0.25, to: 2600, q: 3 }); [0, 0.06, 0.12].forEach((at) => tone(900 + at * 3000, 0.1, { type: 'triangle', gain: 0.08, at })); break;
      case 'parade_centurion': tone(98, 0.9, { type: 'sawtooth', gain: 0.14 }); tone(147, 0.9, { type: 'sawtooth', gain: 0.1, at: 0.08 }); steel(0.1, 700); break;
      case 'charge': [0, 0.09, 0.18, 0.27].forEach((at) => noise(0.09, 180, { type: 'lowpass', gain: 0.6, at })); tone(110, 0.45, { type: 'sawtooth', gain: 0.12, to: 220 }); break;
      case 'danse': [0, 0.07, 0.14, 0.21].forEach((at, i) => noise(0.12, 1500 + i * 500, { gain: 0.16, to: 4000, q: 3, at })); break;
      case 'colosse': tone(62, 0.9, { type: 'sawtooth', gain: 0.24, to: 98 }); noise(0.8, 200, { gain: 0.3, to: 900, attack: 0.5 }); break;
      case 'cri': tone(180, 0.7, { type: 'sawtooth', gain: 0.2, to: 330 }); noise(0.7, 900, { gain: 0.25, q: 2.4 }); roar(0.18); break;
      case 'ombre': tone(880, 0.6, { gain: 0.1, to: 220 }); noise(0.6, 3000, { gain: 0.08, to: 300, attack: 0.2 }); break;
    }
  },
  survive: () => { tone(55, 0.5, { gain: 0.5 }); tone(55, 0.5, { gain: 0.5, at: 0.35 }); roar(0.3, 2); },
  roar: () => roar(0.35, 2.6),
  coin: () => { tone(1250, 0.1, { type: 'triangle', gain: 0.12 }); tone(1870, 0.22, { type: 'triangle', gain: 0.12, at: 0.07 }); },
  level: () => [392, 494, 587, 784].forEach((f, i) => { tone(f, 0.4, { type: 'sawtooth', gain: 0.07, at: i * 0.11 }); tone(f / 2, 0.4, { type: 'triangle', gain: 0.12, at: i * 0.11 }); }),
  victory: () => { [[294, 0], [294, 0.16], [294, 0.3], [440, 0.44], [392, 0.74], [440, 0.9], [587, 1.1]].forEach(([f, at]) => { tone(f!, 0.42, { type: 'sawtooth', gain: 0.09, at }); tone(f! * 1.5, 0.42, { type: 'sawtooth', gain: 0.04, at }); }); roar(0.4, 3); },
  defeat: () => { [[294, 0], [277, 0.4], [247, 0.8], [196, 1.25]].forEach(([f, at]) => tone(f!, 0.7, { type: 'triangle', gain: 0.16, at })); noise(2, 400, { gain: 0.1, attack: 0.5 }); },
};

/** Boucle de combat : tambours, lyre en mode phrygien et rumeur de foule, colorés selon l'arène. */
export function startAmbience(arena: ArenaId) {
  stopFight();
  if (!ctx || !enabled) return;
  const c = ctx;
  const src = c.createBufferSource(), f = c.createBiquadFilter();
  crowdGain = c.createGain();
  src.buffer = noiseBuf; src.loop = true; f.type = 'bandpass'; f.Q.value = 0.5; f.frequency.value = arena === 'volcan' ? 380 : 620; crowdGain.gain.value = 0.05;
  src.connect(f).connect(crowdGain).connect(master); src.start();
  const root = { amphitheatre: 147, port: 165, volcan: 123.5 }[arena];
  const scale = [1, 16 / 15, 6 / 5, 4 / 3, 3 / 2, 8 / 5, 16 / 9, 2];
  const beat = { amphitheatre: 0.26, port: 0.24, volcan: 0.29 }[arena];
  let step = 0, next = c.currentTime + 0.1, note = 4;
  const timer = setInterval(() => {
    while (next < c.currentTime + 0.35) {
      const at = next - c.currentTime, s = step % 16;
      if ([0, 6, 8].includes(s)) tone(82, 0.3, { gain: 0.5, to: 42, at, out: music });
      if ([4, 11, 12, 14].includes(s)) noise(0.08, 1300, { gain: 0.12, at, out: music });
      if (step >= 16 && [0, 3, 6, 8, 10, 13].includes(s) && Math.random() < 0.8) {
        note = Math.max(0, Math.min(7, note + Math.floor(Math.random() * 5) - 2));
        tone(root * scale[note]! * 2, 0.5, { type: 'triangle', gain: 0.11, at, out: music });
      }
      if (s === 0 && step % 32 === 0) tone(root / 2, beat * 30, { type: 'sawtooth', gain: 0.025, at, out: music });
      next += beat; step++;
    }
  }, 100);
  stopAmbience = () => { clearInterval(timer); crowdGain?.gain.setTargetAtTime(0, c.currentTime, 0.4); src.stop(c.currentTime + 2); crowdGain = null; };
}
export function stopFight() { stopAmbience?.(); stopAmbience = null; }
