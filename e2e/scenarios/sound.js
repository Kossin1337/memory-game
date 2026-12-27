/*
 * Sound and haptics. Nobody listens in a test, so two things are checked
 * instead:
 *
 *   sound     what the page does with the Web Audio API while the game is
 *             played: an init script wraps the API and counts contexts, nodes
 *             and started sources (by kind, which tells the sounds apart).
 *   soundlab  what the sounds are: each one is rendered to samples with an
 *             OfflineAudioContext and measured (peak, loudness, length,
 *             silence before and after, hum).
 *
 * soundlab bundles src/app/sound/render.ts with esbuild, which comes with
 * vitest.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const SHOT_DIR = process.env.SHOT_DIR || path.join(os.tmpdir(), "memory-e2e");
const ROOT = path.join(__dirname, "..", "..");

/* runs in the page before the app: listens in on everything audio does */
const instrument = () => {
  const log = {
    contexts: [],
    nodes: new Set(),
    created: 0,
    started: 0,
    ended: 0,
    /* started sources by kind: sine, square, sawtooth, triangle and noise */
    kinds: { sine: 0, square: 0, sawtooth: 0, triangle: 0, noise: 0 },
    master: null,
    vibrations: [],
  };
  window.__audio = log;

  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      log.contexts.push(this);
    }
  };

  /* offline contexts are not what the player hears */
  const live = (node) => node.context instanceof Real;

  Object.getOwnPropertyNames(BaseAudioContext.prototype)
    .filter((name) => /^create(?!Buffer$|PeriodicWave$)/.test(name))
    .forEach((name) => {
      const create = BaseAudioContext.prototype[name];
      BaseAudioContext.prototype[name] = function (...args) {
        const node = create.apply(this, args);
        if (this instanceof Real) {
          log.created++;
          log.nodes.add(node);
        }
        return node;
      };
    });

  const { connect, disconnect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (target, ...rest) {
    /* the volume is the gain in front of the limiter */
    if (
      live(this) &&
      this instanceof GainNode &&
      target instanceof DynamicsCompressorNode
    )
      log.master = this;
    return connect.call(this, target, ...rest);
  };
  AudioNode.prototype.disconnect = function (...args) {
    if (!args.length) log.nodes.delete(this);
    return disconnect.apply(this, args);
  };

  /* a buffer source has a start of its own */
  [AudioScheduledSourceNode, AudioBufferSourceNode].forEach(({ prototype }) => {
    const { start } = prototype;
    prototype.start = function (...args) {
      if (live(this)) {
        log.started++;
        log.kinds[this instanceof OscillatorNode ? this.type : "noise"]++;
        this.addEventListener("ended", () => log.ended++);
      }
      return start.apply(this, args);
    };
  });

  /* a phone that buzzes, heard instead of felt */
  Navigator.prototype.vibrate = function (pattern) {
    log.vibrations.push([].concat(pattern));
    return true;
  };
};

const audio = (page) =>
  page.evaluate(() => {
    const log = window.__audio;
    const [context] = log.contexts;
    return {
      contexts: log.contexts.length,
      state: context ? context.state : "none",
      created: log.created,
      nodes: log.nodes.size,
      started: log.started,
      ended: log.ended,
      ...log.kinds,
      gain: log.master ? log.master.gain.value : null,
      vibrations: log.vibrations.length,
      lastVibration: log.vibrations[log.vibrations.length - 1] || null,
    };
  });

/* master, limiter and the room: what stays when no voice is sounding */
const BUS_NODES = 4;

/* waits until every source has ended and the voices have been taken apart */
const silence = (page) =>
  page
    .waitForFunction(
      (bus) =>
        window.__audio.started === window.__audio.ended &&
        window.__audio.nodes.size <= bus,
      BUS_NODES,
      { timeout: 6000 }
    )
    .then(
      () => true,
      () => false
    );

const KINDS = ["sine", "square", "sawtooth", "triangle", "noise"];

/* runs the action and tells which sources it started, once all is quiet */
const hear = async (page, action) => {
  /* the click of a button is heard a moment after it, let the last one pass */
  await page.waitForTimeout(80);
  await silence(page);
  const before = await audio(page);
  await action();
  await page.waitForTimeout(250);
  const after = await audio(page);
  const heard = { started: after.started - before.started };
  KINDS.forEach((kind) => (heard[kind] = after[kind] - before[kind]));
  return heard;
};

const show = (heard) =>
  KINDS.filter((kind) => heard[kind])
    .map((kind) => `${heard[kind]} ${kind}`)
    .join(", ") || "nothing";

const savedPreferences = (page, key) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), key);

/*
 * A place on the board that is not a card, as far from every button as there
 * is: a finger that lands next to a button presses it.
 */
const gapOnBoard = (page) =>
  page.evaluate(() => {
    const board = document
      .querySelector(".grid-wrapper")
      .getBoundingClientRect();
    const buttons = [...document.querySelectorAll("button")]
      .filter((el) => el.getClientRects().length)
      .map((el) => el.getBoundingClientRect());
    const clear = (x, y) =>
      Math.min(
        ...buttons.map((r) =>
          Math.hypot(
            Math.max(r.left - x, 0, x - r.right),
            Math.max(r.top - y, 0, y - r.bottom)
          )
        )
      );

    let best = null;
    for (let y = board.top + 2; y < board.bottom - 2; y += 4) {
      for (let x = board.left + 2; x < board.right - 2; x += 4) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || !hit.closest(".grid-wrapper") || hit.closest(".card"))
          continue;
        const room = clear(x, y);
        if (!best || room > best.room) best = { x, y, room };
      }
    }
    return best && [best.x, best.y];
  });

/*
 * A finger down on the board itself. A real tap this close to a card is given
 * to the card by the browser, and that is a flip, not a press on the board.
 */
const pressBoard = (page, [x, y]) =>
  page.evaluate(
    ([clientX, clientY]) => {
      const options = {
        bubbles: true,
        clientX,
        clientY,
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
      };
      const target = document.elementFromPoint(clientX, clientY);
      target.dispatchEvent(new PointerEvent("pointerdown", options));
      target.dispatchEvent(new PointerEvent("pointerup", options));
    },
    [x, y]
  );

let bundle = null;

/* the sounds as a script that a page can run, built once for all devices */
const soundLab = () => {
  if (!bundle) {
    bundle = require("esbuild")
      .build({
        entryPoints: [path.join(ROOT, "src", "app", "sound", "render.ts")],
        bundle: true,
        write: false,
        format: "iife",
        globalName: "soundLab",
        logLevel: "silent",
      })
      .then((result) => result.outputFiles[0].text);
  }
  return bundle;
};

/* runs in the page: renders the cues and measures the samples */
const measure = async ({ cues, volume }) => {
  const { renderSounds, LEAD_IN } = window.soundLab;
  const rate = 44100;
  const data = await renderSounds(cues, volume, rate);
  const db = (value) => (value > 0 ? 20 * Math.log10(value) : -200);

  let peak = 0;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    peak = Math.max(peak, Math.abs(data[i]));
    sum += data[i];
  }

  /* 60 dB under the peak counts as silence */
  const floor = peak * 0.001;
  let first = 0;
  let last = data.length - 1;
  while (first < data.length && Math.abs(data[first]) <= floor) first++;
  while (last > 0 && Math.abs(data[last]) <= floor) last--;
  /* the sound itself ends 20 dB under its peak, after that the room rings */
  let body = data.length - 1;
  while (body > 0 && Math.abs(data[body]) < peak * 0.1) body--;

  /* the loudest twentieth of a second, which is about what an ear goes by */
  const width = Math.floor(rate * 0.05);
  let loudest = 0;
  let energy = 0;
  for (let i = 0; i < data.length; i++) {
    energy += data[i] * data[i];
    if (i >= width) energy -= data[i - width] * data[i - width];
    loudest = Math.max(loudest, energy);
  }

  let before = 0;
  const lead = Math.floor(LEAD_IN * rate);
  for (let i = 0; i < lead; i++) before = Math.max(before, Math.abs(data[i]));

  /* how much of the sound is at a frequency, between `from` and `to` seconds */
  const strength = (frequency, from, to) => {
    const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / rate);
    let s1 = 0;
    let s2 = 0;
    for (let i = Math.floor(from * rate); i < to * rate; i++) {
      const s0 = data[i] + coefficient * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    return s1 * s1 + s2 * s2 - coefficient * s1 * s2;
  };
  const scale = Array.from(
    { length: 15 },
    (_, step) =>
      392 *
      Math.pow(2, (Math.floor(step / 5) * 12 + [0, 2, 4, 7, 9][step % 5]) / 12)
  );
  const energies = scale.map((frequency) =>
    strength(frequency, LEAD_IN + 0.12, LEAD_IN + 0.3)
  );

  return {
    peak: db(peak),
    loudness: db(Math.sqrt(loudest / width)),
    hum: Math.abs(sum / data.length),
    before,
    /* the first sample that is not silence, against the peak */
    onset: peak ? Math.abs(data[Math.min(first, data.length - 1)]) / peak : 0,
    start: first / rate - LEAD_IN,
    body: (body - first) / rate,
    end: last / rate - LEAD_IN,
    tail: Math.abs(data[data.length - 1]),
    /* the step of the scale that rings on after a match */
    step: energies.indexOf(Math.max(...energies)),
  };
};

module.exports = (helpers) => {
  const {
    PREFERENCES_KEY,
    TOUCH,
    press,
    load,
    loadDifficulty,
    shot,
    pairs,
    card,
    checkModal,
    closeModal,
    checkTouchTargets,
    checkNoPageOverflow,
    isCompact,
    solve,
  } = helpers;

  return {
    async sound(ctx) {
      const { page } = ctx;
      const warnings = [];
      page.on("console", (message) => {
        if (/audio/i.test(message.text())) warnings.push(message.text());
      });
      await page.addInitScript(instrument);

      /* calm: a press on the board has no sound of its own there */
      await loadDifficulty(page, "easy", { effects: "calm" });
      if (!ctx.touch) await page.mouse.move(200, 300, { steps: 4 });
      let state = await audio(page);
      ctx.check(
        state.contexts === 0 && state.created === 0,
        "no audio is set up before the first gesture",
        JSON.stringify(state)
      );

      /* ---------- the header ---------- */

      const header = await page.evaluate(() => {
        const box = (selector) => {
          const el = document.querySelector(selector);
          if (!el || !el.getClientRects().length) return null;
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2
          );
          return {
            l: r.left,
            r: r.right,
            t: r.top,
            b: r.bottom,
            w: el.offsetWidth,
            h: el.offsetHeight,
            hit: !!hit && el.contains(hit),
            lines: Math.round(
              r.height / parseFloat(getComputedStyle(el).lineHeight)
            ),
          };
        };
        return {
          mute: box(".mute-button"),
          cog: box(".settings-button"),
          menu: box(".menu-button"),
          title: box(".navigation-header"),
          width: innerWidth,
        };
      });
      const { mute, cog, menu, title } = header;
      const apart = (a, b) => !a || !b || a.r <= b.l + 0.5 || b.r <= a.l + 0.5;
      ctx.check(
        !!mute && mute.hit && mute.l >= 0 && mute.r <= header.width,
        "the mute button is on screen and can be hit",
        JSON.stringify(mute)
      );
      ctx.check(
        apart(title, mute) && apart(mute, cog) && apart(menu, title),
        "title, mute and settings buttons do not overlap",
        JSON.stringify(header)
      );
      /* two lines on a narrow phone, since the sparks are in the header */
      ctx.check(
        title.lines <= 2 && title.h <= mute.h + 2,
        "the title is no taller than the buttons next to it",
        `${title.lines} lines, ${title.h}px`
      );
      ctx.check(
        Math.abs(mute.t - cog.t) < 1 && Math.abs(mute.h - cog.h) < 1,
        "the mute button lines up with the settings button",
        `${mute.t}/${mute.h} and ${cog.t}/${cog.h}`
      );
      await checkTouchTargets(ctx, [".mute-button"], "mute button");
      await checkNoPageOverflow(ctx, "header with mute button");
      ctx.check(
        (await page.locator(".mute-button").getAttribute("aria-pressed")) ===
          "false",
        "sound is on at first, and the button says so"
      );
      await shot(ctx, "sound-header");

      /* ---------- the game ---------- */

      const [[a, b], [c], [d]] = await pairs(page);

      let heard = await hear(page, () => press(ctx, card(page, a)));
      state = await audio(page);
      ctx.check(
        state.contexts === 1,
        "the first gesture makes the one audio context",
        `${state.contexts}`
      );
      ctx.check(
        heard.triangle === 1 && heard.noise === 1 && heard.started === 2,
        "the first flip is heard right away: a tick and a blip",
        show(heard)
      );
      await page.waitForFunction(
        () => window.__audio.contexts[0].state === "running"
      );
      ctx.check(
        Math.abs(state.gain - 0.36) < 0.01,
        "the first sound plays at the saved volume, not louder",
        `gain ${state.gain}`
      );

      heard = await hear(page, () => press(ctx, card(page, b)));
      ctx.check(
        heard.square === 2 && heard.noise === 1,
        "a match zaps twice, after its flip",
        show(heard)
      );
      state = await audio(page);
      if (ctx.touch) {
        ctx.check(
          state.vibrations === 1 && state.lastVibration.length === 1,
          "a match is one short pulse on a phone",
          JSON.stringify(state.lastVibration)
        );
      } else {
        ctx.check(
          state.vibrations === 0,
          "a desktop does not try to vibrate",
          `${state.vibrations}`
        );
      }

      await press(ctx, card(page, c));
      heard = await hear(page, () => press(ctx, card(page, d)));
      ctx.check(
        heard.sawtooth === 2 && heard.square === 0,
        "a miss buzzes softly",
        show(heard)
      );
      if (ctx.touch) {
        state = await audio(page);
        ctx.check(
          state.vibrations === 2 && state.lastVibration[0] < 12,
          "a miss is a very short pulse",
          JSON.stringify(state.lastVibration)
        );
      }
      await page.waitForFunction(
        () =>
          document.querySelectorAll(".card.flipped:not(.matched)").length === 0
      );

      const gap = await gapOnBoard(page);
      heard = await hear(page, () =>
        ctx.touch ? pressBoard(page, gap) : page.mouse.click(...gap)
      );
      ctx.check(
        heard.started === 0,
        "a press on the calm board is silent",
        show(heard)
      );

      ctx.check(await silence(page), "every voice ends and is taken apart");
      state = await audio(page);
      ctx.check(
        state.nodes === BUS_NODES && state.started === state.ended,
        "no audio nodes are left behind",
        `${state.nodes} nodes, ${state.started - state.ended} sources`
      );

      /* ---------- buttons and dialogs ---------- */

      heard = await hear(page, () =>
        press(ctx, page.locator(".settings-button"))
      );
      ctx.check(
        heard.triangle === 2 && heard.started === 2,
        "a dialog opens with its own two notes, not with a click on top",
        show(heard)
      );
      heard = await hear(page, () => press(ctx, page.locator(".mode.dark")));
      ctx.check(
        heard.sine === 1 && heard.noise === 1 && heard.started === 2,
        "a button clicks softly",
        show(heard)
      );

      /* ---------- settings ---------- */

      await checkModal(ctx, "sound-settings", ".settings");
      const rows = await page.evaluate(() => {
        const inside = document
          .querySelector(".modal-body")
          .getBoundingClientRect();
        return [...document.querySelectorAll(".sound-controls > *")].map(
          (el) => {
            const r = el.getBoundingClientRect();
            return {
              name: el.className,
              fits:
                r.left >= inside.left - 0.5 && r.right <= inside.right + 0.5,
              height: el.offsetHeight,
            };
          }
        );
      });
      ctx.check(
        rows.length >= 2 && rows.every((row) => row.fits),
        "the sound controls fit the dialog",
        JSON.stringify(rows)
      );
      ctx.check(
        rows.every((row) => row.height >= TOUCH),
        `the sound controls are ${TOUCH}px high`,
        JSON.stringify(rows)
      );

      const slider = page.locator('.sound-controls input[type="range"]');
      await slider.scrollIntoViewIfNeeded();
      await shot(ctx, "sound-settings");
      ctx.check(
        (await slider.getAttribute("aria-valuetext")) === "60%" &&
          (await slider.getAttribute("aria-label")) === "Volume",
        "the slider is labelled and tells its value"
      );

      /* a press a fifth along the track */
      const track = await slider.boundingBox();
      const low = [track.x + track.width * 0.2, track.y + track.height / 2];
      heard = await hear(page, () =>
        ctx.touch ? page.touchscreen.tap(...low) : page.mouse.click(...low)
      );
      const level = Number(await slider.inputValue());
      ctx.check(
        level >= 10 && level <= 30,
        "a press on the track moves the slider there",
        `${level}%`
      );
      await page.waitForFunction(
        (gain) => Math.abs(window.__audio.master.gain.value - gain) < 0.005,
        (level / 100) ** 2
      );
      ctx.check(true, "the slider turns the master gain down");
      ctx.check(
        heard.triangle === 1 && heard.sine === 1,
        "and plays a blip to hear the new volume",
        show(heard)
      );

      await slider.press("Home");
      for (let step = 0; step < 6; step++) await slider.press("ArrowRight");
      await page.waitForFunction(
        () => Math.abs(window.__audio.master.gain.value - 0.09) < 0.005
      );
      ctx.check(true, "the keyboard moves the slider");
      ctx.check(
        (await savedPreferences(page, PREFERENCES_KEY)).volume === 0.3 &&
          (await slider.getAttribute("aria-valuetext")) === "30%",
        "the volume is saved"
      );

      const vibration = page.locator(".sound-controls .vibration");
      if (ctx.touch) {
        ctx.check(
          (await vibration.getAttribute("aria-pressed")) === "true",
          "a phone has a vibration switch, on at first"
        );
        await press(ctx, vibration);
        ctx.check(
          (await vibration.getAttribute("aria-pressed")) === "false" &&
            (await savedPreferences(page, PREFERENCES_KEY)).haptics === false,
          "vibration can be turned off, and that is saved"
        );
      } else {
        ctx.check(
          (await vibration.count()) === 0,
          "no vibration switch where nothing can vibrate"
        );
      }

      heard = await hear(page, () => closeModal(ctx));
      ctx.check(
        heard.triangle === 2 && heard.started === 2,
        "a dialog closes with two notes",
        show(heard)
      );

      const [[e, f]] = (await pairs(page)).filter(
        (pair) => !pair.includes(a) && !pair.includes(b)
      );
      if (ctx.touch) {
        const before = (await audio(page)).vibrations;
        await press(ctx, card(page, e));
        await press(ctx, card(page, f));
        await page.waitForTimeout(250);
        ctx.check(
          (await audio(page)).vibrations === before,
          "no vibration while it is turned off",
          `${(await audio(page)).vibrations - before} calls`
        );
      }

      /* ---------- mute ---------- */

      const muteButton = page.locator(".mute-button");
      await silence(page);
      await press(ctx, muteButton);
      ctx.check(
        (await muteButton.getAttribute("aria-pressed")) === "true",
        "the mute button is pressed when sound is off"
      );
      const [g, h] = (await pairs(page))
        .flat()
        .filter((i) => ![a, b, e, f].includes(i));
      heard = await hear(page, async () => {
        await press(ctx, card(page, g));
        await press(ctx, card(page, h));
      });
      ctx.check(
        heard.started === 0,
        "nothing plays while sound is off",
        show(heard)
      );

      await loadDifficulty(page, "easy", {
        ...(await savedPreferences(page, PREFERENCES_KEY)),
      });
      ctx.check(
        (await page.locator(".mute-button").getAttribute("aria-pressed")) ===
          "true",
        "mute is remembered after a reload"
      );
      const [[i, j]] = await pairs(page);
      await press(ctx, card(page, i));
      state = await audio(page);
      ctx.check(
        state.contexts === 0,
        "a muted game never sets audio up",
        `${state.contexts} contexts`
      );

      await press(ctx, page.locator(".mute-button"));
      await page.waitForTimeout(250);
      state = await audio(page);
      ctx.check(
        (await page.locator(".mute-button").getAttribute("aria-pressed")) ===
          "false" &&
          state.contexts === 1 &&
          state.triangle === 1 &&
          state.sine === 1,
        "turning sound back on says so with a blip",
        JSON.stringify(state)
      );
      ctx.check(
        Math.abs(state.gain - 0.09) < 0.005,
        "and it comes back at the saved volume",
        `gain ${state.gain}`
      );

      /* ---------- less motion, no vibration ---------- */

      if (ctx.touch) {
        await press(ctx, page.locator(".settings-button"));
        await press(ctx, page.locator(".sound-controls .vibration"));
        await closeModal(ctx);
        /* turning it on is felt once */
        const before = (await audio(page)).vibrations;
        ctx.check(before === 1, "turning vibration on gives one pulse");

        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.waitForTimeout(200);
        await press(ctx, card(page, j));
        await page.waitForTimeout(250);
        ctx.check(
          (await audio(page)).vibrations === before,
          "no vibration when the device asks for less motion"
        );
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.waitForTimeout(200);
      } else {
        await press(ctx, card(page, j));
      }

      /* ---------- the win ---------- */

      await silence(page);
      const start = await audio(page);
      await solve(ctx, async (index) => {
        if (index !== i && index !== j) await press(ctx, card(page, index));
      });
      await page.locator(".game-finished").waitFor();
      state = await audio(page);
      ctx.check(
        state.square - start.square >= 5 * 2 + 7,
        "five more matches and the fanfare are heard",
        `${state.square - start.square} square waves`
      );
      if (ctx.touch) {
        ctx.check(
          state.lastVibration.length === 5,
          "a win is a small pattern of pulses",
          JSON.stringify(state.lastVibration)
        );
        ctx.check(
          state.vibrations - 1 === 5 + 1,
          "every match pulsed, combos twice",
          `${state.vibrations - 1} patterns`
        );
      }
      ctx.check(await silence(page), "the fanfare ends by itself");

      /* ---------- the wild board ---------- */

      await loadDifficulty(page, "ultra", { effects: "wild" });
      const wild = await gapOnBoard(page);
      const tap = () =>
        ctx.touch ? page.touchscreen.tap(...wild) : page.mouse.click(...wild);
      /* the first press of a finger only unlocks the audio */
      await tap();
      heard = await hear(page, tap);
      ctx.check(
        heard.sine === 1 && heard.noise === 1,
        "a press on the wild board thumps",
        show(heard)
      );

      if (!ctx.touch) {
        const box = await card(page, 0).boundingBox();
        const began = Date.now();
        heard = await hear(page, async () => {
          for (let step = 0; step < 40; step++) {
            await page.mouse.move(
              box.x + 4 + ((step * 7) % (box.width - 8)),
              box.y + 4 + ((step * 5) % (box.height - 8))
            );
            await page.waitForTimeout(20);
          }
        });
        ctx.check(
          /* at most one every 420ms, however long a busy machine takes */
          heard.noise >= 1 &&
            heard.noise <= Math.ceil((Date.now() - began) / 420) + 1 &&
            heard.started === heard.noise,
          "lightning at the cursor crackles, but only now and then",
          show(heard)
        );
      }

      /* fifty flips in a second, as fast as nobody can click */
      await silence(page);
      const burst = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const cards = [...document.querySelectorAll(".card")];
            const log = window.__audio;
            let clicks = 0;
            let most = 0;
            const timer = setInterval(() => {
              cards[(clicks * 5) % cards.length].click();
              most = Math.max(most, log.started - log.ended);
              if (++clicks === 50) {
                clearInterval(timer);
                resolve({ most, nodes: log.nodes.size });
              }
            }, 20);
          })
      );
      /* twelve voices at most, and a match that sparkles has ten sources */
      ctx.check(
        burst.most <= 12 * 10,
        "a storm of flips keeps to the voice limit",
        `${burst.most} sources at once`
      );
      ctx.check(
        await silence(page),
        "and leaves nothing behind",
        JSON.stringify(await audio(page))
      );

      ctx.check(
        (await audio(page)).contexts === 1,
        "there is only ever one audio context"
      );
      ctx.check(
        warnings.length === 0,
        "the browser has no complaints about audio",
        warnings.slice(0, 2).join(" | ")
      );
      if (await isCompact(page)) await shot(ctx, "sound-wild");
    },

    async soundlab(ctx) {
      /* the samples are the same on every device, the desktops measure them */
      if (ctx.touch) {
        ctx.check(true, "measured on the desktop sizes");
        return;
      }

      const { page } = ctx;
      await page.goto("about:blank");
      await page.addScriptTag({ content: await soundLab() });

      const lab = await page.evaluate(() => ({
        names: window.soundLab.SOUND_NAMES,
        lengths: Object.fromEntries(
          window.soundLab.SOUND_NAMES.map((name) => [
            name,
            window.soundLab.SOUNDS[name].length,
          ])
        ),
      }));
      const render = (cues, volume = 1) =>
        page.evaluate(measure, { cues, volume });

      const variants = [
        ...lab.names.map((sound) => ({ sound })),
        { sound: "match", options: { streak: 3 } },
        { sound: "match", options: { streak: 6 } },
        { sound: "match", options: { streak: 30 } },
        { sound: "deal", options: { cards: 42 } },
        { sound: "turn", options: { player: 3 } },
        /* a spell that has evolved sounds bigger */
        ...["glimpse", "ward", "echo", "chain", "nova"].flatMap((sound) =>
          [2, 3].map((tier) => ({ sound, options: { tier } }))
        ),
        { sound: "mana", options: { fill: 1 } },
      ];
      const table = {};
      for (const cue of variants) {
        const label =
          cue.sound +
          (cue.options ? ` ${Object.values(cue.options).join()}` : "");
        const m = (table[label] = await render([cue]));
        const numbers = JSON.stringify(m);

        ctx.check(
          m.peak < -3,
          `${label}: does not clip`,
          `peak ${m.peak.toFixed(1)} dBFS`
        );
        ctx.check(
          m.peak > -36 && m.loudness > -52,
          `${label}: can be heard`,
          numbers
        );
        ctx.check(
          m.before === 0 && m.start >= 0 && m.start < 0.13,
          `${label}: starts when it is played, not before`,
          numbers
        );
        ctx.check(
          m.onset < 0.2,
          `${label}: starts from silence, without a click`,
          `first sample at ${(m.onset * 100).toFixed(0)}% of the peak`
        );
        ctx.check(
          m.body > 0.01 && m.body <= lab.lengths[cue.sound],
          `${label}: is as long as it says`,
          `${m.body.toFixed(2)}s of ${lab.lengths[cue.sound]}s`
        );
        ctx.check(
          m.tail < 1e-4,
          `${label}: ends in silence`,
          `last sample ${m.tail}`
        );
        ctx.check(m.hum < 1e-3, `${label}: has no offset`, `${m.hum}`);
      }

      const loud = (label) => table[label].loudness;
      ctx.check(
        table.win.body >= 1.2 && lab.lengths.win <= 2,
        "the fanfare lasts between one and two seconds",
        `${table.win.body.toFixed(2)}s`
      );
      ctx.check(
        table.flip.body < 0.12 &&
          table.click.body < 0.08 &&
          table.miss.body < 0.25,
        "what is heard all the time is short",
        `flip ${table.flip.body}, click ${table.click.body}, miss ${table.miss.body}`
      );
      for (const quiet of [
        "miss",
        "click",
        "flip",
        "crackle",
        "open",
        "close",
      ]) {
        ctx.check(
          loud(quiet) < loud("match") - 6 && loud(quiet) < loud("win") - 6,
          `${quiet} is clearly quieter than a match and a win`,
          `${loud(quiet).toFixed(1)} dB, match ${loud("match").toFixed(1)}, win ${loud(
            "win"
          ).toFixed(1)}`
        );
      }
      ctx.check(
        lab.names.every((name) => loud(name) >= loud("crackle")),
        "the crackle at the cursor is the quietest of all"
      );
      ctx.check(
        Math.abs(loud("match") - loud("win")) < 6 &&
          Math.abs(loud("match") - loud("achievement")) < 6,
        "match, win and achievement are about as loud as each other",
        `${loud("match").toFixed(1)}, ${loud("win").toFixed(1)}, ${loud(
          "achievement"
        ).toFixed(1)} dB`
      );

      /* the streak is heard: the note that rings on climbs the scale */
      const steps = ["match", "match 3", "match 6", "match 30"].map(
        (label) => table[label].step
      );
      ctx.check(
        steps[0] === 2 && steps[1] === 4 && steps[2] === 7 && steps[3] === 12,
        "a match climbs the pentatonic ladder with the streak",
        steps.join(", ")
      );

      const half = await render([{ sound: "match" }], 0.6);
      ctx.check(
        half.peak < table.match.peak - 6 && half.peak > table.match.peak - 12,
        "the default volume is well below full",
        `${half.peak.toFixed(1)} dBFS against ${table.match.peak.toFixed(1)}`
      );
      const off = await render([{ sound: "win" }], 0);
      ctx.check(off.peak <= -200, "volume zero is silence", `${off.peak}`);

      /* everything at once, twice: the limiter holds */
      const pile = [
        { sound: "win" },
        { sound: "achievement" },
        { sound: "match", options: { streak: 9 } },
        { sound: "shockwave" },
        { sound: "deal", options: { cards: 42 } },
        { sound: "flip" },
        { sound: "open" },
        { sound: "turn" },
      ];
      const stack = await render([
        ...pile,
        ...pile.map((cue) => ({
          ...cue,
          options: { ...cue.options, delay: 0.64 },
        })),
      ]);
      ctx.check(
        stack.peak < -0.5,
        "sixteen sounds on top of each other do not clip",
        `peak ${stack.peak.toFixed(2)} dBFS`
      );

      fs.writeFileSync(
        path.join(SHOT_DIR, `${ctx.device}-soundlab.json`),
        JSON.stringify({ ...table, stack, "match at 0.6": half }, null, 1)
      );
    },
  };
};
