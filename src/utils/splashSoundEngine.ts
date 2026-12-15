// Procedural Web Audio API sound engine for Vicky's Mart splash animation
// Synthesizes realistic cart rolling, grocery drop whooshes & impacts, cart hop,
// melodic letter pops, and a warm welcoming brand chime with zero external audio files.

export type GroceryDropSoundVariant = 'milk' | 'rice' | 'oil' | 'veggies' | 'apple';

export interface SplashSoundSchedule {
  drops: {
    variant: GroceryDropSoundVariant;
    dropStartSec: number;
    impactSec: number;
  }[];
  cartHopSec: number;
  letterDelaysSec: number[];
  brandChimeSec: number;
}

export interface SplashAudioController {
  readonly isUnlocked: boolean;
  stop: () => void;
  setMuted: (muted: boolean) => void;
  unlockAndPlay: (elapsedSec?: number) => Promise<boolean>;
}

const SOUND_MUTE_STORAGE_KEY = 'vickys_mart_splash_sound_muted';

export function getSavedSplashMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSplashMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_MUTE_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage failures in restricted iframes
  }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

function createNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// 1. Shopping cart rolling in across tiles + gentle metallic frame rattle + brake stop
function scheduleCartRolling(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  baseTime: number,
  elapsedSec: number
) {
  const rollStart = 0.02;
  const rollEnd = 0.48;
  if (elapsedSec >= rollEnd) return;

  const startOffset = Math.max(0, rollStart - elapsedSec);
  const remainingDur = Math.max(0.08, rollEnd - Math.max(rollStart, elapsedSec));
  const t0 = baseTime + startOffset;
  const tEnd = t0 + remainingDur;

  // Filtered rolling wheel friction noise
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuffer;
  noiseSrc.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.Q.setValueAtTime(2.6, t0);
  bandpass.frequency.setValueAtTime(420, t0);
  bandpass.frequency.exponentialRampToValueAtTime(190, tEnd);

  const rollGain = ctx.createGain();
  rollGain.gain.setValueAtTime(0.0001, t0);
  rollGain.gain.linearRampToValueAtTime(0.24, t0 + Math.min(0.08, remainingDur * 0.25));
  rollGain.gain.setValueAtTime(0.2, tEnd - Math.min(0.1, remainingDur * 0.3));
  rollGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  noiseSrc.connect(bandpass);
  bandpass.connect(rollGain);
  rollGain.connect(dest);
  noiseSrc.start(t0);
  noiseSrc.stop(tEnd + 0.02);

  // Subtle caster-wheel tile bump cadence (accelerates/decelerates cleanly)
  const wheelClickTimes = [0.05, 0.11, 0.18, 0.26, 0.35, 0.43];
  wheelClickTimes.forEach((clickSec, idx) => {
    if (clickSec < elapsedSec) return;
    const t = baseTime + (clickSec - elapsedSec);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 260 - idx * 22;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.032);

    const amp = idx === wheelClickTimes.length - 1 ? 0.14 : 0.085;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.045);
  });

  // Metallic wire basket soft shimmer/rattle while rolling
  const rattleSrc = ctx.createBufferSource();
  rattleSrc.buffer = noiseBuffer;
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'bandpass';
  highpass.frequency.setValueAtTime(2800, t0);
  highpass.Q.setValueAtTime(5.5, t0);

  const rattleGain = ctx.createGain();
  rattleGain.gain.setValueAtTime(0.0001, t0);
  rattleGain.gain.linearRampToValueAtTime(0.05, t0 + 0.06);
  rattleGain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

  rattleSrc.connect(highpass);
  highpass.connect(rattleGain);
  rattleGain.connect(dest);
  rattleSrc.start(t0);
  rattleSrc.stop(tEnd + 0.02);

  // Cart brake stop settle clink at 0.44s
  const stopSec = 0.44;
  if (stopSec >= elapsedSec) {
    const ts = baseTime + (stopSec - elapsedSec);
    // Low rubber tire stop thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, ts);
    thud.frequency.exponentialRampToValueAtTime(52, ts + 0.085);
    thudGain.gain.setValueAtTime(0.0001, ts);
    thudGain.gain.linearRampToValueAtTime(0.2, ts + 0.006);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, ts + 0.09);
    thud.connect(thudGain);
    thudGain.connect(dest);
    thud.start(ts);
    thud.stop(ts + 0.1);

    // Subtle metallic handle settle ping
    const clink = ctx.createOscillator();
    const clinkGain = ctx.createGain();
    clink.type = 'sine';
    clink.frequency.setValueAtTime(1420, ts);
    clink.frequency.exponentialRampToValueAtTime(1180, ts + 0.06);
    clinkGain.gain.setValueAtTime(0.0001, ts);
    clinkGain.gain.linearRampToValueAtTime(0.045, ts + 0.003);
    clinkGain.gain.exponentialRampToValueAtTime(0.0001, ts + 0.065);
    clink.connect(clinkGain);
    clinkGain.connect(dest);
    clink.start(ts);
    clink.stop(ts + 0.075);
  }
}

// 2. Real grocery item falling whoosh + realistic tailored basket impact
function scheduleProductDrop(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  baseTime: number,
  elapsedSec: number,
  dropStartSec: number,
  impactSec: number,
  variant: GroceryDropSoundVariant
) {
  // Falling air whoosh
  if (dropStartSec >= elapsedSec) {
    const tw = baseTime + (dropStartSec - elapsedSec);
    const whooshDur = Math.max(0.14, Math.min(0.24, impactSec - dropStartSec));
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.2, tw);
    filter.frequency.setValueAtTime(1500, tw);
    filter.frequency.exponentialRampToValueAtTime(360, tw + whooshDur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, tw);
    gain.gain.linearRampToValueAtTime(0.11, tw + whooshDur * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, tw + whooshDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(tw);
    src.stop(tw + whooshDur + 0.02);
  }

  // Landing impact inside the wire cart
  if (impactSec < elapsedSec) return;
  const ti = baseTime + (impactSec - elapsedSec);

  // Shared subtle wire-basket resonance on impact
  const basketOsc = ctx.createOscillator();
  const basketGain = ctx.createGain();
  basketOsc.type = 'sine';
  basketOsc.frequency.setValueAtTime(variant === 'milk' ? 1040 : 880, ti);
  basketOsc.frequency.exponentialRampToValueAtTime(640, ti + 0.075);
  basketGain.gain.setValueAtTime(0.0001, ti);
  basketGain.gain.linearRampToValueAtTime(0.04, ti + 0.004);
  basketGain.gain.exponentialRampToValueAtTime(0.0001, ti + 0.08);
  basketOsc.connect(basketGain);
  basketGain.connect(dest);
  basketOsc.start(ti);
  basketOsc.stop(ti + 0.09);

  if (variant === 'milk') {
    // Glass milk bottle: solid bottom thud + crisp glassy double clink
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(195, ti);
    thud.frequency.exponentialRampToValueAtTime(68, ti + 0.095);
    thudGain.gain.setValueAtTime(0.0001, ti);
    thudGain.gain.linearRampToValueAtTime(0.28, ti + 0.005);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, ti + 0.105);
    thud.connect(thudGain);
    thudGain.connect(dest);
    thud.start(ti);
    thud.stop(ti + 0.115);

    [1640, 2460].forEach((freq, i) => {
      const glass = ctx.createOscillator();
      const gg = ctx.createGain();
      glass.type = 'sine';
      glass.frequency.setValueAtTime(freq, ti + i * 0.012);
      gg.gain.setValueAtTime(0.0001, ti + i * 0.012);
      gg.gain.linearRampToValueAtTime(i === 0 ? 0.11 : 0.06, ti + i * 0.012 + 0.003);
      gg.gain.exponentialRampToValueAtTime(0.0001, ti + i * 0.012 + 0.12);
      glass.connect(gg);
      gg.connect(dest);
      glass.start(ti + i * 0.012);
      glass.stop(ti + i * 0.012 + 0.13);
    });
  } else if (variant === 'rice') {
    // Heavy Basmati rice bag: deep cushioned thump + short sack crinkle
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(135, ti);
    thump.frequency.exponentialRampToValueAtTime(44, ti + 0.13);
    thumpGain.gain.setValueAtTime(0.0001, ti);
    thumpGain.gain.linearRampToValueAtTime(0.36, ti + 0.008);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, ti + 0.14);
    thump.connect(thumpGain);
    thumpGain.connect(dest);
    thump.start(ti);
    thump.stop(ti + 0.15);

    const rustle = ctx.createBufferSource();
    rustle.buffer = noiseBuffer;
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.setValueAtTime(1250, ti);
    rf.Q.setValueAtTime(1.6, ti);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, ti);
    rg.gain.linearRampToValueAtTime(0.14, ti + 0.012);
    rg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.11);
    rustle.connect(rf);
    rf.connect(rg);
    rg.connect(dest);
    rustle.start(ti);
    rustle.stop(ti + 0.12);
  } else if (variant === 'oil') {
    // Cooking oil bottle: warm hollow resonant plonk + soft bounce
    const plonk = ctx.createOscillator();
    const plonkGain = ctx.createGain();
    plonk.type = 'triangle';
    plonk.frequency.setValueAtTime(290, ti);
    plonk.frequency.exponentialRampToValueAtTime(118, ti + 0.1);
    plonkGain.gain.setValueAtTime(0.0001, ti);
    plonkGain.gain.linearRampToValueAtTime(0.28, ti + 0.006);
    plonkGain.gain.exponentialRampToValueAtTime(0.0001, ti + 0.115);
    plonk.connect(plonkGain);
    plonkGain.connect(dest);
    plonk.start(ti);
    plonk.stop(ti + 0.125);

    const liquidPop = ctx.createOscillator();
    const lpg = ctx.createGain();
    liquidPop.type = 'sine';
    liquidPop.frequency.setValueAtTime(420, ti + 0.025);
    liquidPop.frequency.exponentialRampToValueAtTime(640, ti + 0.07);
    lpg.gain.setValueAtTime(0.0001, ti + 0.025);
    lpg.gain.linearRampToValueAtTime(0.08, ti + 0.032);
    lpg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.085);
    liquidPop.connect(lpg);
    lpg.connect(dest);
    liquidPop.start(ti + 0.025);
    liquidPop.stop(ti + 0.095);
  } else if (variant === 'veggies') {
    // Fresh vegetables: double organic plop + crisp leafy rustle
    [0, 0.042].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 235 : 325, ti + offset);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 92 : 145, ti + offset + 0.075);
      g.gain.setValueAtTime(0.0001, ti + offset);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.24 : 0.16, ti + offset + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, ti + offset + 0.085);
      osc.connect(g);
      g.connect(dest);
      osc.start(ti + offset);
      osc.stop(ti + offset + 0.095);
    });

    const leaf = ctx.createBufferSource();
    leaf.buffer = noiseBuffer;
    const lf = ctx.createBiquadFilter();
    lf.type = 'highpass';
    lf.frequency.setValueAtTime(2100, ti);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.0001, ti);
    lg.gain.linearRampToValueAtTime(0.085, ti + 0.015);
    lg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.09);
    leaf.connect(lf);
    lf.connect(lg);
    lg.connect(dest);
    leaf.start(ti);
    leaf.stop(ti + 0.1);
  } else {
    // Crisp red apple: snappy tactile pop + cheerful mini bounce
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(340, ti);
    pop.frequency.exponentialRampToValueAtTime(155, ti + 0.075);
    popGain.gain.setValueAtTime(0.0001, ti);
    popGain.gain.linearRampToValueAtTime(0.28, ti + 0.004);
    popGain.gain.exponentialRampToValueAtTime(0.0001, ti + 0.085);
    pop.connect(popGain);
    popGain.connect(dest);
    pop.start(ti);
    pop.stop(ti + 0.095);

    // Bright fruity accent pop
    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(520, ti + 0.015);
    ping.frequency.exponentialRampToValueAtTime(760, ti + 0.07);
    pg.gain.setValueAtTime(0.0001, ti + 0.015);
    pg.gain.linearRampToValueAtTime(0.11, ti + 0.022);
    pg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.095);
    ping.connect(pg);
    pg.connect(dest);
    ping.start(ti + 0.015);
    ping.stop(ti + 0.105);
  }
}

// 3. Cheerful full-cart hop & settle sound
function scheduleCartHop(
  ctx: AudioContext,
  dest: AudioNode,
  baseTime: number,
  elapsedSec: number,
  hopSec: number
) {
  if (hopSec < elapsedSec) return;
  const t = baseTime + (hopSec - elapsedSec);

  // Upward playful spring lift
  const lift = ctx.createOscillator();
  const liftGain = ctx.createGain();
  lift.type = 'sine';
  lift.frequency.setValueAtTime(280, t);
  lift.frequency.exponentialRampToValueAtTime(580, t + 0.11);
  liftGain.gain.setValueAtTime(0.0001, t);
  liftGain.gain.linearRampToValueAtTime(0.14, t + 0.015);
  liftGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  lift.connect(liftGain);
  liftGain.connect(dest);
  lift.start(t);
  lift.stop(t + 0.14);

  // Crisp double-wheel landing tap 115ms later
  const land = ctx.createOscillator();
  const landGain = ctx.createGain();
  land.type = 'triangle';
  land.frequency.setValueAtTime(160, t + 0.115);
  land.frequency.exponentialRampToValueAtTime(65, t + 0.185);
  landGain.gain.setValueAtTime(0.0001, t + 0.115);
  landGain.gain.linearRampToValueAtTime(0.17, t + 0.12);
  landGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.195);
  land.connect(landGain);
  landGain.connect(dest);
  land.start(t + 0.115);
  land.stop(t + 0.21);
}

// 4. Delicate ascending marimba/kalimba note as each letter of "Vicky's Mart" bounces in
const PENTATONIC_FREQS = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
  2093.0, // C7
];

function scheduleLetterPop(
  ctx: AudioContext,
  dest: AudioNode,
  baseTime: number,
  elapsedSec: number,
  letterSec: number,
  index: number
) {
  if (letterSec < elapsedSec) return;
  const t = baseTime + (letterSec - elapsedSec);
  const freq = PENTATONIC_FREQS[index % PENTATONIC_FREQS.length];

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 0.96, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.018);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.085, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + 0.125);
}

// 5. Lush welcoming golden brand chord when the underline ribbon sweeps in
function scheduleBrandChime(
  ctx: AudioContext,
  dest: AudioNode,
  baseTime: number,
  elapsedSec: number,
  chimeSec: number
) {
  if (chimeSec < elapsedSec) return;
  const t0 = baseTime + (chimeSec - elapsedSec);

  // Warm sunlit C-major9 bell arpeggio
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  notes.forEach((freq, idx) => {
    const t = t0 + idx * 0.042;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, t);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.18, t);

    const peak = idx === notes.length - 1 ? 0.11 : 0.08;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);

    osc.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(dest);

    osc.start(t);
    harmonic.start(t);
    osc.stop(t + 0.82);
    harmonic.stop(t + 0.82);
  });
}

export function createSplashAudioController(
  schedule: SplashSoundSchedule,
  initialMuted: boolean
): SplashAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let muted = initialMuted;
  let stopped = false;
  let scheduled = false;
  let unlocked = false;

  const ensureContext = (): AudioContext | null => {
    if (stopped) return null;
    if (ctx) return ctx;
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : 0.75, ctx.currentTime);
      masterGain.connect(ctx.destination);
      noiseBuffer = createNoiseBuffer(ctx, 2.0);
      return ctx;
    } catch {
      return null;
    }
  };

  const scheduleAllFrom = (elapsedSec: number) => {
    if (stopped || scheduled || !ctx || !masterGain || !noiseBuffer) return;
    scheduled = true;
    const baseTime = ctx.currentTime + 0.015;

    scheduleCartRolling(ctx, masterGain, noiseBuffer, baseTime, elapsedSec);

    schedule.drops.forEach((drop) => {
      scheduleProductDrop(
        ctx!,
        masterGain!,
        noiseBuffer!,
        baseTime,
        elapsedSec,
        drop.dropStartSec,
        drop.impactSec,
        drop.variant
      );
    });

    scheduleCartHop(ctx, masterGain, baseTime, elapsedSec, schedule.cartHopSec);

    schedule.letterDelaysSec.forEach((delaySec, idx) => {
      scheduleLetterPop(ctx!, masterGain!, baseTime, elapsedSec, delaySec, idx);
    });

    scheduleBrandChime(ctx, masterGain, baseTime, elapsedSec, schedule.brandChimeSec);
  };

  const unlockAndPlay = async (elapsedSec = 0): Promise<boolean> => {
    if (stopped) return false;
    const audioCtx = ensureContext();
    if (!audioCtx) return false;

    try {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      if (audioCtx.state === 'running') {
        unlocked = true;
        if (!scheduled) {
          scheduleAllFrom(elapsedSec);
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const setMuted = (nextMuted: boolean) => {
    muted = nextMuted;
    if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, now, 0.02);
    }
  };

  const stop = () => {
    stopped = true;
    if (ctx) {
      try {
        if (masterGain) {
          const now = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(masterGain.gain.value, now);
          masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.06);
        }
        const closingCtx = ctx;
        setTimeout(() => {
          closingCtx.close().catch(() => {});
        }, 80);
      } catch {
        // Ignore teardown errors
      }
      ctx = null;
      masterGain = null;
      noiseBuffer = null;
    }
  };

  return {
    get isUnlocked() {
      return unlocked;
    },
    stop,
    setMuted,
    unlockAndPlay,
  };
}
