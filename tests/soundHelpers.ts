/*
 * A stand-in for the Web Audio API that makes no sound: it remembers what was
 * built and scheduled, so the tests can check a recipe without hearing it.
 */

export interface IParamEvent {
  type: "set" | "linear" | "exponential" | "target" | "cancel";
  value: number;
  time: number;
}

export class FakeParam {
  events: IParamEvent[] = [];
  constructor(
    public value: number,
    public name: string
  ) {}

  private add(type: IParamEvent["type"], value: number, time: number) {
    this.events.push({ type, value, time });
    return this;
  }
  setValueAtTime(value: number, time: number) {
    return this.add("set", value, time);
  }
  linearRampToValueAtTime(value: number, time: number) {
    return this.add("linear", value, time);
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    return this.add("exponential", value, time);
  }
  setTargetAtTime(value: number, time: number) {
    return this.add("target", value, time);
  }
  cancelScheduledValues(time: number) {
    return this.add("cancel", 0, time);
  }
}

export class FakeNode {
  outputs: (FakeNode | FakeParam)[] = [];
  disconnected = false;
  params: Record<string, FakeParam> = {};
  /* sources only */
  startTime: number | null = null;
  stopTime: number | null = null;
  ended = false;
  onended: (() => void) | null = null;
  type = "";
  loop = false;
  buffer: unknown = null;

  constructor(
    public kind: string,
    params: Record<string, number> = {}
  ) {
    Object.keys(params).forEach((name) => {
      this.params[name] = new FakeParam(params[name], name);
    });
  }

  get gain() {
    return this.params.gain;
  }
  get frequency() {
    return this.params.frequency;
  }
  get Q() {
    return this.params.Q;
  }
  get threshold() {
    return this.params.threshold;
  }
  get knee() {
    return this.params.knee;
  }
  get ratio() {
    return this.params.ratio;
  }
  get attack() {
    return this.params.attack;
  }
  get release() {
    return this.params.release;
  }

  connect(target: FakeNode | FakeParam) {
    this.outputs.push(target);
    return target;
  }
  disconnect() {
    this.outputs = [];
    this.disconnected = true;
  }
  start(time = 0) {
    this.startTime = time;
  }
  stop(time = 0) {
    this.stopTime = time;
  }
}

export class FakeContext {
  currentTime = 0;
  sampleRate = 8000;
  state: "suspended" | "running" = "suspended";
  destination = new FakeNode("destination");
  nodes: FakeNode[] = [];
  resumes = 0;
  suspends = 0;
  /* a browser that will not start audio leaves the promise open */
  refuses = false;

  private node(kind: string, params: Record<string, number> = {}) {
    const node = new FakeNode(kind, params);
    this.nodes.push(node);
    return node;
  }

  createGain() {
    return this.node("gain", { gain: 1 });
  }
  createOscillator() {
    return this.node("oscillator", { frequency: 440 });
  }
  createBufferSource() {
    return this.node("noise");
  }
  createBiquadFilter() {
    return this.node("filter", { frequency: 350, Q: 1 });
  }
  createConvolver() {
    return this.node("convolver");
  }
  createDynamicsCompressor() {
    return this.node("compressor", {
      threshold: -24,
      knee: 30,
      ratio: 12,
      attack: 0.003,
      release: 0.25,
    });
  }
  createBuffer(channels: number, length: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length)
    );
    return { length, getChannelData: (channel: number) => data[channel] };
  }

  resume() {
    this.resumes++;
    if (this.refuses) return new Promise<void>(() => undefined);
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.suspends++;
    this.state = "suspended";
    return Promise.resolve();
  }

  get sources() {
    return this.nodes.filter((node) => node.startTime !== null);
  }

  /* lets time pass: sources that have reached their stop tell so */
  advance(to: number) {
    this.currentTime = to;
    this.sources
      .filter((node) => !node.ended && node.stopTime !== null)
      .filter((node) => (node.stopTime as number) <= to)
      .forEach((node) => {
        node.ended = true;
        node.onended?.();
      });
  }
}

/* the same numbers on every run */
export const seeded =
  (seed = 1) =>
  () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
