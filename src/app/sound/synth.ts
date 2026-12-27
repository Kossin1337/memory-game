import { ISoundOptions } from "./cues";

/*
 * The building blocks of every sound: a bus that all voices play into, and a
 * kit that a recipe builds one voice with. Works the same on the page's
 * AudioContext and on an OfflineAudioContext (see render.ts), nothing is
 * loaded: noise and the room are made here.
 */

/* seconds the room rings, a voice can end long before its echo */
export const ROOM_SECONDS = 1.4;

const NOISE_SECONDS = 2;
const ROOM_LEVEL = 0.32;
/* a stolen voice fades instead of stopping dead, that would click */
const FADE = 0.012;

export interface IBus {
  context: BaseAudioContext;
  /* the volume, every voice ends here */
  master: GainNode;
  /* voices send a little of themselves here for some room around them */
  room: GainNode;
  noise: AudioBuffer;
}

export interface IKit {
  context: BaseAudioContext;
  /* where the voice's sound goes */
  out: GainNode;
  random: () => number;
  /* sources start and stop by themselves, the voice ends with the last one */
  osc: (
    type: OscillatorType,
    frequency: number,
    from: number,
    to: number
  ) => OscillatorNode;
  noise: (from: number, to: number) => AudioBufferSourceNode;
  gain: (value?: number) => GainNode;
  filter: (
    type: BiquadFilterType,
    frequency: number,
    q?: number
  ) => BiquadFilterNode;
  /* connects the nodes in a row and the last one to the output */
  chain: (...nodes: AudioNode[]) => void;
  /* a gain that feeds the shared room, connect to it what should echo */
  room: (amount: number) => GainNode;
}

export type Recipe = (kit: IKit, at: number, options: ISoundOptions) => void;

export interface ISound {
  /* the place in the mix, 1 is as loud as it gets */
  level: number;
  /* seconds, the longest the voice may sound (the room rings on) */
  length: number;
  play: Recipe;
}

export interface IVoice {
  /* fades the voice out and lets it go */
  stop: (at: number) => void;
}

/* ---------- envelopes ---------- */

/* the last stretch of a hit, from one percent down to nothing */
export const RELEASE = 0.01;

/*
 * Silence, a peak and silence again. Every gain starts and ends at zero and is
 * only ever ramped, so nothing clicks. Returns the time it is silent again.
 */
export const hit = (
  param: AudioParam,
  at: number,
  peak: number,
  attack: number,
  decay: number
) => {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(peak * 0.01, at + attack + decay);
  param.linearRampToValueAtTime(0, at + attack + decay + RELEASE);
  return at + attack + decay + RELEASE;
};

/* slides a frequency, the ear follows ratios so the slide is exponential */
export const glide = (
  param: AudioParam,
  at: number,
  from: number,
  to: number,
  seconds: number
) => {
  param.setValueAtTime(from, at);
  param.exponentialRampToValueAtTime(to, at + seconds);
};

/* ---------- the bus ---------- */

const whiteNoise = (context: BaseAudioContext, random: () => number) => {
  const length = Math.floor(context.sampleRate * NOISE_SECONDS);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = random() * 2 - 1;
  return buffer;
};

/* the impulse of a small bright hall: noise that dies away and gets duller */
const roomImpulse = (context: BaseAudioContext, random: () => number) => {
  const length = Math.floor(context.sampleRate * ROOM_SECONDS);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = random() * 2 - 1;
      /* a one pole low pass that closes while the tail fades */
      smooth += (white - smooth) * (0.75 - 0.6 * t);
      data[i] = smooth * Math.pow(1 - t, 2) * Math.exp(-4.2 * t);
    }
  }
  return buffer;
};

/*
 * voices -> master (the volume) -> limiter -> out. The limiter only works when
 * several loud sounds land together, so a stack of them never clips.
 */
export const createBus = (
  context: BaseAudioContext,
  gain: number,
  random: () => number = Math.random
): IBus => {
  const master = context.createGain();
  master.gain.value = gain;

  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 10;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;

  const room = context.createGain();
  room.gain.value = ROOM_LEVEL;
  const hall = context.createConvolver();
  hall.buffer = roomImpulse(context, random);

  room.connect(hall);
  hall.connect(master);
  master.connect(limiter);
  limiter.connect(context.destination);

  return { context, master, room, noise: whiteNoise(context, random) };
};

/* ---------- a voice ---------- */

const unit = (value: number | undefined) =>
  typeof value === "number" && isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : 1;

/*
 * Builds the sound's nodes and schedules them at `at`. The voice takes itself
 * apart when its last source has ended: no timers, and nothing stays connected.
 */
export const startVoice = (
  bus: IBus,
  sound: ISound,
  at: number,
  options: ISoundOptions = {},
  random: () => number = Math.random,
  onEnd?: () => void
): IVoice => {
  const { context } = bus;
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  let playing = 0;
  let over = false;

  const track = <T extends AudioNode>(node: T) => {
    nodes.push(node);
    return node;
  };

  const out = track(context.createGain());
  out.gain.value = sound.level * unit(options.gain);
  out.connect(bus.master);

  const finish = () => {
    if (over) return;
    over = true;
    nodes.forEach((node) => node.disconnect());
    onEnd?.();
  };

  const source = <T extends AudioScheduledSourceNode>(node: T) => {
    sources.push(node);
    playing++;
    node.onended = () => {
      node.onended = null;
      if (--playing === 0) finish();
    };
    return track(node);
  };

  const kit: IKit = {
    context,
    out,
    random,
    osc(type, frequency, from, to) {
      const node = source(context.createOscillator());
      node.type = type;
      node.frequency.value = frequency;
      node.start(from);
      node.stop(to);
      return node;
    },
    noise(from, to) {
      const node = source(context.createBufferSource());
      node.buffer = bus.noise;
      node.loop = true;
      /* never the same stretch of noise twice */
      node.start(from, random() * (NOISE_SECONDS - 0.1));
      node.stop(to);
      return node;
    },
    gain(value = 0) {
      const node = track(context.createGain());
      node.gain.value = value;
      return node;
    },
    filter(type, frequency, q = 0.7) {
      const node = track(context.createBiquadFilter());
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      return node;
    },
    chain(...row) {
      row.forEach((node, i) => node.connect(row[i + 1] ?? out));
    },
    room(amount) {
      const node = track(context.createGain());
      node.gain.value = amount;
      /* through the voice's own level, so a quiet voice echoes quietly */
      const send = track(context.createGain());
      send.gain.value = out.gain.value;
      node.connect(send);
      send.connect(bus.room);
      return node;
    },
  };

  sound.play(kit, at, options);
  /* a recipe without a source would never end */
  if (!sources.length) finish();

  return {
    stop(when) {
      if (over) return;
      out.gain.cancelScheduledValues(when);
      out.gain.setTargetAtTime(0, when, FADE);
      sources.forEach((node) => {
        try {
          node.stop(when + FADE * 5);
        } catch {
          /* some browsers refuse a second stop, the first one still holds */
        }
      });
    },
  };
};
