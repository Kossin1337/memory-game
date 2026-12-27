/*
 * Writes small PNG files without a dependency: the picture is reduced to a
 * palette of at most 256 colours and packed with the strongest deflate node
 * has. Used by generate-cards.js.
 *
 *   encode(rgba, width, height, { colors, dither }) -> Buffer
 *
 * rgba is what a canvas gives (4 bytes per pixel, not premultiplied).
 * dither (0 to 1) spreads what the palette cannot show over the neighbours,
 * in smooth areas only: glows and gradients get a fine grain instead of
 * steps, flat art and outlines stay clean and pack well.
 *
 *   ico([{ size, png }]) -> Buffer, a favicon holding those PNG files
 */
const zlib = require("zlib");

/* ---------- crc and chunks ---------- */

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

const crc32 = (buffer) => {
  let c = -1;
  for (let i = 0; i < buffer.length; i++)
    c = CRC[(c ^ buffer[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};

const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/* the smallest of a few ways to run deflate over the same bytes */
const deflate = (raw) =>
  [zlib.constants.Z_DEFAULT_STRATEGY, zlib.constants.Z_FILTERED]
    .map((strategy) =>
      zlib.deflateSync(raw, { level: 9, memLevel: 9, strategy })
    )
    .reduce((best, next) => (next.length < best.length ? next : best));

/* ---------- palette ---------- */

/*
 * Distances are measured on values the eye reads evenly: green counts most,
 * blue least, and a transparent pixel's colour does not count at all.
 */
const WEIGHT = [0.55, 1, 0.3, 1];

/* a pixel this far from a neighbour counts half when the palette is chosen,
   and none counts less than the floor */
const EDGE_SOFT = 6;
const EDGE_FLOOR = 0.03;
/* a pixel further than this from a neighbour is an outline, not a gradient */
const DITHER_EDGE = 12;

/* how far each pixel is from its most different neighbour, 0 to 255 */
const contrastMap = (rgba, width, height) => {
  const map = new Uint8Array(width * height);
  const differ = (at, other) =>
    Math.max(
      Math.abs(rgba[at] - rgba[other]),
      Math.abs(rgba[at + 1] - rgba[other + 1]),
      Math.abs(rgba[at + 2] - rgba[other + 2]),
      Math.abs(rgba[at + 3] - rgba[other + 3])
    );
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      map[y * width + x] = Math.max(
        x ? differ(at, at - 4) : 0,
        x < width - 1 ? differ(at, at + 4) : 0,
        y ? differ(at, at - width * 4) : 0,
        y < height - 1 ? differ(at, at + width * 4) : 0
      );
    }
  }
  return map;
};

/*
 * Every colour with how much it matters. A pixel in a smooth area counts in
 * full, one on a hard edge hardly at all: a step in a glow shows as a band,
 * the same miss next to an outline is never seen.
 */
const histogram = (rgba, contrast) => {
  const counts = new Map();
  for (let i = 0; i < contrast.length; i++) {
    const at = i * 4;
    const weight = Math.max(
      EDGE_FLOOR,
      1 / (1 + (contrast[i] / EDGE_SOFT) ** 2)
    );
    /* every fully transparent pixel is the same colour */
    const key = rgba[at + 3]
      ? ((rgba[at + 3] << 24) |
          (rgba[at + 2] << 16) |
          (rgba[at + 1] << 8) |
          rgba[at]) >>>
        0
      : 0;
    counts.set(key, (counts.get(key) || 0) + weight);
  }
  return [...counts].map(([key, count]) => ({
    count,
    v: [key & 255, (key >>> 8) & 255, (key >>> 16) & 255, key >>> 24],
  }));
};

/* boxes of colours are cut in two along their widest side until there are enough */
const medianCut = (colors, size) => {
  const measure = (list) => {
    let weight = 0;
    const sum = [0, 0, 0, 0];
    for (const { v, count } of list) {
      weight += count;
      for (let c = 0; c < 4; c++) sum[c] += v[c] * count;
    }
    const mean = sum.map((s) => s / weight);
    const spread = [0, 0, 0, 0];
    for (const { v, count } of list)
      for (let c = 0; c < 4; c++)
        spread[c] += (v[c] - mean[c]) ** 2 * count * WEIGHT[c];
    const axis = spread.indexOf(Math.max(...spread));
    return { list, mean, axis, score: spread[axis] };
  };

  const boxes = [measure(colors)];
  while (boxes.length < size) {
    let widest = -1;
    for (let i = 0; i < boxes.length; i++)
      if (
        boxes[i].list.length > 1 &&
        (widest < 0 || boxes[i].score > boxes[widest].score)
      )
        widest = i;
    if (widest < 0) break;

    const { list, axis, mean } = boxes[widest];
    const low = list.filter(({ v }) => v[axis] <= mean[axis]);
    const high = list.filter(({ v }) => v[axis] > mean[axis]);
    if (!low.length || !high.length) {
      boxes[widest].score = 0;
      if (boxes.every((box) => box.score === 0)) break;
      continue;
    }
    boxes.splice(widest, 1, measure(low), measure(high));
  }
  return boxes.map((box) => box.mean);
};

const distance = (a, b) =>
  (a[0] - b[0]) ** 2 * WEIGHT[0] +
  (a[1] - b[1]) ** 2 * WEIGHT[1] +
  (a[2] - b[2]) ** 2 * WEIGHT[2] +
  (a[3] - b[3]) ** 2 * WEIGHT[3];

const nearest = (palette, v) => {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const d = distance(palette[i], v);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
};

/* k-means: every palette colour moves to the middle of the colours it serves */
const refine = (palette, colors, rounds) => {
  for (let round = 0; round < rounds; round++) {
    const sums = palette.map(() => [0, 0, 0, 0, 0]);
    for (const { v, count } of colors) {
      const sum = sums[nearest(palette, v)];
      for (let c = 0; c < 4; c++) sum[c] += v[c] * count;
      sum[4] += count;
    }
    palette = palette.map((old, i) =>
      sums[i][4] ? sums[i].slice(0, 4).map((s) => s / sums[i][4]) : old
    );
  }
  return palette;
};

const buildPalette = (colors, size) => {
  if (colors.length <= size) return colors.map(({ v }) => v);
  const palette = refine(medianCut(colors, size), colors, 6);
  return palette.map((v) => v.map(Math.round));
};

/* ---------- pixels to palette indexes ---------- */

const mapPixels = (rgba, width, height, palette, dither, contrast) => {
  const indexes = new Uint8Array(width * height);
  const known = new Map();
  const lookup = (r, g, b, a) => {
    const key = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    let index = known.get(key);
    if (index === undefined) {
      index = nearest(palette, [r, g, b, a]);
      known.set(key, index);
    }
    return index;
  };

  if (!dither) {
    for (let i = 0; i < indexes.length; i++) {
      const a = rgba[i * 4 + 3];
      indexes[i] = a
        ? lookup(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], a)
        : lookup(0, 0, 0, 0);
    }
    return indexes;
  }

  /* floyd-steinberg, row by row in alternating directions */
  const clamp = (value) => (value < 0 ? 0 : value > 255 ? 255 : value);
  let current = new Float32Array((width + 2) * 4);
  let next = new Float32Array((width + 2) * 4);
  for (let y = 0; y < height; y++) {
    const forward = y % 2 === 0;
    for (let step = 0; step < width; step++) {
      const x = forward ? step : width - 1 - step;
      const at = (y * width + x) * 4;
      const slot = (x + 1) * 4;
      /* outlines stay crisp: only smooth areas take part */
      const smooth = contrast[y * width + x] <= DITHER_EDGE;
      const wanted = [0, 1, 2, 3].map(
        (c) => rgba[at + c] + (smooth ? current[slot + c] : 0)
      );
      const index = lookup(
        Math.round(clamp(wanted[0])),
        Math.round(clamp(wanted[1])),
        Math.round(clamp(wanted[2])),
        Math.round(clamp(wanted[3]))
      );
      indexes[y * width + x] = index;

      const side = forward ? 4 : -4;
      for (let c = 0; c < 4; c++) {
        const error = smooth ? (wanted[c] - palette[index][c]) * dither : 0;
        current[slot + side + c] += (error * 7) / 16;
        next[slot - side + c] += (error * 3) / 16;
        next[slot + c] += (error * 5) / 16;
        next[slot + side + c] += error / 16;
      }
    }
    current = next;
    next = new Float32Array((width + 2) * 4);
  }
  return indexes;
};

/* ---------- file ---------- */

const encode = (rgba, width, height, { colors = 256, dither = 0 } = {}) => {
  const contrast = contrastMap(rgba, width, height);
  let palette = buildPalette(histogram(rgba, contrast), colors);
  let indexes = mapPixels(rgba, width, height, palette, dither, contrast);

  /* drop what dithering never picked, and put see-through colours first so
     the transparency table can stop early; neighbours in brightness sit next
     to each other, which deflate likes */
  const used = new Set(indexes);
  const order = [...used].sort((a, b) => {
    const [pa, pb] = [palette[a], palette[b]];
    if (pa[3] < 255 !== pb[3] < 255) return pa[3] < 255 ? -1 : 1;
    return (
      pa[0] * 0.3 +
      pa[1] * 0.59 +
      pa[2] * 0.11 -
      (pb[0] * 0.3 + pb[1] * 0.59 + pb[2] * 0.11)
    );
  });
  const moved = new Uint8Array(256);
  order.forEach((old, index) => (moved[old] = index));
  palette = order.map((old) => palette[old]);
  indexes = indexes.map((index) => moved[index]);

  const depth =
    palette.length <= 2
      ? 1
      : palette.length <= 4
        ? 2
        : palette.length <= 16
          ? 4
          : 8;
  const perByte = 8 / depth;
  const stride = Math.ceil(width / perByte);
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    /* filter 0 on every row, the others only hurt palette pictures */
    const row = y * (stride + 1) + 1;
    for (let x = 0; x < width; x++) {
      raw[row + Math.floor(x / perByte)] |=
        indexes[y * width + x] << (8 - depth - (x % perByte) * depth);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = depth;
  header[9] = 3;

  const transparent = palette.filter((v) => v[3] < 255).length;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("PLTE", Buffer.from(palette.flatMap((v) => v.slice(0, 3)))),
    ...(transparent
      ? [
          chunk(
            "tRNS",
            Buffer.from(palette.slice(0, transparent).map((v) => v[3]))
          ),
        ]
      : []),
    chunk("IDAT", deflate(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

/* a .ico file is a small table in front of ordinary PNG files */
const ico = (images) => {
  const table = Buffer.alloc(6 + images.length * 16);
  table.writeUInt16LE(1, 2);
  table.writeUInt16LE(images.length, 4);
  let offset = table.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    table[entry] = table[entry + 1] = size % 256;
    table.writeUInt16LE(1, entry + 4);
    table.writeUInt16LE(32, entry + 6);
    table.writeUInt32LE(png.length, entry + 8);
    table.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([table, ...images.map(({ png }) => png)]);
};

module.exports = { encode, ico };
