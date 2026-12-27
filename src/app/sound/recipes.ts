import { COMBO, SoundName, ladderPitch, streakStep, turnPitch } from "./cues";
import { IKit, ISound, Recipe, glide, hit } from "./synth";

/*
 * The sounds of the game, each one a small recipe of oscillators, noise and
 * filters. All of it is made up here: no samples and no borrowed tunes.
 */

const midi = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

const between = (kit: IKit, low: number, high: number) =>
  low + kit.random() * (high - low);

/* ---------- building blocks ---------- */

/*
 * One note with its own envelope. `bend` is where the pitch starts, as a
 * ratio: 2 falls an octave into the note, which is what makes a zap. Returns
 * the note's gain, to be chained on.
 */
const tone = (
  kit: IKit,
  type: OscillatorType,
  frequency: number,
  at: number,
  peak: number,
  attack: number,
  decay: number,
  bend = 1,
  bendSeconds = 0.03
) => {
  const level = kit.gain();
  const end = hit(level.gain, at, peak, attack, decay);
  const osc = kit.osc(type, frequency, at, end + 0.005);
  if (bend !== 1) {
    glide(osc.frequency, at, frequency * bend, frequency, bendSeconds);
  }
  osc.connect(level);
  return level;
};

/* a puff of noise, to be chained through a filter */
const burst = (
  kit: IKit,
  at: number,
  peak: number,
  attack: number,
  decay: number
) => {
  const level = kit.gain();
  const end = hit(level.gain, at, peak, attack, decay);
  kit.noise(at, end + 0.005).connect(level);
  return level;
};

/* one very short tick on a gain that is silent in between */
const pop = (param: AudioParam, at: number, peak: number, seconds: number) => {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + 0.001);
  param.linearRampToValueAtTime(0, at + 0.001 + seconds);
};

/* the shortest a slot of pops may be, so that they never run into each other */
const SLOT = 0.025;

/* sparks: ticks at uneven times on one stream of noise */
const pops = (
  kit: IKit,
  at: number,
  seconds: number,
  count: number,
  peak: number
) => {
  const level = kit.gain();
  const ticks = Math.max(1, Math.min(count, Math.floor(seconds / SLOT)));
  const slot = seconds / ticks;
  for (let i = 0; i < ticks; i++) {
    pop(
      level.gain,
      at + (i + kit.random() * 0.5) * slot,
      peak * between(kit, 0.35, 1),
      Math.min(0.014, slot * 0.45)
    );
  }
  kit.noise(at, at + seconds + 0.01).connect(level);
  return level;
};

/* a small bell: partials that are not in tune with a string */
const BELL = [
  [1, 1, 1],
  [2, 0.35, 0.6],
  [2.76, 0.22, 0.35],
  [5.4, 0.08, 0.2],
];

const bell = (
  kit: IKit,
  frequency: number,
  at: number,
  peak: number,
  decay: number,
  room: AudioNode
) =>
  BELL.forEach(([ratio, level, length]) => {
    const partial = tone(
      kit,
      "sine",
      frequency * ratio,
      at,
      peak * level,
      0.003,
      decay * length
    );
    kit.chain(partial);
    partial.connect(room);
  });

/* a square wave that drops into its note while the filter closes */
const zap = (
  kit: IKit,
  frequency: number,
  at: number,
  peak: number,
  decay: number,
  echo: number
) => {
  const filter = kit.filter("lowpass", 5000, 1.2);
  glide(filter.frequency, at, 7000, 1600, decay);
  tone(kit, "square", frequency, at, peak, 0.004, decay, 2, 0.028).connect(
    filter
  );
  tone(kit, "sine", frequency * 2, at, peak * 0.35, 0.004, decay * 0.7).connect(
    filter
  );
  kit.chain(filter);
  if (echo) filter.connect(kit.room(echo));
};

/* ---------- the game ---------- */

/* a papery tick and a blip, a few cents off every time */
const flip: Recipe = (kit, at) => {
  const pitch = 700 * Math.pow(2, between(kit, -70, 70) / 1200);
  kit.chain(
    burst(kit, at, 0.7, 0.002, 0.028),
    kit.filter("highpass", 1500),
    kit.filter("bandpass", between(kit, 2600, 3800), 0.8)
  );
  kit.chain(tone(kit, "triangle", pitch, at + 0.004, 0.5, 0.003, 0.05, 1.5));
};

/* crackle, and glints further up the scale the match is on */
const sparkle = (kit: IKit, at: number, step: number, amount: number) => {
  kit.chain(
    pops(kit, at, 0.34, 7 + amount, 0.16),
    kit.filter("highpass", 5200)
  );

  const room = kit.room(0.5);
  const glints = Math.min(2 + amount - COMBO, 5);
  for (let i = 0; i < glints; i++) {
    const glint = tone(
      kit,
      "sine",
      ladderPitch(step + 5 + Math.floor(kit.random() * 5)),
      at + 0.06 + i * 0.05 + between(kit, 0, 0.02),
      0.13,
      0.002,
      0.11
    );
    kit.chain(glint);
    glint.connect(room);
  }
};

/* two notes up the ladder, higher with every match in a row */
const match: Recipe = (kit, at, { streak = 1 }) => {
  const step = streakStep(streak);
  zap(kit, ladderPitch(step), at, 0.42, 0.1, 0);
  zap(kit, ladderPitch(step + 2), at + 0.075, 0.5, 0.24, 0.3);
  if (streak >= COMBO) sparkle(kit, at + 0.07, step, Math.min(streak, 8));
};

/* a soft thud with a low buzz in it: heard often, so it stays gentle */
const miss: Recipe = (kit, at) => {
  kit.chain(tone(kit, "sine", 74, at, 0.7, 0.008, 0.17, 2, 0.09));

  const buzz = kit.filter("lowpass", 700, 0.8);
  /* two saws a little apart beat against each other */
  tone(kit, "sawtooth", 92, at, 0.3, 0.012, 0.13).connect(buzz);
  tone(kit, "sawtooth", 97, at, 0.3, 0.012, 0.13).connect(buzz);
  /* a small speaker has no bass: this sinking note is the miss there */
  tone(kit, "triangle", 165, at, 0.22, 0.012, 0.14, 1.5, 0.12).connect(buzz);
  kit.chain(buzz);
};

/* how many ticks a deal makes and how long they take, more for a big board */
export const dealTicks = (cards: number) => {
  const dealt = Math.min(60, Math.max(2, Math.floor(cards) || 2));
  return {
    count: Math.min(14, Math.max(5, Math.round(dealt / 3))),
    seconds: 0.22 + dealt * 0.008,
  };
};

/* the cards need a moment to fly in before the first one lands */
const DEAL_WAIT = 0.1;

/* cards landing: one stream of noise, opened for a flutter of ticks */
const deal: Recipe = (kit, at, { cards = 12 }) => {
  const { count, seconds } = dealTicks(cards);
  const start = at + DEAL_WAIT;
  const end = start + seconds + 0.03;
  const slot = seconds / count;

  const ticks = kit.gain();
  const blips = kit.gain();
  const paper = kit.filter("bandpass", 1700, 1.1);
  glide(paper.frequency, start, 1700, 3600, seconds);
  const pitch = kit.osc("triangle", ladderPitch(3), start, end);

  for (let i = 0; i < count; i++) {
    const t = start + (i + kit.random() * 0.35) * slot;
    const length = Math.min(0.022, slot * 0.5);
    pop(ticks.gain, t, between(kit, 0.5, 0.9), length);
    pop(blips.gain, t, 0.14, length);
    pitch.frequency.setValueAtTime(ladderPitch(3 + (i % 7)), t);
  }

  kit.noise(start, end).connect(ticks);
  kit.chain(ticks, paper);
  pitch.connect(blips);
  kit.chain(blips);
};

/* fifths piled up with a sharp fourth on top: bright and a little eerie */
const WIN_RUN = [62, 69, 76, 80, 83, 85, 90];
const WIN_CHORD = [74, 81, 85, 90];
const WIN_STEP = 0.085;

/* a run up, then a chord that shimmers while it dies away */
const win: Recipe = (kit, at) => {
  const room = kit.room(0.45);

  WIN_RUN.forEach((note, i) => {
    const filter = kit.filter("lowpass", 3800, 1);
    const t = at + i * WIN_STEP;
    tone(kit, "square", midi(note), t, 0.3, 0.004, 0.16, 2, 0.015).connect(
      filter
    );
    tone(kit, "sine", midi(note) * 2, t, 0.1, 0.004, 0.1).connect(filter);
    kit.chain(filter);
    filter.connect(room);
  });

  const landing = at + WIN_RUN.length * WIN_STEP + 0.04;
  kit.chain(tone(kit, "sine", midi(38), landing, 0.3, 0.012, 0.6));

  WIN_CHORD.forEach((note, i) => {
    const t = landing + i * 0.018;
    const pitch = midi(note);
    /* two voices a few cents apart beat slowly */
    [
      tone(kit, "triangle", pitch, t, 0.2, 0.012, 1.05),
      tone(kit, "sine", pitch * 1.004, t, 0.16, 0.012, 1.05),
    ].forEach((voice) => {
      kit.chain(voice);
      voice.connect(room);
    });

    /* and an octave above them one that trembles */
    const tremble = kit.gain(0.55);
    const depth = kit.gain(0.45);
    kit.osc("sine", 5.5 + i * 1.3, t, t + 1.08).connect(depth);
    depth.connect(tremble.gain);
    kit.chain(tone(kit, "sine", pitch * 2.003, t, 0.09, 0.03, 1), tremble);
    tremble.connect(room);
  });

  kit.chain(pops(kit, landing, 0.7, 16, 0.14), kit.filter("highpass", 6000));
};

/* ---------- the board ---------- */

/* a click on the board in wild mode: a thump and a sweep of noise */
const shockwave: Recipe = (kit, at) => {
  kit.chain(tone(kit, "sine", 52, at, 0.9, 0.005, 0.24, 3, 0.14));

  const sweep = kit.filter("lowpass", 2600, 2.5);
  glide(sweep.frequency, at, 2600, 160, 0.24);
  kit.chain(burst(kit, at, 0.35, 0.008, 0.22), sweep);
};

/* lightning at the cursor: a few sparks, hardly there */
const crackle: Recipe = (kit, at) => {
  kit.chain(
    pops(kit, at, 0.11, 3 + Math.floor(kit.random() * 2), 1),
    kit.filter("highpass", between(kit, 2800, 4200))
  );
};

/* ---------- buttons and dialogs ---------- */

const click: Recipe = (kit, at) => {
  kit.chain(tone(kit, "sine", 880, at, 0.5, 0.002, 0.035, 1.4, 0.02));
  kit.chain(burst(kit, at, 0.18, 0.001, 0.012), kit.filter("highpass", 3000));
};

/* two notes, up for a dialog that opens and down for one that closes */
const pair =
  (first: number, second: number): Recipe =>
  (kit, at) => {
    const soft = kit.filter("lowpass", 2600);
    tone(kit, "triangle", first, at, 0.45, 0.004, 0.07).connect(soft);
    tone(kit, "triangle", second, at + 0.06, 0.45, 0.004, 0.1).connect(soft);
    kit.chain(soft);
    soft.connect(kit.room(0.2));
  };

/* a switch that went on, and what the volume slider plays */
const blip: Recipe = (kit, at) => {
  kit.chain(tone(kit, "triangle", ladderPitch(5), at, 0.5, 0.004, 0.1));
  kit.chain(tone(kit, "sine", ladderPitch(5) * 2, at, 0.15, 0.004, 0.06));
};

/* ---------- more players, more to win ---------- */

const turn: Recipe = (kit, at, { player }) =>
  bell(kit, turnPitch(player), at, 0.5, 0.32, kit.room(0.3));

/* steps on the ladder: up, a step back, and up again */
const ACHIEVEMENT = [5, 8, 7, 10, 12];

const achievement: Recipe = (kit, at) => {
  const room = kit.room(0.5);
  ACHIEVEMENT.forEach((step, i) => {
    const last = i === ACHIEVEMENT.length - 1;
    bell(
      kit,
      ladderPitch(step),
      at + i * 0.07,
      last ? 0.42 : 0.3,
      last ? 0.55 : 0.2,
      room
    );
  });
  kit.chain(pops(kit, at + 0.28, 0.3, 8, 0.2), kit.filter("highpass", 6000));
};

/* ---------- spells ---------- */

const unit = (value: number) => Math.min(1, Math.max(0, value || 0));

/* a breath of air that opens upwards, and glints in it: more for a higher tier */
const glimpse: Recipe = (kit, at, { tier = 1 }) => {
  const air = kit.filter("bandpass", 900, 1.4);
  glide(air.frequency, at, 900, 5200, 0.3);
  kit.chain(burst(kit, at, 0.55, 0.05, 0.28), air);

  const room = kit.room(0.5);
  for (let i = 0; i <= tier; i++) {
    const glint = tone(
      kit,
      "sine",
      ladderPitch(7 + i * 2),
      at + 0.04 + i * 0.06,
      0.32,
      0.004,
      0.15
    );
    kit.chain(glint);
    glint.connect(room);
  }
};

/* a low fifth that swells like a dome closing, and a bell on its rim */
const ward: Recipe = (kit, at, { tier = 1 }) => {
  const dome = kit.filter("lowpass", 1100, 0.8);
  tone(kit, "triangle", midi(45), at, 0.5, 0.04, 0.5).connect(dome);
  tone(kit, "triangle", midi(52), at + 0.03, 0.42, 0.05, 0.5).connect(dome);
  tone(kit, "sine", midi(57), at + 0.06, 0.3, 0.07, 0.45).connect(dome);
  kit.chain(dome);

  const room = kit.room(0.45);
  bell(kit, midi(81), at + 0.09, 0.3, 0.4, room);
  if (tier > 1) bell(kit, midi(88), at + 0.19, 0.24, 0.35, room);
};

/* glass that gives but holds: a tick, and two notes falling */
const forgive: Recipe = (kit, at) => {
  kit.chain(burst(kit, at, 0.5, 0.001, 0.04), kit.filter("highpass", 4200));
  const room = kit.room(0.4);
  bell(kit, midi(88), at + 0.01, 0.36, 0.2, room);
  bell(kit, midi(81), at + 0.11, 0.3, 0.3, room);
};

/* a sonar: one clear ping and what comes back of it, fainter each time */
const echo: Recipe = (kit, at, { tier = 1 }) => {
  const room = kit.room(0.5);
  [1, 0.42, 0.18].forEach((level, i) => {
    const ping = tone(
      kit,
      "sine",
      ladderPitch(8 + tier),
      at + i * 0.17,
      0.55 * level,
      0.004,
      0.2,
      1.06,
      0.05
    );
    kit.chain(ping);
    ping.connect(room);
  });
};

/* a crack, a saw that falls through the floor, and sparks after it */
const chain: Recipe = (kit, at, { tier = 1 }) => {
  kit.chain(burst(kit, at, 0.8, 0.001, 0.05), kit.filter("highpass", 2200));

  const body = kit.filter("lowpass", 3600, 1.5);
  glide(body.frequency, at, 6000, 500, 0.3);
  tone(kit, "sawtooth", 150, at, 0.5, 0.003, 0.3, 9, 0.11).connect(body);
  tone(kit, "square", 75, at, 0.3, 0.004, 0.32, 6, 0.14).connect(body);
  kit.chain(body);
  body.connect(kit.room(0.35));

  kit.chain(tone(kit, "sine", 58, at + 0.01, 0.7, 0.006, 0.26, 2.4, 0.1));
  kit.chain(
    pops(kit, at + 0.05, 0.3 + tier * 0.06, 8 + tier * 4, 0.3),
    kit.filter("highpass", 4800)
  );
  /* at the last tier the bolt is heard to land a second time */
  if (tier >= 3) zap(kit, ladderPitch(6), at + 0.24, 0.3, 0.16, 0.3);
};

const NOVA_CHORD = [69, 76, 81, 88];

/* air rushing in, the bang, and a chord of glass ringing out */
const nova: Recipe = (kit, at, { tier = 1 }) => {
  const rush = kit.filter("lowpass", 300, 1.2);
  glide(rush.frequency, at, 300, 7000, 0.2);
  kit.chain(burst(kit, at, 0.6, 0.17, 0.25), rush);

  const bang = at + 0.17;
  kit.chain(tone(kit, "sine", 46, bang, 0.9, 0.006, 0.5, 3.2, 0.18));

  const room = kit.room(0.5);
  NOVA_CHORD.slice(0, 2 + tier).forEach((note, i) => {
    const glass = tone(
      kit,
      "triangle",
      midi(note),
      bang + i * 0.02,
      0.2,
      0.008,
      0.45 + tier * 0.1
    );
    kit.chain(glass);
    glass.connect(room);
  });
  kit.chain(
    pops(kit, bang, 0.35 + tier * 0.1, 10 + tier * 4, 0.2),
    kit.filter("highpass", 5600)
  );
};

/* a dry double knock: nothing happens */
const nomana: Recipe = (kit, at) => {
  const dull = kit.filter("lowpass", 900);
  tone(kit, "triangle", 196, at, 0.5, 0.003, 0.05, 1.2, 0.03).connect(dull);
  tone(kit, "triangle", 147, at + 0.075, 0.5, 0.003, 0.06, 1.2, 0.03).connect(
    dull
  );
  kit.chain(dull);
};

/* a drop into the meter, higher the fuller it is */
const mana: Recipe = (kit, at, { fill = 0.5 }) => {
  const pitch = ladderPitch(4 + Math.round(unit(fill) * 6));
  const drop = tone(kit, "sine", pitch, at, 0.5, 0.004, 0.11, 0.6, 0.07);
  kit.chain(drop);
  drop.connect(kit.room(0.3));
};

/* the ladder taken two steps at a time, up to a note that shines */
const EVOLVE = [2, 4, 5, 7, 9, 12];

const evolve: Recipe = (kit, at) => {
  const room = kit.room(0.55);
  kit.chain(tone(kit, "sine", midi(43), at, 0.3, 0.04, 0.8));
  EVOLVE.forEach((step, i) => {
    const last = i === EVOLVE.length - 1;
    bell(
      kit,
      ladderPitch(step),
      at + i * 0.075,
      last ? 0.42 : 0.28,
      last ? 0.6 : 0.2,
      room
    );
  });
  kit.chain(pops(kit, at + 0.4, 0.4, 12, 0.18), kit.filter("highpass", 6000));
};

/*
 * The mix. Levels were set by rendering every sound and measuring it (see
 * e2e/scenarios/sound.js): the match and the win lead, what is heard all the
 * time stays well below them.
 */
export const SOUNDS: Record<SoundName, ISound> = {
  flip: { level: 0.2, length: 0.1, play: flip },
  match: { level: 0.45, length: 0.55, play: match },
  miss: { level: 0.115, length: 0.22, play: miss },
  deal: { level: 0.19, length: 0.9, play: deal },
  win: { level: 0.42, length: 1.9, play: win },
  shockwave: { level: 0.2, length: 0.3, play: shockwave },
  crackle: { level: 0.023, length: 0.15, play: crackle },
  click: { level: 0.09, length: 0.07, play: click },
  open: {
    level: 0.17,
    length: 0.2,
    play: pair(ladderPitch(3), ladderPitch(6)),
  },
  close: {
    level: 0.17,
    length: 0.2,
    play: pair(ladderPitch(6), ladderPitch(3)),
  },
  blip: { level: 0.27, length: 0.13, play: blip },
  turn: { level: 0.19, length: 0.36, play: turn },
  achievement: { level: 0.4, length: 0.9, play: achievement },
  glimpse: { level: 0.3, length: 0.5, play: glimpse },
  ward: { level: 0.3, length: 0.8, play: ward },
  echo: { level: 0.3, length: 0.65, play: echo },
  chain: { level: 0.42, length: 0.7, play: chain },
  nova: { level: 0.45, length: 1.1, play: nova },
  forgive: { level: 0.3, length: 0.5, play: forgive },
  nomana: { level: 0.12, length: 0.2, play: nomana },
  mana: { level: 0.08, length: 0.2, play: mana },
  evolve: { level: 0.4, length: 1.1, play: evolve },
};
