/* The "glass" deck: leaded windows with the light behind them. Every shape is
   a pane of flat colour; all panes are drawn with the same dark lead as their
   outline, so the lines of the window come by themselves and leave no gaps.
   A subject is one outline cut into panes; the background is one colour
   family in three tints, cut into rays, diamonds or arcs. */
module.exports = () => {
  const LEAD = "#17131f";
  const W = 9;
  const RAD = Math.PI / 180;

  const n = (v) => +v.toFixed(1);
  const range = (count, make) =>
    Array.from({ length: count }, (_, i) => make(i));

  /* ---------- colour ---------- */

  const toHsl = (hex) => {
    const [r, g, b] = [1, 3, 5].map(
      (i) => parseInt(hex.slice(i, i + 2), 16) / 255
    );
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h =
      max === r
        ? ((g - b) / d + 6) % 6
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const fromHsl = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const hp = (((h % 360) + 360) % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    const [r, g, b] = [
      [c, x, 0],
      [x, c, 0],
      [0, c, x],
      [0, x, c],
      [x, 0, c],
      [c, 0, x],
    ][Math.floor(hp) % 6];
    const m = l - c / 2;
    return (
      "#" +
      [r, g, b]
        .map((v) =>
          Math.round(Math.min(1, Math.max(0, v + m)) * 255)
            .toString(16)
            .padStart(2, "0")
        )
        .join("")
    );
  };
  /* three tints of one glass: as bought, a lighter and a deeper sheet */
  const tri = (hex, dl = 0.065, dh = 6) => {
    const [h, s, l] = toHsl(hex);
    return [hex, fromHsl(h + dh, s, l + dl), fromHsl(h - dh, s, l - dl)];
  };

  /* ---------- paths ---------- */

  const poly = (points) =>
    "M" + points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L") + "Z";

  /* the control points of a curve through the given points; a point with a
     third entry is a corner */
  const segments = (pts, closed) => {
    const count = pts.length;
    const at = (i) =>
      closed
        ? pts[(i + count) % count]
        : pts[Math.min(count - 1, Math.max(0, i))];
    const corner = (i) => at(i)[2] || (!closed && (i <= 0 || i >= count - 1));
    return range(closed ? count : count - 1, (i) => {
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const c1 = corner(i)
        ? [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3]
        : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = corner(i + 1)
        ? [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3]
        : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      return [p1, c1, c2, p2];
    });
  };
  /* a smooth line through points, closed into a shape unless told not to */
  const sm = (pts, closed = true) =>
    `M${n(pts[0][0])} ${n(pts[0][1])}` +
    segments(pts, closed)
      .map(
        ([, c1, c2, p]) =>
          `C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(p[0])} ${n(p[1])}`
      )
      .join("") +
    (closed ? "Z" : "");
  /* the same line as a row of points */
  const sample = (pts, closed = false, per = 10) =>
    segments(pts, closed).flatMap(([a, b, c, d], s, all) =>
      range(per + (s === all.length - 1 && !closed ? 1 : 0), (i) => {
        const t = i / per;
        const u = 1 - t;
        return [0, 1].map(
          (k) =>
            u * u * u * a[k] +
            3 * u * u * t * b[k] +
            3 * u * t * t * c[k] +
            t * t * t * d[k]
        );
      })
    );
  /* a band of changing width along a smooth line: necks, stems, feathers */
  const ribbon = (pts, width, { round = true } = {}) => {
    const mid = sample(pts);
    const last = mid.length - 1;
    const side = (sign) =>
      mid.map(([x, y], i) => {
        const [ax, ay] = mid[Math.max(0, i - 1)];
        const [bx, by] = mid[Math.min(last, i + 1)];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const w = (typeof width === "function" ? width(i / last) : width) / 2;
        return [
          x - ((by - ay) / len) * w * sign,
          y + ((bx - ax) / len) * w * sign,
        ];
      });
    const left = side(1);
    const right = side(-1).reverse();
    if (!round) return poly([...left, ...right]);
    const w = (typeof width === "function" ? width(1) : width) / 2;
    const [ex, ey] = mid[last];
    const [px, py] = mid[last - 1];
    const cap = range(5, (i) => {
      const a =
        Math.atan2(ey - py, ex - px) + Math.PI / 2 - ((i + 1) / 6) * Math.PI;
      return [ex + Math.cos(a) * w, ey + Math.sin(a) * w];
    });
    return poly([...left, ...cap, ...right]);
  };
  const ellipse = (cx, cy, rx, ry = rx) =>
    `M${n(cx - rx)} ${n(cy)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

  /* everything on one side of a line: to its right when walking from a to b */
  const side = (x1, y1, x2, y2) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [dx, dy] = [((x2 - x1) / len) * 900, ((y2 - y1) / len) * 900];
    return poly([
      [x1 - dx, y1 - dy],
      [x2 + dx, y2 + dy],
      [x2 + dx - dy, y2 + dy + dx],
      [x1 - dx - dy, y1 - dy + dx],
    ]);
  };
  /* everything beyond a smooth line, closed through far away points */
  const beyond = (pts, ...far) =>
    sm(pts, false) + far.map(([x, y]) => `L${x} ${y}`).join("") + "Z";
  const sector = (cx, cy, a0, a1, r0 = 0, r1 = 900) => {
    const at = (a, r) =>
      `${n(cx + Math.cos(a * RAD) * r)} ${n(cy + Math.sin(a * RAD) * r)}`;
    const big = a1 - a0 > 180 ? 1 : 0;
    return r0
      ? `M${at(a0, r0)}L${at(a0, r1)}A${r1} ${r1} 0 ${big} 1 ${at(a1, r1)}L${at(a1, r0)}A${r0} ${r0} 0 ${big} 0 ${at(a0, r0)}Z`
      : `M${n(cx)} ${n(cy)}L${at(a0, r1)}A${r1} ${r1} 0 ${big} 1 ${at(a1, r1)}Z`;
  };

  /* ---------- panes ---------- */

  const leaded = `stroke="${LEAD}" stroke-width="${W}" stroke-linejoin="round" stroke-linecap="round"`;
  let uid = 0;

  /* one pane */
  const pane = (d, fill) => `<path d="${d}" fill="${fill}" ${leaded}/>`;
  /* the short pale streak where the light catches a big pane */
  const shine = (x1, y1, x2, y2) =>
    `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="7" stroke-linecap="round"/>`;
  const eye = (x, y, r = 6) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${LEAD}"/>`;
  /* a cut without a change of colour */
  const cut = (d) => [d, "none"];

  /* one outline cut into panes: the zones are painted over each other inside
     the outline, each with the lead around it, then the outline itself */
  const glass = (d, base, zones = [], inside = "") => {
    const id = `c${uid++}`;
    return (
      `<clipPath id="${id}"><path d="${d}"/></clipPath>` +
      `<path d="${d}" fill="${base}"/>` +
      `<g clip-path="url(#${id})">` +
      zones.map(([zone, fill]) => pane(zone, fill)).join("") +
      inside +
      `</g>` +
      `<path d="${d}" fill="none" ${leaded}/>`
    );
  };
  const rotate = (deg, cx, cy, content) =>
    `<g transform="rotate(${deg} ${cx} ${cy})">${content}</g>`;
  const at = (x, y, deg, content) =>
    `<g transform="translate(${x} ${y}) rotate(${deg})">${content}</g>`;
  /* a half and its mirror image; the half is drawn twice so that every
     clip path keeps a number of its own */
  const both = (half, x = 200) =>
    half() + `<g transform="translate(${2 * x} 0) scale(-1 1)">${half()}</g>`;
  const lead = (d) => `<path d="${d}" fill="none" ${leaded}/>`;

  /* ---------- backgrounds: zones for the whole field ---------- */

  /* wedges around a point, cut again by circles */
  const rays = (cx, cy, angles, radii = [], colors, shift = 0) => {
    const rings = [0, ...radii, 900];
    const count = angles.length;
    return angles.flatMap((a, i) => {
      const b = i === count - 1 ? angles[0] + 360 : angles[i + 1];
      const tint = i === count - 1 && count % 3 === 1 ? 1 : i % 3;
      return range(rings.length - 1, (j) => [
        sector(cx, cy, a, b, rings[j], rings[j + 1]),
        colors[(tint + j + shift) % 3],
      ]);
    });
  };
  /* lozenges */
  const diamonds = (w, h, colors, ox = 200, oy = 200) => {
    const zones = [];
    for (let u = -8; u <= 8; u++)
      for (let v = -8; v <= 8; v++) {
        const x = ox + ((u + v) * w) / 2;
        const y = oy + ((u - v) * h) / 2;
        if (x < -w || x > 400 + w || y < -h || y > 400 + h) continue;
        zones.push([
          poly([
            [x - w / 2, y],
            [x, y - h / 2],
            [x + w / 2, y],
            [x, y + h / 2],
          ]),
          colors[(((u + 2 * v) % 3) + 3) % 3],
        ]);
      }
    return zones;
  };
  /* rings around a point with staggered joints */
  const arcs = (
    cx,
    cy,
    radii,
    colors,
    { step = 60, from = 0, shift = 0 } = {}
  ) => {
    const rings = [0, ...radii, 900];
    return range(rings.length - 1, (j) => {
      const pieces = j === 0 ? 1 : Math.round(360 / step);
      return range(pieces, (i) => [
        j === 0
          ? ellipse(cx, cy, rings[1])
          : sector(
              cx,
              cy,
              from + (i + (j % 2) / 2) * step,
              from + (i + 1 + (j % 2) / 2) * step,
              rings[j],
              rings[j + 1]
            ),
        colors[(i + j * 2 + shift) % 3],
      ]);
    }).flat();
  };

  /* ---------- the window ---------- */

  const A = 5; /* outer and inner edge of the border, in the middle of the lead */
  const B = 33;
  const FIELD = `M${B} ${B}H${400 - B}V${400 - B}H${B}Z`;

  /* the three borders of the deck; each is one side, turned four times */
  const borders = {
    /* long and short panes take turns */
    beads: (c1, c2) => {
      const short = 22;
      const long = (400 - 2 * B - 5 * short) / 4;
      let x = B;
      return range(9, (i) => {
        const w = i % 2 ? long : short;
        const d = `M${n(x)} ${A}h${n(w)}V${B}h${n(-w)}Z`;
        x += w;
        return pane(d, i % 2 ? c1 : c2);
      }).join("");
    },
    /* a rope of slanted panes */
    rope: (c1, c2) => {
      const w = (400 - 2 * B) / 6;
      const lean = 12;
      return range(7, (i) => {
        const x = B + (i - 0.5) * w;
        const x0 = Math.max(B, x - lean);
        const x1 = Math.max(B, x + lean);
        const x2 = Math.min(400 - B, x + w + lean);
        const x3 = Math.min(400 - B, x + w - lean);
        return pane(
          poly([
            [x1, A],
            [x2, A],
            [x3, B],
            [x0, B],
          ]),
          i % 2 ? c1 : c2
        );
      }).join("");
    },
    /* plain blocks in two colours */
    blocks: (c1, c2) => {
      const w = (400 - 2 * B) / 5;
      return range(5, (i) =>
        pane(`M${n(B + i * w)} ${A}h${n(w)}V${B}h${n(-w)}Z`, i % 2 ? c2 : c1)
      ).join("");
    },
  };
  const border = (kind, c1, c2, c3 = c2) =>
    range(4, (i) =>
      rotate(
        i * 90,
        200,
        200,
        borders[kind](c1, c2) + pane(`M${A} ${A}H${B}V${B}H${A}Z`, c3)
      )
    ).join("");

  /* a card: the field of background panes, the border, the subject and the
     heavier lead of the frame */
  const card =
    ({ ground, zones, edge, subject }) =>
    () => {
      uid = 0;
      return (
        `<rect width="400" height="400" fill="${LEAD}"/>` +
        glass(FIELD, ground, zones) +
        subject() +
        border(...edge) +
        `<rect x="5" y="5" width="390" height="390" fill="none" stroke="${LEAD}" stroke-width="11"/>`
      );
    };

  /* wedges around a point, each with a colour of its own */
  const wedges = (cx, cy, angles, fills) =>
    angles.map((a, i) => [
      sector(
        cx,
        cy,
        a,
        i === angles.length - 1 ? angles[0] + 360 : angles[i + 1]
      ),
      fills[i % fills.length],
    ]);
  /* rows of round tops, each row in front of the one above: scales, waves */
  const scales = (r, colors, { dy = r * 0.62, ox = 0, oy = 20 } = {}) => {
    const zones = [];
    for (let j = 0; oy + j * dy < 400 + r; j++)
      for (let k = (j % 2) - 2; ox + k * r * 0.94 < 400 + r; k += 2)
        zones.push([
          ellipse(ox + k * r * 0.94, oy + j * dy, r),
          colors[((k % 3) + 3) % 3],
        ]);
    return zones;
  };

  /* ---------- parts used by several cards ---------- */

  /* a leaf from its stalk, cut along the middle */
  const leaf = (x, y, deg, len, w, colors) =>
    at(
      x,
      y,
      deg,
      glass(
        sm([
          [0, 0, 1],
          [len * 0.3, -w / 2],
          [len * 0.7, -w * 0.4],
          [len, 0, 1],
          [len * 0.7, w * 0.4],
          [len * 0.3, w / 2],
        ]),
        colors[0],
        [[`M-20 0H${len + 20}V${w}H-20Z`, colors[1]]]
      )
    );
  /* a round flower: petals cut apart at the notches, a centre on top */
  const flower = (
    cx,
    cy,
    petals,
    outer,
    notch,
    start,
    colors,
    heart,
    heartColor
  ) =>
    glass(
      sm(
        range(petals * 4, (i) => {
          const a = (start + (i * 360) / (petals * 4)) * RAD;
          const r = [notch, outer * 0.96, outer, outer * 0.96][i % 4];
          return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        })
      ),
      colors[0],
      range(petals, (i) => [
        sector(
          cx,
          cy,
          start + (i * 360) / petals,
          start + ((i + 1) * 360) / petals
        ),
        colors[i === petals - 1 && petals % 3 === 1 ? 1 : i % 3],
      ])
    ) + pane(ellipse(cx, cy, heart), heartColor);

  /* ---------- glass ---------- */

  const WHITE = ["#f4f0e4", "#e3ecf3", "#fbf6cf"];
  const RED = tri("#e3242f");
  const ORANGE = tri("#ff7d1a");
  const GOLD = tri("#ffbf1a", 0.06, 5);
  const YELLOW = tri("#ffdd33", 0.07, 4);
  const LIME = tri("#a4d93a");
  const GREEN = tri("#27a94a");
  const EMERALD = tri("#0c8f63");
  const FOREST = tri("#17803a");
  const MINT = tri("#8fe0bf");
  const TEAL = tri("#0b8a8f");
  const AQUA = tri("#3cc4d8");
  const SKY = tri("#8ecbf7", 0.05);
  const COBALT = tri("#1c50d2");
  const INDIGO = tri("#2a2a9a");
  const VIOLET = tri("#7440cf");
  const LILAC = tri("#c8b0f5", 0.045);
  const PLUM = tri("#9c2472");
  const PINK = tri("#f0508f");
  const CRIMSON = tri("#c4143c");
  const VERMILION = tri("#ea3a22");
  const AMBER = tri("#f58a0a");
  const PEACH = tri("#ffbf8a", 0.05);
  const PRIMROSE = tri("#ffe884", 0.05, 5);
  const IVORY = ["#f1ead6", "#e4e8e0", "#f7efc0"];
  const SLATE = tri("#6f80a6");
  const UMBER = tri("#a8521c");
  const BROWN = tri("#9a5422");
  const CREAM = tri("#f6dfa6", 0.05);
  const DARK = "#35203f";

  /* ---------- cards ---------- */

  const cards = {};

  /* a crowing cock: gold neck, orange body, a tail of four colours */
  cards.rooster = card({
    ground: AQUA[0],
    zones: rays(
      205,
      215,
      [-80, -38, -8, 28, 62, 100, 138, 178, 214, 250],
      [],
      AQUA
    ),
    edge: ["beads", GOLD[0], CRIMSON[0], COBALT[0]],
    subject: () => {
      const feather = (pts, colors, at2) => {
        const d = ribbon(pts, (t) => 26 + 16 * Math.sin(t * Math.PI));
        return glass(d, colors[0], [[side(...at2), colors[2]]]);
      };
      return (
        feather(
          [
            [248, 232],
            [300, 236],
            [338, 262],
            [348, 300],
          ],
          VIOLET,
          [300, 200, 290, 280]
        ) +
        feather(
          [
            [250, 222],
            [302, 190],
            [342, 190],
            [356, 222],
          ],
          GOLD,
          [310, 150, 300, 230]
        ) +
        feather(
          [
            [246, 215],
            [286, 148],
            [330, 118],
            [354, 138],
          ],
          EMERALD,
          [270, 120, 320, 180]
        ) +
        feather(
          [
            [240, 212],
            [258, 130],
            [296, 76],
            [338, 62],
          ],
          CRIMSON,
          [230, 110, 300, 140]
        ) +
        /* legs and feet */
        pane(
          poly([
            [162, 280],
            [190, 280],
            [188, 338],
            [160, 338],
          ]),
          GOLD[2]
        ) +
        pane(
          poly([
            [208, 280],
            [236, 280],
            [240, 338],
            [212, 338],
          ]),
          GOLD[2]
        ) +
        pane(
          poly([
            [132, 358],
            [168, 332],
            [196, 358],
          ]),
          GOLD[0]
        ) +
        pane(
          poly([
            [184, 358],
            [220, 332],
            [250, 358],
          ]),
          GOLD[0]
        ) +
        /* body */
        glass(
          sm([
            [122, 222],
            [124, 262],
            [156, 294],
            [206, 300],
            [248, 282],
            [266, 244],
            [256, 206],
            [214, 190],
            [166, 190],
          ]),
          ORANGE[0],
          [
            [side(150, 300, 215, 180), ORANGE[1]],
            [
              sm([
                [176, 222],
                [222, 206],
                [262, 226],
                [240, 262],
                [196, 264],
              ]),
              RED[2],
            ],
          ],
          shine(140, 240, 150, 262)
        ) +
        /* neck */
        glass(
          sm([
            [122, 128, 1],
            [164, 112, 1],
            [190, 160],
            [204, 214],
            [166, 240],
            [118, 226],
            [108, 176],
          ]),
          GOLD[0],
          [
            [side(100, 172, 200, 160), GOLD[1]],
            [side(160, 100, 160, 260), GOLD[2]],
            cut(side(215, 158, 100, 172)),
          ]
        ) +
        /* comb, wattle, beak, head */
        pane(
          sm([
            [116, 84, 1],
            [108, 54],
            [128, 60],
            [138, 38],
            [156, 56],
            [174, 46],
            [176, 84, 1],
          ]),
          RED[0]
        ) +
        pane(
          sm([
            [112, 122, 1],
            [102, 152],
            [118, 170],
            [136, 150],
            [134, 124, 1],
          ]),
          RED[0]
        ) +
        pane(
          poly([
            [116, 90],
            [74, 108],
            [116, 120],
          ]),
          ORANGE[0]
        ) +
        pane(ellipse(144, 102, 33, 31), YELLOW[0]) +
        eye(138, 98)
      );
    },
  });

  /* a blue butterfly, wings open */
  cards.butterfly = card({
    ground: AMBER[0],
    zones: rays(
      200,
      205,
      [-90, -52, -18, 22, 60, 90, 120, 158, 198, 232],
      [],
      AMBER
    ),
    edge: ["beads", COBALT[0], YELLOW[0], PINK[0]],
    subject: () =>
      both(
        () =>
          glass(
            sm([
              [212, 196, 1],
              [230, 126],
              [284, 74],
              [344, 66],
              [360, 124],
              [338, 196],
              [282, 228],
              [212, 220, 1],
            ]),
            AQUA[0],
            [
              [side(212, 208, 300, 118), AQUA[1]],
              [
                beyond(
                  [
                    [262, 50],
                    [296, 116],
                    [300, 176],
                    [276, 244],
                  ],
                  [420, 244],
                  [420, 50]
                ),
                COBALT[0],
              ],
              [side(299, 150, 380, 124), COBALT[1]],
            ]
          ) +
          pane(ellipse(326, 100, 13), WHITE[2]) +
          glass(
            sm([
              [212, 224, 1],
              [272, 238],
              [322, 264],
              [332, 312],
              [296, 344],
              [246, 328],
              [216, 282],
            ]),
            AQUA[2],
            [
              [
                beyond(
                  [
                    [246, 210],
                    [272, 276],
                    [256, 350],
                  ],
                  [420, 350],
                  [420, 210]
                ),
                COBALT[2],
              ],
            ]
          ) +
          pane(ellipse(298, 296, 15), PINK[0]) +
          lead("M194 118Q180 78 152 70") +
          `<circle cx="150" cy="69" r="7" fill="${LEAD}"/>`
      ) +
      pane(ellipse(200, 250, 14, 66), PLUM[2]) +
      pane(ellipse(200, 176, 17, 32), PLUM[0]) +
      pane(ellipse(200, 130, 15), PLUM[1]),
  });

  /* a lemon with one leaf */
  cards.lemon = card({
    ground: VIOLET[0],
    zones: diamonds(108, 148, VIOLET, 200, 200),
    edge: ["blocks", GREEN[0], YELLOW[0], ORANGE[0]],
    subject: () =>
      leaf(300, 172, -128, 128, 74, GREEN) +
      rotate(
        -20,
        200,
        225,
        glass(
          sm([
            [48, 225, 1],
            [72, 206],
            [92, 174],
            [140, 146],
            [205, 138],
            [268, 150],
            [310, 184],
            [330, 208],
            [354, 225, 1],
            [330, 242],
            [310, 266],
            [268, 300],
            [205, 312],
            [140, 304],
            [92, 276],
            [72, 244],
          ]),
          YELLOW[0],
          [
            [side(125, 350, 135, 100), YELLOW[1]],
            [side(195, 350, 200, 100), YELLOW[2]],
            [side(265, 350, 275, 100), YELLOW[0]],
            cut("M130.5 238L197.5 222"),
            cut("M198 246L270 228"),
          ],
          shine(92, 214, 106, 190)
        )
      ),
  });

  /* a swan on rings of water */
  cards.swan = card({
    ground: COBALT[0],
    zones: arcs(215, 300, [95, 160, 235, 310], COBALT, { step: 45, from: 10 }),
    edge: ["rope", AQUA[0], WHITE[0], GOLD[0]],
    subject: () =>
      pane(
        poly([
          [122, 64],
          [54, 98],
          [118, 110],
        ]),
        ORANGE[0]
      ) +
      glass(
        ribbon(
          [
            [180, 280],
            [134, 252],
            [116, 204],
            [144, 160],
            [168, 120],
            [152, 84],
          ],
          (t) => 48 - 14 * t,
          { round: false }
        ),
        WHITE[0],
        [
          ["M0 216L400 196V400H0Z", WHITE[2]],
          ["M0 0H400V146L0 138Z", WHITE[1]],
        ]
      ) +
      pane(ellipse(148, 84, 34, 30), WHITE[0]) +
      eye(138, 80, 7) +
      /* the body, and a raised wing of long feathers on it */
      glass(
        sm([
          [116, 256],
          [124, 300],
          [176, 330],
          [262, 332],
          [326, 312],
          [362, 262, 1],
          [310, 262],
          [240, 250],
          [168, 228],
        ]),
        WHITE[1],
        [[side(196, 400, 206, 0), WHITE[0]]],
        shine(142, 290, 164, 308)
      ) +
      glass(
        sm([
          [192, 268],
          [204, 214],
          [250, 174],
          [308, 164],
          [362, 190, 1],
          [332, 214, 1],
          [356, 242, 1],
          [320, 258, 1],
          [332, 288, 1],
          [270, 298],
          [222, 292],
        ]),
        WHITE[2],
        [
          [
            poly([
              [240, 204],
              [332, 214],
              [420, 214],
              [420, 258],
              [320, 258],
              [240, 250],
            ]),
            WHITE[1],
          ],
          [
            poly([
              [240, 250],
              [320, 258],
              [420, 258],
              [420, 400],
              [240, 400],
            ]),
            WHITE[2],
          ],
          [
            beyond(
              [
                [246, 140],
                [268, 226],
                [244, 320],
              ],
              [100, 320],
              [100, 140]
            ),
            WHITE[0],
          ],
        ]
      ),
  });

  /* a red tulip between two leaves */
  cards.tulip = card({
    ground: IVORY[0],
    zones: diamonds(100, 136, IVORY, 200, 132),
    edge: ["rope", RED[0], GREEN[0], GOLD[0]],
    subject: () =>
      glass(
        ribbon(
          [
            [200, 186],
            [204, 270],
            [198, 356],
          ],
          28,
          { round: false }
        ),
        GREEN[2],
        [[side(150, 276, 250, 270), GREEN[0]]]
      ) +
      glass(
        sm([
          [194, 354, 1],
          [146, 306],
          [104, 230],
          [92, 158, 1],
          [150, 204],
          [190, 286],
        ]),
        GREEN[0],
        [
          [
            beyond(
              [
                [194, 354],
                [142, 268],
                [92, 158],
              ],
              [0, 158],
              [0, 400]
            ),
            GREEN[1],
          ],
        ]
      ) +
      glass(
        sm([
          [206, 354, 1],
          [256, 314],
          [300, 250],
          [316, 184, 1],
          [262, 228],
          [214, 296],
        ]),
        EMERALD[0],
        [
          [
            beyond(
              [
                [206, 354],
                [262, 284],
                [316, 184],
              ],
              [420, 184],
              [420, 400]
            ),
            EMERALD[1],
          ],
        ]
      ) +
      glass(
        sm([
          [126, 62, 1],
          [166, 96],
          [200, 44, 1],
          [234, 96],
          [274, 62, 1],
          [292, 124],
          [264, 180],
          [200, 202],
          [136, 180],
          [108, 124],
        ]),
        RED[0],
        [
          [side(200, 400, 200, 0), CRIMSON[0]],
          [side(60, 136, 340, 128), RED[2]],
          [`M200 128L420 122V400H200Z`, CRIMSON[2]],
          [
            sm([
              [200, 44, 1],
              [242, 112],
              [234, 172],
              [200, 202, 1],
              [166, 172],
              [158, 112],
            ]),
            RED[1],
          ],
        ],
        shine(186, 110, 182, 140)
      ),
  });

  /* a goldfish with a veil of a tail */
  cards.goldfish = card({
    ground: TEAL[0],
    zones: scales(74, TEAL, { ox: 30, oy: 40 }),
    edge: ["blocks", ORANGE[0], AQUA[0], YELLOW[0]],
    subject: () =>
      pane(ellipse(74, 112, 15), AQUA[1]) +
      pane(ellipse(108, 72, 11), AQUA[1]) +
      glass(
        sm([
          [246, 200, 1],
          [296, 148],
          [354, 98, 1],
          [342, 166],
          [318, 206],
          [344, 250],
          [352, 314, 1],
          [294, 264],
        ]),
        GOLD[0],
        [
          [side(246, 203, 360, 208), GOLD[2]],
          [
            beyond(
              [
                [300, 100],
                [284, 204],
                [300, 310],
              ],
              [420, 310],
              [420, 100]
            ),
            ORANGE[1],
          ],
          [`M290 206H420V400H290Z`, RED[1]],
        ]
      ) +
      pane(
        sm([
          [118, 142, 1],
          [168, 82],
          [234, 88, 1],
          [228, 152, 1],
        ]),
        RED[0]
      ) +
      pane(
        sm([
          [150, 262, 1],
          [176, 318],
          [216, 306, 1],
          [202, 258, 1],
        ]),
        RED[0]
      ) +
      glass(
        sm([
          [50, 206],
          [84, 158],
          [150, 130],
          [214, 144],
          [258, 190, 1],
          [258, 214, 1],
          [214, 262],
          [150, 280],
          [84, 252],
        ]),
        ORANGE[0],
        [
          cut("M112 214L176 208"),
          [
            beyond(
              [
                [122, 110],
                [108, 205],
                [124, 300],
              ],
              [0, 300],
              [0, 110]
            ),
            GOLD[1],
          ],
          [
            beyond(
              [
                [186, 110],
                [174, 205],
                [188, 300],
              ],
              [420, 300],
              [420, 110]
            ),
            ORANGE[2],
          ],
        ],
        shine(136, 160, 160, 152)
      ) +
      eye(84, 194, 7),
  });

  /* the sun */
  cards.sun = card({
    ground: PINK[0],
    zones: rays(
      200,
      200,
      range(12, (i) => i * 30 - 90),
      [],
      PINK
    ),
    edge: ["beads", YELLOW[0], VIOLET[0], ORANGE[0]],
    subject: () =>
      range(12, (i) => {
        const long = i % 2 === 0;
        const tip = long ? 158 : 130;
        return at(
          200,
          200,
          i * 30 - 90,
          pane(
            poly([
              [60, -15],
              [96, -17],
              [tip, -3],
              [tip, 3],
              [96, 17],
              [60, 15],
            ]),
            long ? GOLD[i % 3] : ORANGE[i % 3]
          )
        );
      }).join("") +
      glass(
        ellipse(200, 200, 74),
        YELLOW[0],
        [
          ...range(6, (i) => [
            sector(200, 200, i * 60 - 75, i * 60 - 15),
            [YELLOW[0], GOLD[1], YELLOW[2]][i % 3],
          ]),
          [ellipse(200, 200, 38), YELLOW[1]],
        ],
        shine(186, 184, 198, 176)
      ),
  });

  /* the eye of a peacock feather */
  cards.feather = card({
    ground: PLUM[0],
    zones: diamonds(104, 140, PLUM, 200, 200),
    edge: ["rope", EMERALD[0], GOLD[0], AQUA[0]],
    subject: () =>
      rotate(
        22,
        200,
        205,
        glass(
          ribbon(
            [
              [200, 270],
              [200, 384],
            ],
            22,
            { round: false }
          ),
          GOLD[2]
        ) +
          leaf(208, 326, -14, 86, 46, GREEN) +
          leaf(192, 326, 194, 86, 46, [GREEN[1], GREEN[0]]) +
          glass(
            sm([
              [200, 34],
              [262, 54],
              [304, 112],
              [306, 186],
              [264, 256],
              [200, 296],
              [136, 256],
              [94, 186],
              [96, 112],
              [138, 54],
            ]),
            EMERALD[0],
            range(8, (i) => [
              sector(200, 156, i * 45 - 68, i * 45 - 23),
              [EMERALD[0], GREEN[1], EMERALD[2], GREEN[0]][i % 4],
            ]),
            glass(
              ellipse(200, 156, 68, 86),
              GOLD[0],
              [
                [side(200, 0, 200, 400), ORANGE[1]],
                [ellipse(200, 150, 45, 58), AQUA[0]],
                [ellipse(200, 160, 25, 32), INDIGO[0]],
              ],
              shine(172, 118, 184, 104)
            )
          )
      ),
  });

  /* a boat under striped sails */
  cards.sailboat = card({
    ground: PEACH[0],
    zones: arcs(200, 300, [110, 180, 250], PEACH, { step: 45, from: 0 }),
    edge: ["blocks", COBALT[0], WHITE[0], RED[0]],
    subject: () =>
      glass("M60 262H340L302 334H102Z", RED[0], [
        [side(200, 0, 200, 400), RED[2]],
      ]) +
      glass(
        "M33 320Q75 302 117 320T200 320T283 320T367 320V367H33Z",
        COBALT[0],
        [
          [side(117, 0, 117, 400), COBALT[2]],
          [side(200, 400, 200, 0), COBALT[2]],
          [side(283, 400, 283, 0), COBALT[1]],
        ]
      ) +
      lead("M200 46V262") +
      pane(
        poly([
          [200, 46],
          [246, 59],
          [200, 74],
        ]),
        RED[0]
      ) +
      glass(
        poly([
          [213, 62],
          [346, 246],
          [213, 246],
        ]),
        WHITE[0],
        [
          ["M0 130H400V188H0Z", RED[0]],
          ["M0 188H400V300H0Z", WHITE[2]],
        ]
      ) +
      glass(
        poly([
          [187, 86],
          [187, 246],
          [64, 246],
        ]),
        WHITE[1],
        [["M0 176H400V300H0Z", GOLD[0]]]
      ),
  });

  /* a lighthouse throwing its light both ways */
  cards.lighthouse = card({
    ground: SKY[0],
    zones: wedges(
      200,
      98,
      [-12, 12, 62, 118, 168, 192, 232, 270, 308],
      [
        YELLOW[1],
        SKY[0],
        SKY[1],
        SKY[2],
        YELLOW[1],
        SKY[1],
        SKY[0],
        SKY[2],
        SKY[1],
      ]
    ),
    edge: ["beads", RED[0], WHITE[0], COBALT[0]],
    subject: () =>
      glass(
        sm([
          [33, 367, 1],
          [33, 340, 1],
          [92, 318],
          [160, 306],
          [240, 306],
          [308, 318],
          [367, 340, 1],
          [367, 367, 1],
        ]),
        GREEN[0],
        [
          [side(128, 0, 118, 400), GREEN[1]],
          [side(282, 400, 272, 0), GREEN[2]],
        ]
      ) +
      glass(
        poly([
          [168, 134],
          [232, 134],
          [252, 324],
          [148, 324],
        ]),
        WHITE[0],
        [
          ["M0 134H400V182H0Z", RED[0]],
          ["M0 230H400V278H0Z", RED[2]],
          ["M0 278H400V340H0Z", WHITE[1]],
        ]
      ) +
      pane(
        poly([
          [166, 82],
          [200, 44],
          [234, 82],
        ]),
        RED[0]
      ) +
      pane("M176 80H224V120H176Z", YELLOW[0]) +
      pane("M154 118H246V136H154Z", COBALT[2]),
  });

  /* a hummingbird at a flower */
  cards.hummingbird = card({
    ground: LILAC[0],
    zones: rays(
      240,
      172,
      [-104, -64, -22, 20, 58, 100, 150, 184, 222],
      [],
      LILAC
    ),
    edge: ["rope", PINK[0], EMERALD[0], GOLD[0]],
    subject: () =>
      /* flower on its stalk */
      glass(
        ribbon(
          [
            [104, 300],
            [88, 336],
            [58, 366],
          ],
          22,
          { round: false }
        ),
        GREEN[2]
      ) +
      leaf(92, 330, 14, 96, 50, GREEN) +
      flower(110, 256, 5, 70, 46, -90, PINK, 23, GOLD[0]) +
      /* wings */
      glass(
        sm([
          [262, 166, 1],
          [300, 104],
          [358, 60, 1],
          [352, 128],
          [306, 192],
        ]),
        AQUA[1],
        [[side(290, 90, 344, 164), AQUA[0]]]
      ) +
      glass(
        sm([
          [236, 152, 1],
          [224, 86],
          [246, 40, 1],
          [288, 86],
          [284, 162],
        ]),
        AQUA[2],
        [[side(200, 100, 300, 90), AQUA[1]]]
      ) +
      /* tail, bill, body */
      glass(
        poly([
          [288, 234],
          [360, 300],
          [336, 328],
          [306, 344],
          [264, 258],
        ]),
        EMERALD[2],
        [[side(270, 240, 340, 334), EMERALD[0]]]
      ) +
      pane(
        ribbon(
          [
            [186, 146],
            [124, 204],
          ],
          (t) => 15 - 5 * t
        ),
        DARK
      ) +
      glass(
        sm([
          [166, 146],
          [184, 112],
          [224, 104],
          [258, 132],
          [292, 196],
          [306, 250, 1],
          [262, 248],
          [214, 216],
          [178, 182],
        ]),
        EMERALD[0],
        [
          [side(320, 150, 200, 200), GREEN[0]],
          [
            beyond(
              [
                [150, 172],
                [226, 190],
                [264, 224],
                [316, 266],
              ],
              [200, 320],
              [120, 200]
            ),
            WHITE[0],
          ],
          [
            sm([
              [160, 158],
              [206, 158],
              [228, 190],
              [200, 204],
              [170, 190],
            ]),
            CRIMSON[0],
          ],
        ],
        shine(222, 122, 238, 132)
      ) +
      eye(202, 134, 7),
  });

  /* a mountain under the full moon */
  cards.mountain = card({
    ground: INDIGO[0],
    zones: arcs(296, 96, [78, 150, 230, 320], INDIGO, { step: 60, from: 20 }),
    edge: ["blocks", LILAC[0], COBALT[0], YELLOW[0]],
    subject: () =>
      pane(ellipse(296, 96, 36), "#fff0a8") +
      glass(
        poly([
          [214, 367],
          [296, 196],
          [367, 318],
          [367, 367],
        ]),
        VIOLET[1],
        [
          [
            poly([
              [296, 190],
              [318, 290],
              [300, 380],
              [420, 380],
              [420, 190],
            ]),
            VIOLET[2],
          ],
          [
            poly([
              [250, 150],
              [340, 150],
              [334, 262],
              [312, 244],
              [292, 270],
              [270, 246],
            ]),
            WHITE[1],
          ],
        ]
      ) +
      glass(
        poly([
          [33, 367],
          [33, 340],
          [166, 76],
          [326, 367],
        ]),
        VIOLET[0],
        [
          [side(0, 280, 240, 262), VIOLET[1]],
          [
            poly([
              [166, 70],
              [196, 190],
              [176, 268],
              [206, 380],
              [420, 380],
              [420, 70],
            ]),
            "#4a2a9c",
          ],
          [
            poly([
              [60, 40],
              [280, 40],
              [258, 206],
              [222, 170],
              [192, 214],
              [158, 170],
              [124, 212],
              [90, 180],
            ]),
            WHITE[0],
          ],
          [
            poly([
              [166, 60],
              [192, 214],
              [222, 170],
              [258, 206],
              [300, 40],
            ]),
            WHITE[1],
          ],
        ]
      ) +
      glass(
        sm([
          [33, 367, 1],
          [33, 334, 1],
          [100, 322],
          [180, 342],
          [262, 328],
          [330, 340],
          [367, 334, 1],
          [367, 367, 1],
        ]),
        EMERALD[2],
        [
          [side(150, 0, 140, 400), FOREST[0]],
          [side(270, 400, 262, 0), FOREST[2]],
        ]
      ),
  });

  /* a green apple */
  cards.apple = card({
    ground: VERMILION[0],
    zones: diamonds(110, 150, VERMILION, 200, 215),
    edge: ["beads", GREEN[0], GOLD[0], WHITE[0]],
    subject: () =>
      leaf(210, 108, -24, 112, 62, EMERALD) +
      glass(
        ribbon(
          [
            [200, 138],
            [198, 100],
            [212, 62],
          ],
          20,
          { round: false }
        ),
        BROWN[0]
      ) +
      glass(
        sm([
          [200, 130],
          [248, 106],
          [306, 124],
          [340, 182],
          [336, 252],
          [300, 314],
          [246, 344],
          [200, 334],
          [154, 344],
          [100, 314],
          [64, 252],
          [60, 182],
          [94, 124],
          [152, 106],
        ]),
        GREEN[0],
        [
          ["M0 268L400 250V400H0Z", GREEN[2]],
          [
            beyond(
              [
                [152, 80],
                [134, 150],
                [128, 214],
              ],
              [0, 206],
              [0, 80]
            ),
            LIME[2],
          ],
          [
            beyond(
              [
                [128, 214],
                [136, 290],
                [164, 360],
              ],
              [0, 360],
              [0, 206]
            ),
            GREEN[1],
          ],
          [
            beyond(
              [
                [248, 80],
                [266, 150],
                [272, 196],
              ],
              [420, 204],
              [420, 80]
            ),
            EMERALD[1],
          ],
          [
            beyond(
              [
                [272, 196],
                [264, 290],
                [236, 360],
              ],
              [420, 360],
              [420, 204]
            ),
            GREEN[1],
          ],
        ],
        shine(94, 178, 106, 152)
      ),
  });

  /* two cherries */
  cards.cherries = card({
    ground: MINT[0],
    zones: rays(216, 84, [10, 48, 82, 112, 146, 178, 215, 262, 318], [], MINT),
    edge: ["rope", RED[0], WHITE[0], GREEN[0]],
    subject: () =>
      glass(
        ribbon(
          [
            [212, 84],
            [166, 134],
            [140, 214],
          ],
          18,
          { round: false }
        ),
        GREEN[2]
      ) +
      glass(
        ribbon(
          [
            [220, 84],
            [254, 150],
            [264, 230],
          ],
          18,
          { round: false }
        ),
        FOREST[0]
      ) +
      leaf(218, 88, -14, 132, 70, GREEN) +
      glass(
        ellipse(132, 274, 68, 66),
        RED[0],
        [
          cut("M132 262L220 250"),
          [
            beyond(
              [
                [118, 190],
                [146, 270],
                [120, 350],
              ],
              [0, 350],
              [0, 190]
            ),
            RED[2],
          ],
        ],
        shine(88, 262, 96, 240)
      ) +
      glass(
        ellipse(270, 288, 64, 62),
        CRIMSON[0],
        [
          cut("M190 302L300 286"),
          [
            beyond(
              [
                [252, 210],
                [282, 290],
                [258, 360],
              ],
              [420, 360],
              [420, 210]
            ),
            RED[1],
          ],
        ],
        shine(296, 262, 310, 282)
      ),
  });

  /* a whale coming up for air */
  cards.whale = card({
    ground: PRIMROSE[0],
    zones: arcs(190, 250, [120, 190, 260], PRIMROSE, { step: 60, from: -15 }),
    edge: ["blocks", AQUA[0], COBALT[0], WHITE[0]],
    subject: () =>
      [-34, 0, 34]
        .map((deg, i) =>
          at(
            120,
            136,
            deg,
            pane(
              sm([
                [0, 0, 1],
                [-15, deg ? -34 : -44],
                [0, deg ? -58 : -78],
                [15, deg ? -34 : -44],
              ]),
              AQUA[i]
            )
          )
        )
        .join("") +
      pane(
        sm([
          [318, 152, 1],
          [286, 130],
          [262, 88, 1],
          [302, 86],
          [326, 118],
        ]),
        COBALT[1]
      ) +
      pane(
        sm([
          [318, 152, 1],
          [322, 112],
          [356, 80, 1],
          [360, 122],
          [338, 156],
        ]),
        COBALT[2]
      ) +
      glass(
        sm([
          [44, 222],
          [64, 170],
          [122, 138],
          [202, 136],
          [258, 162],
          [292, 170],
          [312, 140, 1],
          [336, 158, 1],
          [322, 212],
          [276, 258],
          [200, 288],
          [108, 286],
          [58, 262],
        ]),
        COBALT[0],
        [
          [side(150, 400, 160, 0), COBALT[1]],
          [side(244, 400, 254, 0), COBALT[2]],
          [
            beyond(
              [
                [30, 236],
                [120, 246],
                [220, 240],
                [330, 196],
              ],
              [420, 400],
              [0, 400]
            ),
            WHITE[0],
          ],
          [`M0 0H158L146 400H0Z`, "none"],
        ],
        shine(120, 166, 150, 160)
      ) +
      eye(92, 212, 7) +
      pane(
        sm([
          [150, 250, 1],
          [186, 304],
          [234, 300, 1],
          [208, 254, 1],
        ]),
        COBALT[2]
      ) +
      glass("M33 312Q75 294 117 312T200 312T283 312T367 312V367H33Z", AQUA[0], [
        [side(117, 0, 117, 400), AQUA[2]],
        [side(200, 400, 200, 0), AQUA[2]],
        [side(283, 400, 283, 0), AQUA[1]],
      ]),
  });

  /* the head of a fox */
  cards.fox = card({
    ground: FOREST[0],
    zones: diamonds(104, 140, FOREST, 200, 250),
    edge: ["beads", ORANGE[0], WHITE[0], GOLD[0]],
    subject: () =>
      both(() =>
        glass(
          poly([
            [226, 156],
            [304, 50],
            [332, 176],
          ]),
          ORANGE[2],
          [
            [
              poly([
                [262, 160],
                [298, 92],
                [312, 180],
              ]),
              DARK,
            ],
          ]
        )
      ) +
      glass(
        sm([
          [200, 144],
          [262, 134],
          [318, 160],
          [358, 214, 1],
          [302, 266],
          [246, 320],
          [200, 346, 1],
          [154, 320],
          [98, 266],
          [42, 214, 1],
          [82, 160],
          [138, 134],
        ]),
        ORANGE[0],
        [
          [side(200, 400, 200, 0), ORANGE[1]],
          [
            poly([
              [380, 218],
              [280, 236],
              [200, 288],
              [200, 380],
              [380, 380],
            ]),
            WHITE[0],
          ],
          [
            poly([
              [20, 218],
              [120, 236],
              [200, 288],
              [200, 380],
              [20, 380],
            ]),
            WHITE[1],
          ],
          ["M166 308H234V380H166Z", DARK],
        ],
        shine(110, 176, 132, 164)
      ) +
      eye(148, 206, 10) +
      eye(252, 206, 10),
  });

  /* an owl on a branch */
  cards.owl = card({
    ground: SLATE[0],
    zones: arcs(200, 150, [150, 215, 290], SLATE, { step: 60, from: 0 }),
    edge: ["rope", BROWN[0], YELLOW[0], CREAM[0]],
    subject: () =>
      glass(
        ribbon(
          [
            [36, 340],
            [200, 332],
            [364, 342],
          ],
          26,
          { round: false }
        ),
        UMBER[2],
        [
          [side(110, 0, 100, 400), UMBER[0]],
          [side(300, 400, 290, 0), UMBER[0]],
        ]
      ) +
      both(() =>
        pane(
          poly([
            [232, 86],
            [292, 44],
            [296, 128],
          ]),
          BROWN[2]
        )
      ) +
      glass(
        sm([
          [200, 62],
          [262, 76],
          [298, 130],
          [306, 210],
          [288, 290],
          [242, 326],
          [200, 332],
          [158, 326],
          [112, 290],
          [94, 210],
          [102, 130],
          [138, 76],
        ]),
        BROWN[0],
        [
          [side(60, 196, 150, 190), BROWN[2]],
          [side(250, 190, 340, 196), BROWN[2]],
        ],
        glass(
          sm([
            [200, 170],
            [250, 196],
            [262, 256],
            [242, 344],
            [158, 344],
            [138, 256],
            [150, 196],
          ]),
          CREAM[0],
          [
            ["M100 250Q150 284 200 250Q250 284 300 250V400H100Z", CREAM[2]],
            ["M100 296Q150 328 200 296Q250 328 300 296V400H100Z", CREAM[1]],
            cut("M200 250V400"),
          ]
        ) +
          pane(ellipse(156, 140, 48), CREAM[1]) +
          pane(ellipse(244, 140, 48), CREAM[1])
      ) +
      pane(ellipse(156, 140, 23), YELLOW[0]) +
      pane(ellipse(244, 140, 23), YELLOW[0]) +
      eye(156, 140, 10) +
      eye(244, 140, 10) +
      pane(
        poly([
          [200, 150],
          [217, 174],
          [200, 200],
          [183, 174],
        ]),
        ORANGE[0]
      ) +
      pane(ellipse(170, 330, 17, 13), GOLD[0]) +
      pane(ellipse(230, 330, 17, 13), GOLD[0]),
  });

  /* a rose from above */
  cards.rose = card({
    ground: LIME[0],
    zones: rays(200, 200, [-78, -40, -6, 30, 78, 112, 150, 196, 240], [], LIME),
    edge: ["blocks", CRIMSON[0], EMERALD[0], PINK[0]],
    subject: () => {
      const ring = (cx, cy, petals, outer, notch, start, colors, inside) =>
        glass(
          sm(
            range(petals * 4, (i) => {
              const a = (start + (i * 360) / (petals * 4)) * RAD;
              const r = [notch, outer * 0.96, outer, outer * 0.96][i % 4];
              return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
            })
          ),
          colors[0],
          range(petals, (i) => [
            sector(
              cx,
              cy,
              start + (i * 360) / petals,
              start + ((i + 1) * 360) / petals
            ),
            colors[i === petals - 1 && petals % 3 === 1 ? 1 : i % 3],
          ]),
          inside
        );
      return (
        leaf(200, 200, -146, 180, 96, EMERALD) +
        leaf(200, 200, -30, 180, 96, EMERALD) +
        leaf(200, 200, 96, 166, 96, EMERALD) +
        ring(
          200,
          200,
          5,
          134,
          108,
          -90,
          CRIMSON,
          ring(
            206,
            196,
            4,
            98,
            80,
            -62,
            RED,
            ring(
              196,
              202,
              3,
              60,
              48,
              -110,
              PINK,
              glass(ellipse(198, 200, 25), CRIMSON[2], [
                ["M198 200L260 170V260H198Z", CRIMSON[0]],
              ])
            )
          )
        )
      );
    },
  });

  /* a dragonfly */
  cards.dragonfly = card({
    ground: UMBER[0],
    zones: diamonds(108, 146, UMBER, 200, 200),
    edge: ["rope", AQUA[0], GOLD[0], WHITE[0]],
    subject: () => {
      const PALE = ["#d6f2ee", "#f2f5d2", "#bfe4f6"];
      const wing = (y, deg, colors) => () =>
        at(
          212,
          y,
          deg,
          glass(ellipse(76, 0, 74, 28), colors[0], [
            ["M48 -40H100V40H48Z", colors[1]],
            ["M100 -40H170V40H100Z", colors[2]],
          ])
        );
      return rotate(
        -38,
        208,
        204,
        both(wing(134, -14, PALE)) +
          both(wing(162, 16, [PALE[2], PALE[0], PALE[1]])) +
          glass(
            ribbon(
              [
                [200, 170],
                [200, 356],
              ],
              (t) => 32 - 10 * t
            ),
            AQUA[0],
            [
              ["M0 206H400V242H0Z", COBALT[1]],
              ["M0 278H400V314H0Z", COBALT[1]],
              ["M0 314H400V400H0Z", AQUA[1]],
            ]
          ) +
          pane(ellipse(200, 146, 25, 36), EMERALD[0]) +
          pane(ellipse(200, 94, 27, 22), AQUA[2])
      );
    },
  });

  /* a blue and yellow parrot on a branch */
  cards.parrot = card({
    ground: CRIMSON[0],
    zones: rays(
      190,
      190,
      [-96, -58, -22, 14, 52, 92, 128, 168, 206, 240],
      [],
      CRIMSON
    ),
    edge: ["beads", YELLOW[0], COBALT[0], GREEN[0]],
    subject: () =>
      /* tail */
      glass(
        ribbon(
          [
            [226, 250],
            [262, 300],
            [282, 352],
          ],
          30
        ),
        AQUA[0],
        [[side(200, 316, 320, 290), AQUA[2]]]
      ) +
      glass(
        ribbon(
          [
            [246, 240],
            [296, 286],
            [328, 340],
          ],
          30
        ),
        COBALT[1],
        [[side(250, 310, 360, 272), COBALT[0]]]
      ) +
      /* branch */
      glass(
        ribbon(
          [
            [36, 296],
            [200, 282],
            [364, 262],
          ],
          24,
          { round: false }
        ),
        BROWN[0],
        [[side(120, 0, 110, 400), BROWN[2]]]
      ) +
      pane(ellipse(168, 282, 17, 13), SLATE[1]) +
      pane(ellipse(214, 278, 17, 13), SLATE[1]) +
      /* body: yellow in front, a blue wing behind */
      glass(
        sm([
          [118, 132],
          [110, 196],
          [136, 252],
          [186, 276],
          [240, 268],
          [270, 214],
          [252, 150],
          [204, 104],
        ]),
        GOLD[0],
        [
          [side(100, 200, 180, 190), YELLOW[0]],
          [
            beyond(
              [
                [172, 84],
                [176, 180],
                [228, 290],
              ],
              [420, 290],
              [420, 84]
            ),
            COBALT[0],
          ],
          [
            beyond(
              [
                [222, 100],
                [224, 190],
                [262, 280],
              ],
              [420, 280],
              [420, 100]
            ),
            AQUA[0],
          ],
          [side(170, 204, 300, 180), "none"],
        ]
      ) +
      /* beak and head */
      pane(
        sm([
          [126, 70, 1],
          [90, 84],
          [80, 122],
          [96, 150, 1],
          [112, 122],
          [130, 116, 1],
        ]),
        DARK
      ) +
      glass(ellipse(160, 100, 44, 42), COBALT[0], [
        [side(100, 96, 220, 60), COBALT[1]],
        [ellipse(140, 110, 26, 24), WHITE[0]],
      ]) +
      eye(142, 106, 6),
  });

  /* a snail */
  cards.snail = card({
    ground: GOLD[0],
    zones: arcs(228, 180, [140, 205, 280], GOLD, { step: 60, from: 30 }),
    edge: ["blocks", VIOLET[0], PINK[0], GREEN[0]],
    subject: () =>
      /* horns */
      lead("M92 232L70 170") +
      lead("M112 226L116 164") +
      pane(ellipse(68, 162, 13), CREAM[1]) +
      pane(ellipse(116, 154, 13), CREAM[1]) +
      /* body */
      glass(
        sm([
          [56, 262],
          [72, 226],
          [110, 220],
          [136, 256],
          [180, 290],
          [270, 296],
          [350, 318, 1],
          [356, 336, 1],
          [120, 338],
          [66, 312],
        ]),
        CREAM[0],
        [
          [side(140, 0, 130, 400), CREAM[1]],
          [side(246, 400, 256, 0), CREAM[2]],
        ]
      ) +
      eye(82, 250, 5) +
      /* shell */
      glass(
        ellipse(228, 184, 106),
        VIOLET[0],
        range(6, (i) => [
          sector(228, 184, i * 60 + 20, i * 60 + 80),
          [VIOLET[0], PLUM[1], VIOLET[1]][i % 3],
        ]),
        glass(
          ellipse(220, 192, 66),
          PINK[0],
          range(4, (i) => [
            sector(220, 192, i * 90 + 50, i * 90 + 140),
            [PINK[0], LILAC[0], PINK[1], LILAC[2]][i],
          ]),
          pane(ellipse(214, 198, 28), VIOLET[2])
        )
      ),
  });

  return {
    name: "glass",
    cards: Object.fromEntries(
      Object.entries(cards).map(([name, draw]) => [name, draw()])
    ),
  };
};
