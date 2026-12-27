import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

interface IEncodeOptions {
  colors?: number;
  dither?: number;
}

/* the generator is a plain node script */
const { encode, ico } = createRequire(import.meta.url)("../scripts/png.js") as {
  encode: (
    rgba: Uint8Array,
    width: number,
    height: number,
    options?: IEncodeOptions
  ) => Buffer;
  ico: (images: { size: number; png: Buffer }[]) => Buffer;
};

/* reads a palette PNG back into rgba, the way a browser would */
const decode = (png: Buffer) => {
  expect(Array.from(png.subarray(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  const chunks: Record<string, Buffer> = {};
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    chunks[png.toString("latin1", at + 4, at + 8)] = png.subarray(
      at + 8,
      at + 8 + length
    );
    at += 12 + length;
  }
  const width = chunks.IHDR.readUInt32BE(0);
  const height = chunks.IHDR.readUInt32BE(4);
  const depth = chunks.IHDR[8];
  expect(chunks.IHDR[9]).toBe(3);

  const raw = inflateSync(chunks.IDAT);
  const stride = Math.ceil((width * depth) / 8) + 1;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    expect(raw[y * stride]).toBe(0);
    for (let x = 0; x < width; x++) {
      const byte = raw[y * stride + 1 + Math.floor((x * depth) / 8)];
      const index =
        (byte >> (8 - depth - ((x * depth) % 8))) & ((1 << depth) - 1);
      const at = (y * width + x) * 4;
      rgba.set(chunks.PLTE.subarray(index * 3, index * 3 + 3), at);
      rgba[at + 3] = chunks.tRNS?.[index] ?? 255;
    }
  }
  return { width, height, depth, colors: chunks.PLTE.length / 3, rgba };
};

const picture = (
  width: number,
  height: number,
  paint: (x: number, y: number) => number[]
) => {
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) rgba.set(paint(x, y), (y * width + x) * 4);
  return rgba;
};

describe("png encoder", () => {
  it("keeps a picture with few colours exactly, in as few bits as it needs", () => {
    const flat = picture(9, 7, (x, y) =>
      (x + y) % 3 === 0
        ? [255, 0, 0, 255]
        : x > 4
          ? [0, 0, 255, 255]
          : [16, 16, 16, 255]
    );
    const read = decode(encode(flat, 9, 7));
    expect(read).toMatchObject({ width: 9, height: 7, depth: 2, colors: 3 });
    expect(Array.from(read.rgba)).toEqual(Array.from(flat));
  });

  it("keeps transparency", () => {
    const round = picture(8, 8, (x, y) =>
      (x - 3.5) ** 2 + (y - 3.5) ** 2 < 9 ? [20, 200, 90, 255] : [0, 0, 0, 0]
    );
    const read = decode(encode(round, 8, 8));
    expect(Array.from(read.rgba)).toEqual(Array.from(round));
  });

  it("reduces a gradient to the palette size without a visible miss", () => {
    const size = 64;
    const glow = picture(size, size, (x, y) => [
      x * 4,
      y * 4,
      255 - x * 2,
      255,
    ]);
    for (const dither of [0, 0.5]) {
      const read = decode(encode(glow, size, size, { colors: 256, dither }));
      expect(read.colors).toBeLessThanOrEqual(256);
      expect(read.depth).toBe(8);
      const miss = glow.reduce(
        (worst, value, i) => Math.max(worst, Math.abs(value - read.rgba[i])),
        0
      );
      expect(miss).toBeLessThanOrEqual(12);
    }
  });

  it("never uses more colours than it was given", () => {
    const noise = picture(32, 32, (x, y) => [
      (x * 37 + y * 11) % 256,
      (x * 5 + y * 71) % 256,
      (x * 13 + y * 29) % 256,
      255,
    ]);
    expect(decode(encode(noise, 32, 32, { colors: 16 })).colors).toBe(16);
  });

  it("wraps pictures into a favicon", () => {
    const png = encode(
      picture(16, 16, () => [1, 2, 3, 255]),
      16,
      16
    );
    const file = ico([{ size: 16, png }]);
    expect(file.readUInt16LE(2)).toBe(1);
    expect(file.readUInt16LE(4)).toBe(1);
    expect(file[6]).toBe(16);
    const offset = file.readUInt32LE(18);
    expect(file.readUInt32LE(14)).toBe(png.length);
    expect(file.subarray(offset).equals(png)).toBe(true);
  });
});
