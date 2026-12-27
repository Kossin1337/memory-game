import { describe, expect, it, vi } from "vitest";

import { getDeck } from "../src/game/config";
import { createCards, seededRandom } from "../src/game/deck";
import { GameEvent, eventsBetween } from "../src/game/events";
import { gameReducer, initialGameState } from "../src/game/gameReducer";
import { parsePreferences } from "../src/game/preferences";
import {
  defaultSoundPreferences,
  parseSoundPreferences,
} from "../src/game/soundPreferences";
import {
  COMBO,
  LADDER_BASE,
  LADDER_TOP,
  SOUND_NAMES,
  SoundEvent,
  createRateLimit,
  createVoicePool,
  hapticFor,
  ladderPitch,
  mayVibrate,
  soundsFor,
  streakPitch,
  streakStep,
  turnPitch,
  volumeToGain,
} from "../src/app/sound/cues";
import { MAX_VOICES, createSoundEngine } from "../src/app/sound/engine";
import { SOUNDS, dealTicks } from "../src/app/sound/recipes";
import { IBus, createBus, startVoice } from "../src/app/sound/synth";

import { FakeContext, FakeNode, FakeParam, seeded } from "./soundHelpers";

const semitones = (frequency: number) =>
  Math.round(12 * Math.log2(frequency / LADDER_BASE));

describe("the pitch ladder", () => {
  it("starts on the base note and climbs with the streak", () => {
    expect(streakPitch(1)).toBeCloseTo(LADDER_BASE);
    for (let streak = 2; streak <= LADDER_TOP + 1; streak++) {
      expect(streakPitch(streak)).toBeGreaterThan(streakPitch(streak - 1));
    }
  });

  it("only ever plays notes of one pentatonic scale", () => {
    for (let step = 0; step < 30; step++) {
      expect([0, 2, 4, 7, 9]).toContain(semitones(ladderPitch(step)) % 12);
    }
    /* neighbours are a tone or a minor third apart, never a semitone */
    for (let step = 1; step < 30; step++) {
      const leap =
        semitones(ladderPitch(step)) - semitones(ladderPitch(step - 1));
      expect([2, 3]).toContain(leap);
    }
  });

  it("stays on the top step however long the streak", () => {
    expect(streakStep(LADDER_TOP + 1)).toBe(LADDER_TOP);
    expect(streakPitch(21)).toBe(streakPitch(LADDER_TOP + 1));
    expect(streakPitch(1000)).toBe(streakPitch(LADDER_TOP + 1));
    expect(streakPitch(LADDER_TOP + 1)).toBeCloseTo(LADDER_BASE * 4);
  });

  it("plays the base note for a streak that makes no sense", () => {
    [0, -4, NaN, Infinity * 0, 0.5].forEach((streak) =>
      expect(streakPitch(streak)).toBeCloseTo(LADDER_BASE)
    );
    expect(ladderPitch(-3)).toBeCloseTo(LADDER_BASE);
  });

  it("gives every player a note of their own", () => {
    const notes = [0, 1, 2, 3].map(turnPitch);
    expect(new Set(notes).size).toBe(4);
    expect(turnPitch(4)).toBe(turnPitch(0));
    expect(turnPitch("second")).toBe(turnPitch(0));
    expect(turnPitch(undefined)).toBe(turnPitch(0));
    expect(turnPitch(NaN)).toBe(turnPitch(0));
    expect(turnPitch(-1)).toBe(turnPitch(1));
  });
});

describe("events and their sounds", () => {
  const names = (event: SoundEvent) => soundsFor(event).map((cue) => cue.sound);

  it("maps every event of the game", () => {
    expect(soundsFor({ type: "deal", cards: 42 })).toEqual([
      { sound: "deal", options: { cards: 42 } },
    ]);
    expect(names({ type: "flip", position: 3 })).toEqual(["flip"]);
    expect(names({ type: "miss", positions: [1, 2] })).toEqual(["miss"]);
    expect(names({ type: "hide" })).toEqual([]);
    expect(names({ type: "win", turns: 9, timeMs: 1000 })).toEqual(["win"]);
  });

  it("hands the streak to the match", () => {
    const [cue] = soundsFor({ type: "match", positions: [0, 1], streak: 4 });
    expect(cue.sound).toBe("match");
    expect(cue.options?.streak).toBe(4);
  });

  it("plays the fanfare after the last match, not over it", () => {
    const [match] = soundsFor({ type: "match", positions: [0, 1], streak: 1 });
    const [win] = soundsFor({ type: "win", turns: 6, timeMs: 1 });
    expect(win.options?.delay).toBeGreaterThan(
      (match.options?.delay ?? 0) + 0.2
    );
  });

  it("chimes for a turn in a game with more players", () => {
    expect(soundsFor({ type: "turn", player: 2 })).toMatchObject([
      { sound: "turn", options: { player: 2 } },
    ]);
    expect(soundsFor({ type: "turn" })).toMatchObject([
      { sound: "turn", options: { player: 0 } },
    ]);
  });

  it("stays silent for events it does not know", () => {
    const unknown = { type: "shuffle" } as unknown as SoundEvent;
    expect(soundsFor(unknown)).toEqual([]);
    expect(hapticFor(unknown)).toBeNull();
  });

  it("only uses sounds that exist", () => {
    const events: SoundEvent[] = [
      { type: "deal", cards: 12 },
      { type: "flip", position: 0 },
      { type: "match", positions: [0, 1], streak: 2 },
      { type: "miss", positions: [0, 1] },
      { type: "hide" },
      { type: "win", turns: 1, timeMs: 1 },
      { type: "turn", player: 1 },
    ];
    events.forEach((event) =>
      names(event).forEach((name) => expect(SOUND_NAMES).toContain(name))
    );
    SOUND_NAMES.forEach((name) => expect(SOUNDS[name]).toBeDefined());
  });

  it("follows a whole game", () => {
    const cards = createCards(getDeck("ghosts").images, 6, seededRandom("s"));
    let state = gameReducer(initialGameState, {
      type: "start",
      difficultyId: "easy",
      deckId: "ghosts",
      cards,
    });
    const heard = names(eventsBetween(initialGameState, state)[0]);

    const flip = (position: number) => {
      const next = gameReducer(state, {
        type: "flip",
        id: cards[position].id,
        now: 1,
      });
      eventsBetween(state, next).forEach((event: GameEvent) =>
        heard.push(...names(event))
      );
      state = next;
    };

    /* one miss, the cards turn back, then every pair */
    const other = cards.findIndex((card) => card.src !== cards[0].src);
    flip(0);
    flip(other);
    state = gameReducer(state, { type: "hideMismatch" });
    cards.forEach((card, i) => {
      const partner = cards.findIndex((c, j) => j > i && c.src === card.src);
      if (partner < 0) return;
      flip(i);
      flip(partner);
    });

    expect(heard.slice(0, 4)).toEqual(["deal", "flip", "flip", "miss"]);
    expect(heard.filter((name) => name === "match")).toHaveLength(6);
    expect(heard.filter((name) => name === "flip")).toHaveLength(14);
    expect(heard.slice(-2)).toEqual(["match", "win"]);
  });
});

describe("haptics", () => {
  const gates = {
    enabled: true,
    supported: true,
    reducedMotion: false,
    hidden: false,
  };

  it("pulses once for a match and twice from a combo on", () => {
    const pulses = (streak: number) =>
      hapticFor({ type: "match", positions: [0, 1], streak })?.length;
    expect(pulses(1)).toBe(1);
    expect(pulses(COMBO - 1)).toBe(1);
    /* on, off, on */
    expect(pulses(COMBO)).toBe(3);
    expect(pulses(9)).toBe(3);
  });

  it("is softest for a miss and longest for a win", () => {
    const total = (event: SoundEvent) =>
      (hapticFor(event) ?? []).reduce((sum, ms) => sum + ms, 0);
    const miss = total({ type: "miss", positions: [0, 1] });
    const match = total({ type: "match", positions: [0, 1], streak: 1 });
    const win = total({ type: "win", turns: 1, timeMs: 1 });

    expect(miss).toBeGreaterThan(0);
    expect(miss).toBeLessThan(match);
    expect(win).toBeGreaterThan(match);
    expect(win).toBeLessThan(400);
  });

  it("leaves flips, deals and turned back cards alone", () => {
    expect(hapticFor({ type: "flip", position: 1 })).toBeNull();
    expect(hapticFor({ type: "deal", cards: 12 })).toBeNull();
    expect(hapticFor({ type: "hide" })).toBeNull();
    expect(hapticFor({ type: "turn", player: 1 })).toBeNull();
  });

  it("only vibrates when everything allows it", () => {
    expect(mayVibrate(gates)).toBe(true);
    expect(mayVibrate({ ...gates, enabled: false })).toBe(false);
    expect(mayVibrate({ ...gates, supported: false })).toBe(false);
    expect(mayVibrate({ ...gates, reducedMotion: true })).toBe(false);
    expect(mayVibrate({ ...gates, hidden: true })).toBe(false);
  });
});

describe("sound preferences", () => {
  it("gives preferences saved before there was sound the defaults", () => {
    const old = { difficultyId: "hard", deckId: "ghosts", theme: "purple" };
    expect(parsePreferences(old)).toMatchObject({
      ...old,
      sound: true,
      volume: 0.6,
      haptics: true,
    });
    expect(parseSoundPreferences(null)).toEqual(defaultSoundPreferences);
    expect(parseSoundPreferences("broken")).toEqual(defaultSoundPreferences);
    expect(parseSoundPreferences([1, 2])).toEqual(defaultSoundPreferences);
  });

  it("reads what was saved", () => {
    const saved = { sound: false, volume: 0.25, haptics: false };
    expect(parseSoundPreferences(saved)).toEqual(saved);
    expect(parsePreferences({ ...saved, theme: "red" })).toMatchObject({
      ...saved,
      theme: "red",
    });
    expect(parseSoundPreferences({ volume: 0 }).volume).toBe(0);
  });

  it("ignores nonsense", () => {
    expect(
      parseSoundPreferences({ sound: "yes", volume: "loud", haptics: 1 })
    ).toEqual(defaultSoundPreferences);
    expect(parseSoundPreferences({ volume: NaN }).volume).toBe(0.6);
    expect(parseSoundPreferences({ volume: null }).volume).toBe(0.6);
    expect(parseSoundPreferences({ volume: Infinity }).volume).toBe(0.6);
  });

  it("keeps the volume between nothing and full", () => {
    expect(parseSoundPreferences({ volume: 7 }).volume).toBe(1);
    expect(parseSoundPreferences({ volume: -2 }).volume).toBe(0);
  });

  it("turns the slider into a gain that never exceeds one", () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(5)).toBe(1);
    expect(volumeToGain(-1)).toBe(0);
    expect(volumeToGain(NaN)).toBe(0);
    for (let volume = 0.05; volume <= 1; volume += 0.05) {
      expect(volumeToGain(volume)).toBeGreaterThan(volumeToGain(volume - 0.05));
    }
    /* the default is well below full */
    expect(volumeToGain(defaultSoundPreferences.volume)).toBeLessThan(0.5);
  });
});

describe("voices", () => {
  it("keeps as many as the limit and hands back the oldest", () => {
    const pool = createVoicePool<number>(3);
    expect(pool.add(1)).toEqual([]);
    expect(pool.add(2)).toEqual([]);
    expect(pool.add(3)).toEqual([]);
    expect(pool.add(4)).toEqual([1]);
    expect(pool.add(5)).toEqual([2]);
    expect(pool.all()).toEqual([3, 4, 5]);
    expect(pool.size).toBe(3);
  });

  it("forgets a voice that has ended", () => {
    const pool = createVoicePool<string>(2);
    pool.add("a");
    pool.add("b");
    pool.remove("a");
    pool.remove("gone");
    expect(pool.all()).toEqual(["b"]);
    expect(pool.add("c")).toEqual([]);
    expect(pool.size).toBe(2);
  });

  it("limits how often a sound may repeat", () => {
    const allowed = createRateLimit(100);
    expect(allowed(0)).toBe(true);
    expect(allowed(50)).toBe(false);
    expect(allowed(99)).toBe(false);
    expect(allowed(100)).toBe(true);
    expect(allowed(150)).toBe(false);
    expect(allowed(1000)).toBe(true);
  });
});

/* ---------- recipes, on an audio context that only takes notes ---------- */

const AT = 2;

const build = (name: (typeof SOUND_NAMES)[number], options = {}, seed = 1) => {
  const context = new FakeContext();
  const random = seeded(seed);
  const bus = createBus(context as unknown as BaseAudioContext, 1, random);
  const fixed = context.nodes.length;
  const ended = vi.fn();
  const voice = startVoice(bus, SOUNDS[name], AT, options, random, ended);
  return { context, bus, voice, ended, nodes: context.nodes.slice(fixed) };
};

const VARIANTS: [(typeof SOUND_NAMES)[number], object][] = [
  ...SOUND_NAMES.map((name): [typeof name, object] => [name, {}]),
  ...[1, 2, 3, 4, 7, 11, 12, 40].map((streak): ["match", object] => [
    "match",
    { streak },
  ]),
  ...[0, 2, 12, 20, 30, 42, 500].map((cards): ["deal", object] => [
    "deal",
    { cards },
  ]),
  ...[0, 1, 2, 3, 7].map((player): ["turn", object] => ["turn", { player }]),
  ["match", { streak: NaN }],
  ["deal", { cards: NaN }],
  ["turn", { player: "x" }],
  ["shockwave", { gain: 0.4 }],
  ["flip", { gain: 12 }],
];

describe("recipes", () => {
  it("have a place in the mix and an end", () => {
    SOUND_NAMES.forEach((name) => {
      const { level, length } = SOUNDS[name];
      expect(level).toBeGreaterThan(0);
      expect(level).toBeLessThanOrEqual(1);
      expect(length).toBeGreaterThan(0.03);
      expect(length).toBeLessThanOrEqual(2);
    });
    /* what is heard all the time is mixed below what is worth a cheer */
    ["miss", "click", "crackle", "flip"].forEach((quiet) => {
      expect(SOUNDS[quiet as "miss"].level).toBeLessThan(SOUNDS.match.level);
      expect(SOUNDS[quiet as "miss"].level).toBeLessThan(SOUNDS.win.level);
    });
  });

  it("start their sources at the cue and stop them within their length", () => {
    VARIANTS.forEach(([name, options]) => {
      const { context, nodes } = build(name, options);
      const sources = nodes.filter((node) => node.startTime !== null);
      expect(sources.length, name).toBeGreaterThan(0);
      sources.forEach((source) => {
        expect(source.startTime, name).toBeGreaterThanOrEqual(AT);
        expect(source.stopTime, name).toBeGreaterThan(source.startTime!);
        expect(source.stopTime, name).toBeLessThanOrEqual(
          AT + SOUNDS[name].length
        );
      });
      expect(context.sources.length).toBe(sources.length);
    });
  });

  it("keep every gain, pitch and time within bounds", () => {
    VARIANTS.forEach(([name, options]) => {
      for (let seed = 1; seed <= 5; seed++) {
        const { nodes } = build(name, options, seed);
        nodes.forEach((node) => {
          Object.values(node.params).forEach((param) => {
            const values = [param.value, ...param.events.map((e) => e.value)];
            const where = `${name} ${node.kind}.${param.name}`;

            values.forEach((value) => {
              expect(Number.isFinite(value), where).toBe(true);
              if (param.name === "gain") {
                expect(value, where).toBeGreaterThanOrEqual(0);
                expect(value, where).toBeLessThanOrEqual(1);
              }
              if (param.name === "frequency") {
                /* the slowest is a tremolo, the highest a bell's partial */
                expect(value, where).toBeGreaterThanOrEqual(
                  node.kind === "filter" ? 100 : 4
                );
                expect(value, where).toBeLessThanOrEqual(12000);
              }
            });

            let before = AT;
            param.events.forEach(({ type, value, time }) => {
              expect(time, where).toBeGreaterThanOrEqual(before);
              expect(time, where).toBeLessThanOrEqual(AT + SOUNDS[name].length);
              /* an exponential ramp can't reach zero */
              if (type === "exponential") {
                expect(value, where).toBeGreaterThan(0);
              }
              before = time;
            });
          });
        });
      }
    });
  });

  it("open and close every source's gain from and to silence", () => {
    VARIANTS.forEach(([name, options]) => {
      const { nodes } = build(name, options);
      nodes
        .filter((node) => node.startTime !== null)
        .forEach((source) => {
          expect(source.outputs.length, name).toBeGreaterThan(0);
          source.outputs.forEach((output) => {
            const envelope = (output as FakeNode).gain;
            expect(envelope, `${name}: sources play into a gain`).toBeDefined();

            if (!envelope.events.length) {
              /* a steady gain is the depth of a tremolo, it feeds a param */
              const fed = (output as FakeNode).outputs;
              expect(fed.every((to) => to instanceof FakeParam)).toBe(true);
              return;
            }
            const first = envelope.events[0];
            const last = envelope.events[envelope.events.length - 1];
            expect(envelope.value, name).toBe(0);
            expect(first.value, name).toBe(0);
            expect(first.time, name).toBeGreaterThanOrEqual(source.startTime!);
            expect(last.value, name).toBe(0);
            expect(last.time, name).toBeLessThanOrEqual(source.stopTime!);
          });
        });
    });
  });

  it("make the match brighter and busier as the streak grows", () => {
    const highest = (streak: number) =>
      Math.max(
        ...build("match", { streak }, 3)
          .nodes.filter((node) => node.type === "square")
          .map((node) => node.frequency.events[1].value)
      );
    expect(highest(2)).toBeGreaterThan(highest(1));
    expect(highest(6)).toBeGreaterThan(highest(3));
    expect(highest(30)).toBe(highest(LADDER_TOP + 1));

    const size = (streak: number) => build("match", { streak }).nodes.length;
    expect(size(COMBO - 1)).toBe(size(1));
    /* the sparkle */
    expect(size(COMBO)).toBeGreaterThan(size(COMBO - 1));
  });

  it("never sound exactly the same twice", () => {
    const pitch = (seed: number) =>
      build("flip", {}, seed)
        .nodes.filter((node) => node.kind === "oscillator")
        .map((node) => node.frequency.events[1].value)[0];
    const pitches = [1, 2, 3, 4, 5, 6].map(pitch);
    expect(new Set(pitches).size).toBe(6);
    /* but always within a semitone of each other */
    pitches.forEach((value) => {
      expect(value).toBeGreaterThan(700 / 1.06);
      expect(value).toBeLessThan(700 * 1.06);
    });
  });

  it("deal a flutter that grows with the board, as one voice", () => {
    expect(dealTicks(42).count).toBeGreaterThan(dealTicks(12).count);
    expect(dealTicks(42).seconds).toBeGreaterThan(dealTicks(12).seconds);
    [0, -5, NaN, 12, 42, 1e6].forEach((cards) => {
      const { count, seconds } = dealTicks(cards);
      expect(count).toBeGreaterThanOrEqual(5);
      expect(count).toBeLessThanOrEqual(14);
      expect(seconds).toBeGreaterThan(0.2);
      expect(seconds).toBeLessThan(0.75);
    });
    /* 42 cards are not 42 voices: one stream of noise and one oscillator */
    const sources = build("deal", { cards: 42 }).nodes.filter(
      (node) => node.startTime !== null
    );
    expect(sources).toHaveLength(2);
  });
});

describe("a voice", () => {
  const connected = (nodes: FakeNode[]) =>
    nodes.filter((node) => !node.disconnected).length;

  it("takes itself apart when its last source has ended", () => {
    VARIANTS.forEach(([name, options]) => {
      const { context, nodes, ended } = build(name, options);
      expect(connected(nodes)).toBe(nodes.length);

      context.advance(AT + SOUNDS[name].length / 2);
      context.advance(AT + SOUNDS[name].length);
      expect(ended, name).toHaveBeenCalledTimes(1);
      expect(connected(nodes), name).toBe(0);
    });
  });

  it("leaves the bus alone", () => {
    const { context, nodes } = build("win");
    const bus = context.nodes.filter((node) => !nodes.includes(node));
    context.advance(AT + 5);
    expect(bus.length).toBe(4);
    expect(connected(bus)).toBe(4);
  });

  it("plays into the master and is as loud as its place in the mix", () => {
    const { bus, nodes } = build("shockwave", { gain: 0.5 });
    const [out] = nodes;
    expect(out.outputs).toEqual([bus.master]);
    expect(out.gain.value).toBeCloseTo(SOUNDS.shockwave.level * 0.5);
    /* a gain that makes no sense is no gain at all */
    expect(build("flip", { gain: 12 }).nodes[0].gain.value).toBeCloseTo(
      SOUNDS.flip.level
    );
    expect(build("flip", { gain: NaN }).nodes[0].gain.value).toBeCloseTo(
      SOUNDS.flip.level
    );
  });

  it("fades out when it is stopped early", () => {
    const { context, nodes, voice, ended } = build("win");
    context.advance(AT + 0.3);
    voice.stop(AT + 0.3);

    const fade = nodes[0].gain.events.slice(-1)[0];
    expect(fade).toMatchObject({ type: "target", value: 0, time: AT + 0.3 });
    context.sources.forEach((source) => {
      expect(source.stopTime).toBeLessThan(AT + 0.4);
      expect(source.stopTime).toBeGreaterThan(AT + 0.3);
    });

    context.advance(AT + 0.4);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(connected(nodes)).toBe(0);
  });
});

/* ---------- the engine ---------- */

const device = () => {
  const made: FakeContext[] = [];
  const fake = {
    made,
    hidden: false,
    available: true,
    refuses: false,
    visibility: [] as (() => void)[],
    createContext: vi.fn(() => {
      if (!fake.available) return null;
      const context = new FakeContext();
      context.refuses = fake.refuses;
      made.push(context);
      return context as unknown as AudioContext;
    }),
    isHidden: () => fake.hidden,
    onVisibility: (listener: () => void) => fake.visibility.push(listener),
    random: seeded(5),
  };
  return fake;
};

/* lets the promise of resume settle */
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

const master = (context: FakeContext) => context.nodes[0];

describe("the engine", () => {
  it("makes nothing before the first gesture", () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.play("flip");
    engine.play("win");
    engine.setVolume(0.3);
    engine.setEnabled(false);
    engine.setEnabled(true);

    expect(fake.createContext).not.toHaveBeenCalled();
    expect(engine.voices).toBe(0);
    expect(engine.unlocked).toBe(false);
  });

  it("starts from a gesture and plays the very first sound", () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    /* the context is still waking up when the click's own sound arrives */
    engine.play("flip");

    const [context] = fake.made;
    expect(fake.createContext).toHaveBeenCalledTimes(1);
    expect(context.resumes).toBe(1);
    expect(engine.voices).toBe(1);
    expect(context.sources.length).toBeGreaterThan(0);

    engine.unlock();
    engine.unlock();
    expect(fake.createContext).toHaveBeenCalledTimes(1);
  });

  it("starts at the saved volume, never louder", () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.setVolume(0.2);
    engine.unlock();
    expect(master(fake.made[0]).gain.value).toBeCloseTo(volumeToGain(0.2));

    const other = device();
    createSoundEngine(other).unlock();
    expect(master(other.made[0]).gain.value).toBeCloseTo(
      volumeToGain(defaultSoundPreferences.volume)
    );
  });

  it("glides to a new volume instead of jumping", () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    fake.made[0].advance(3);
    engine.setVolume(1);

    const { gain } = master(fake.made[0]);
    expect(gain.events).toEqual([{ type: "target", value: 1, time: 3 }]);
    engine.setVolume(0);
    expect(gain.events[1]).toMatchObject({ type: "target", value: 0 });
  });

  it("counts voices and lets them go when they end", async () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    await settled();
    const [context] = fake.made;
    const bus = context.nodes.length;

    engine.play("flip");
    engine.play("match", { streak: 4 });
    engine.play("win", { delay: 0.5 });
    expect(engine.voices).toBe(3);

    context.advance(0.2);
    expect(engine.voices).toBe(2);
    context.advance(5);
    expect(engine.voices).toBe(0);
    /* everything but the bus is disconnected again */
    expect(context.nodes.filter((node) => !node.disconnected)).toHaveLength(
      bus
    );
  });

  it("waits with a delayed sound", async () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    await settled();
    const [context] = fake.made;
    context.advance(10);
    engine.play("miss", { delay: 0.25 });

    const starts = context.sources.map((source) => source.startTime!);
    expect(Math.min(...starts)).toBeCloseTo(10.25);
  });

  it("steals the oldest voice when there are too many", async () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    await settled();
    const [context] = fake.made;

    for (let i = 0; i < 50; i++) engine.play("win");
    expect(engine.voices).toBe(MAX_VOICES);

    /* the stolen ones fade within a blink and are gone */
    context.advance(0.1);
    expect(engine.voices).toBe(MAX_VOICES);
    const sounding = context.sources.filter((source) => !source.ended);
    expect(sounding.length).toBeLessThan(context.sources.length / 3);

    context.advance(5);
    expect(engine.voices).toBe(0);
  });

  it("is silent when sound is off, and stops what is playing", async () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    await settled();
    const [context] = fake.made;
    engine.play("win");

    engine.setEnabled(false);
    engine.play("flip");
    expect(engine.voices).toBe(1);
    context.advance(0.1);
    expect(engine.voices).toBe(0);
    /* and the audio thread may sleep */
    expect(context.state).toBe("suspended");

    engine.unlock();
    expect(context.state).toBe("suspended");

    engine.setEnabled(true);
    await settled();
    expect(context.state).toBe("running");
    engine.play("flip");
    expect(engine.voices).toBe(1);
  });

  it("does not make a context while sound is off", () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.setEnabled(false);
    engine.unlock();
    expect(fake.createContext).not.toHaveBeenCalled();
  });

  it("sleeps while the page is hidden", async () => {
    const fake = device();
    const engine = createSoundEngine(fake);
    engine.unlock();
    await settled();
    const [context] = fake.made;
    engine.play("win");

    fake.hidden = true;
    fake.visibility.forEach((listener) => listener());
    expect(context.state).toBe("suspended");
    engine.play("flip");
    expect(context.sources.every((source) => source.stopTime! < 0.1)).toBe(
      true
    );

    fake.hidden = false;
    fake.visibility.forEach((listener) => listener());
    await settled();
    expect(context.state).toBe("running");
  });

  it("queues hardly anything on a context that will not wake", () => {
    const fake = device();
    fake.refuses = true;
    const engine = createSoundEngine(fake);
    engine.unlock();
    for (let i = 0; i < 20; i++) engine.play("match");
    expect(engine.voices).toBeLessThanOrEqual(3);

    /* and asks again on the next gesture */
    engine.unlock();
    expect(fake.made[0].resumes).toBe(2);
  });

  it("does nothing where there is no Web Audio", () => {
    const fake = device();
    fake.available = false;
    const engine = createSoundEngine(fake);
    engine.unlock();
    engine.unlock();
    engine.play("win");
    engine.setVolume(1);

    expect(fake.createContext).toHaveBeenCalledTimes(1);
    expect(engine.voices).toBe(0);
  });

  it("survives a browser that throws", () => {
    const fake = device();
    fake.createContext.mockImplementation(() => {
      throw new Error("no audio device");
    });
    const engine = createSoundEngine(fake);
    expect(() => {
      engine.unlock();
      engine.play("win");
      engine.setEnabled(false);
    }).not.toThrow();
  });

  it("can be imported and called on a server", async () => {
    const sound = await import("../src/app/sound/engine");
    expect(() => {
      sound.unlock();
      sound.play("flip");
      sound.setVolume(0.5);
      sound.setEnabled(true);
    }).not.toThrow();
  });
});

describe("the bus", () => {
  it("is master, limiter and a room, made once", () => {
    const context = new FakeContext();
    const bus: IBus = createBus(context as unknown as BaseAudioContext, 0.36);
    const kinds = context.nodes.map((node) => node.kind).sort();
    expect(kinds).toEqual(["compressor", "convolver", "gain", "gain"]);

    const [master, limiter] = context.nodes;
    expect(master.gain.value).toBe(0.36);
    expect(master.outputs).toEqual([limiter]);
    expect(limiter.outputs).toEqual([context.destination]);
    expect(bus.noise.length).toBeGreaterThan(context.sampleRate);
  });

  it("has noise without a hum in it", () => {
    const context = new FakeContext();
    const bus = createBus(context as unknown as BaseAudioContext, 1, seeded());
    const data = bus.noise.getChannelData(0);
    let sum = 0;
    let peak = 0;
    data.forEach((sample) => {
      sum += sample;
      peak = Math.max(peak, Math.abs(sample));
    });
    expect(Math.abs(sum / data.length)).toBeLessThan(0.02);
    expect(peak).toBeLessThanOrEqual(1);
    expect(peak).toBeGreaterThan(0.9);
  });
});
