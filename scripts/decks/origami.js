/* The "origami" deck: folded paper models seen from above on a table. Every
   model is a stack of flat facets in a few tints of one paper colour, with
   pale creases, the white back of the sheet showing here and there and a
   sharp shadow underneath. Each card has its own table colour, printed with
   a quiet traditional paper pattern. */
module.exports = (kit) => {
  const { shade } = kit;
  const TAU = Math.PI * 2;

  const n = (v) => +v.toFixed(1);
  const range = (count, make) =>
    Array.from({ length: count }, (_, i) => make(i));
  const channels = (hex) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const from = channels(a);
    const to = channels(b);
    return (
      "#" +
      from
        .map((v, i) =>
          Math.round(v * (1 - t) + to[i] * t)
            .toString(16)
            .padStart(2, "0")
        )
        .join("")
    );
  };
  const light = (hex) => {
    const [r, g, b] = channels(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  };

  /* the same card always gets the same scatter */
  const random = (seed) => {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- the table: printed paper patterns ---------- */

  const stroked = (d, tone, width = 2) =>
    `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const filled = (d, tone) => `<path d="${d}" fill="${tone}"/>`;
  const closed = (points) =>
    "M" + points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L") + "Z";
  const open = (points) =>
    "M" + points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L");
  const ringPath = (cx, cy, r) =>
    `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(
      r
    )} 0 1 0 ${n(-2 * r)} 0Z`;

  const patterns = {
    /* hemp leaf: a net of triangles, each with spokes to its middle */
    asanoha: (tone, bg, s = 60) => {
      const h = (s * Math.sqrt(3)) / 2;
      let d = "";
      for (let j = -1; j * h < 400; j++) {
        const y = j * h;
        for (let i = -1; i * s < 460; i++) {
          const x = i * s - (j & 1 ? s / 2 : 0);
          const a = [x, y + h];
          const b = [x + s, y + h];
          const c = [x + s / 2, y];
          const e = [x + (3 * s) / 2, y];
          const g = [x + s / 2, y + (h * 2) / 3];
          const k = [x + s, y + h / 3];
          d +=
            open([a, b, c, a]) +
            open([c, e]) +
            open([a, g, b]) +
            open([g, c, k, e]) +
            open([k, b]);
        }
      }
      return stroked(d, tone, 1.8);
    },
    /* scales: rows of triangles */
    uroko: (tone, bg, s = 46) => {
      const h = s * 0.86;
      let d = "";
      for (let j = -1; j * h < 400; j++)
        for (let i = -1; i * s < 440; i++) {
          const x = i * s - (j & 1 ? s / 2 : 0);
          d += closed([
            [x, j * h + h],
            [x + s, j * h + h],
            [x + s / 2, j * h],
          ]);
        }
      return filled(d, tone);
    },
    /* woven bamboo: lines in three directions */
    kagome: (tone, bg, s = 46) => {
      const h = (s * Math.sqrt(3)) / 2;
      let d = "";
      for (let j = 0; j * h < 400; j++) d += `M0 ${n(j * h + 8)}H400`;
      for (let i = -10; i < 20; i++) {
        const x = i * s + 12;
        d += `M${n(x)} 0L${n(x + 400 / Math.sqrt(3))} 400`;
        d += `M${n(x)} 0L${n(x - 400 / Math.sqrt(3))} 400`;
      }
      return stroked(d, tone, 3);
    },
    /* mountain lines */
    zigzag: (tone, bg, w = 40, rise = 16, gap = 30) => {
      let d = "";
      for (let y = -rise; y < 420; y += gap)
        d += open(
          range(Math.ceil(400 / (w / 2)) + 2, (i) => [
            i * (w / 2) - 10,
            y + (i & 1 ? rise : 0),
          ])
        );
      return stroked(d, tone, 5);
    },
    /* bean dots */
    dots: (tone, bg, s = 40, r = 7) => {
      let d = "";
      for (let j = 0; j * (s / 2) < 420; j++)
        for (let i = -1; i * s < 420; i++)
          d += ringPath(i * s + (j & 1 ? s / 2 : 0) + 8, j * (s / 2) + 6, r);
      return filled(d, tone);
    },
    /* three bars lying, three bars standing */
    sankuzushi: (tone, bg, s = 50) => {
      let d = "";
      const bar = s / 6;
      for (let j = 0; j * s < 400; j++)
        for (let i = 0; i * s < 400; i++)
          for (let k = 0; k < 3; k++) {
            const at = bar / 2 + k * bar * 2;
            d +=
              (i + j) & 1
                ? `M${i * s + 3} ${n(j * s + at)}h${s - 6}v${n(bar)}h${-(s - 6)}Z`
                : `M${n(i * s + at)} ${j * s + 3}v${s - 6}h${n(bar)}v${-(s - 6)}Z`;
          }
      return filled(d, tone);
    },
    /* rising steam: wavy lines that swell and pinch; lying down they are
       water */
    tatewaku: (tone, bg, w = 44, lying = false) => {
      let d = "";
      for (let i = -1; i * w < 440; i++)
        d += open(
          range(42, (k) => {
            const along = k * 10;
            const across =
              i * w +
              (i & 1 ? -1 : 1) * Math.sin((along / 100) * TAU) * (w * 0.26);
            return lying ? [along, across] : [across, along];
          })
        );
      return stroked(d, tone, 3);
    },
    /* fawn spots: little squares on their corner */
    kanoko: (tone, bg, s = 34) => {
      let d = "";
      const r = s * 0.3;
      for (let j = -1; j * (s / 2) < 420; j++)
        for (let i = -1; i * s < 420; i++) {
          const x = i * s + (j & 1 ? s / 2 : 0) + 6;
          const y = j * (s / 2) + 4;
          d +=
            closed([
              [x, y - r],
              [x + r, y],
              [x, y + r],
              [x - r, y],
            ]) + ringPath(x, y, r * 0.3);
        }
      return `<path d="${d}" fill="${tone}" fill-rule="evenodd"/>`;
    },
    /* waves: fans of arcs, each row half hidden by the next */
    seigaiha: (tone, bg, r = 40) => {
      let out = "";
      for (let j = -1; (j * r) / 2 < 400 + r; j++) {
        let rings = "";
        let discs = "";
        for (let i = -1; i * 2 * r < 400 + 2 * r; i++) {
          const x = i * 2 * r + (j & 1 ? r : 0);
          const y = (j * r) / 2;
          discs += ringPath(x, y, r);
          rings +=
            ringPath(x, y, r - 1) +
            ringPath(x, y, r * 0.66) +
            ringPath(x, y, r * 0.33);
        }
        out += filled(discs, bg) + stroked(rings, tone, 2);
      }
      return out;
    },
    /* seven treasures: rings that overlap by a quarter */
    shippo: (tone, bg, s = 50) => {
      let d = "";
      for (let j = -1; j * s < 400 + s; j++)
        for (let i = -1; i * s < 400 + s; i++)
          d += ringPath(i * s + 10, j * s + 10, s / Math.SQRT2);
      return stroked(d, tone, 2.2);
    },
    /* tortoise shell: a honeycomb */
    kikko: (tone, bg, s = 26) => {
      let d = "";
      const w = s * Math.sqrt(3);
      for (let j = -1; j * 1.5 * s < 400 + s; j++)
        for (let i = -1; i * w < 400 + w; i++) {
          const cx = i * w + (j & 1 ? w / 2 : 0);
          const cy = j * 1.5 * s;
          d += open(
            range(4, (k) => {
              const a = -TAU / 4 + (k * TAU) / 6;
              return [cx + Math.cos(a) * s, cy + Math.sin(a) * s];
            })
          );
        }
      return stroked(d, tone, 2.4);
    },
    /* arrow feathers */
    yagasuri: (tone, bg, w = 44, h = 34) => {
      let d = "";
      for (let i = -1; i * w < 400; i++) {
        const x = i * w + 10;
        const k = ((i & 1 ? 1 : -1) * w) / 2;
        for (let j = -2; j * h * 2 < 440; j++) {
          const y = j * h * 2;
          d += closed([
            [x, y],
            [x + w / 2, y + k],
            [x + w, y],
            [x + w, y + h],
            [x + w / 2, y + k + h],
            [x, y + h],
          ]);
        }
      }
      return filled(d, tone);
    },
    stripes: (tone, bg, w = 18, angle = 45) => {
      let d = "";
      for (let x = -220; x < 620; x += w * 2) d += `M${x} -220h${w}v840h${-w}Z`;
      return `<path d="${d}" fill="${tone}" transform="rotate(${angle} 200 200)"/>`;
    },
    /* checks */
    ichimatsu: (tone, bg, s = 40) => {
      let d = "";
      for (let j = 0; j * s < 400; j++)
        for (let i = 0; i * s < 400; i++)
          if ((i + j) & 1) d += `M${i * s} ${j * s}h${s}v${s}h${-s}Z`;
      return filled(d, tone);
    },
    /* a lattice of fat and thin lines */
    koushi: (tone, bg, s = 66) => {
      let fat = "";
      let thin = "";
      for (let v = 34; v < 400; v += s) {
        fat += `M${v} 0V400M0 ${v}H400`;
        thin += `M${v + s / 2 - 5} 0V400M${v + s / 2 + 5} 0V400M0 ${v + s / 2 - 5}H400M0 ${v + s / 2 + 5}H400`;
      }
      return stroked(fat, tone, 9) + stroked(thin, tone, 2);
    },
    /* diamonds */
    hishi: (tone, bg, w = 40, h = 60) => {
      let d = "";
      for (let i = -12; i < 24; i++) {
        const x = i * w;
        d += `M${x} 0L${n(x + (400 * w) / h)} 400M${x} 0L${n(x - (400 * w) / h)} 400`;
      }
      return stroked(d, tone, 2.4);
    },
    /* hailstones: big and small dots, strewn */
    arare: (tone, bg, seed = 5, count = 90) => {
      const next = random(seed);
      let d = "";
      for (let i = 0; i < count; i++)
        d += ringPath(next() * 400, next() * 400, 2.5 + next() * next() * 9);
      return filled(d, tone);
    },
  };

  const frame = (color) =>
    `<rect x="13" y="13" width="374" height="374" rx="20" fill="none" stroke="${color}" stroke-width="2.5"/>`;

  /* ---------- folding ---------- */

  /*
   * A model is a list of facets from the bottom layer to the top one. A facet
   * is [tint, x, y, x, y, ...]: tint 0 is the paper where it faces the light,
   * 1 the paper itself, 2 and 3 where it turns away; "w" is the back of the
   * sheet and "x" the back in shade.
   */
  const points = (flat) =>
    range(flat.length / 2, (i) => [flat[i * 2], flat[i * 2 + 1]]);
  const facet = ([tint, ...flat]) => ({ tint, pts: points(flat) });

  /* the right half of a model whose left half is given: one step darker */
  const DARKER = { 0: 1, 1: 2, 2: 3, 3: 3, w: "x", x: "x" };
  const flip = (facets, tints = DARKER, axis = 200) =>
    facets.map(([tint, ...flat]) => [
      tints[tint] ?? tint,
      ...flat.map((v, i) => (i & 1 ? v : 2 * axis - v)),
    ]);
  const both = (facets, tints) => [...facets, ...flip(facets, tints)];

  /* which tint a facet gets that faces the given direction (the light comes
     from the top left) */
  const lit = (dx, dy, base = 0) => {
    const length = Math.hypot(dx, dy) || 1;
    const facing = (-dx - dy) / length / Math.SQRT2;
    const step = facing > 0.6 ? 0 : facing > 0 ? 1 : facing > -0.6 ? 2 : 3;
    return Math.min(3, step + base);
  };

  const place = ([x, y], { turn = 0, scale = 1, dx = 0, dy = 0 }) => {
    const a = (turn / 360) * TAU;
    const px = (x - 200) * scale;
    const py = (y - 200) * scale;
    return [
      200 + px * Math.cos(a) - py * Math.sin(a) + dx,
      200 + px * Math.sin(a) + py * Math.cos(a) + dy,
    ];
  };

  const BACK = ["#fdfaf3", "#ddd6c7"];

  const fold = ({
    paper,
    tints,
    back = BACK,
    crease,
    facets,
    lines = [],
    dots = [],
    eye,
    ...where
  }) => {
    const colors = tints || [
      shade(paper, 0.4),
      paper,
      shade(paper, -0.18),
      shade(paper, -0.36),
    ];
    const fill = {
      0: colors[0],
      1: colors[1],
      2: colors[2],
      3: colors[3],
      w: back[0],
      x: back[1],
    };
    const pale = crease || shade(colors[1], 0.66);
    const backCrease = mix(back[1], back[0], 0.2);
    const all = facets.map(facet).map(({ tint, pts }) => ({
      tint,
      d: closed(pts.map((p) => place(p, where))),
    }));
    return {
      outline: all.map(({ d }) => d).join(""),
      body:
        all
          .map(
            ({ tint, d }) =>
              `<path d="${d}" fill="${fill[tint]}" stroke="${
                tint === "w" || tint === "x" ? backCrease : pale
              }" stroke-width="1.6" stroke-linejoin="round"/>`
          )
          .join("") +
        (lines.length
          ? stroked(
              lines
                .map((flat) => open(points(flat).map((p) => place(p, where))))
                .join(""),
              pale,
              1.6
            )
          : "") +
        dots
          .map(([x, y, r = 4.5]) => {
            const [cx, cy] = place([x, y], where);
            return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="${
              eye || shade(colors[3], -0.55)
            }"/>`;
          })
          .join(""),
    };
  };

  /* a card: the printed table, a frame, the shadow and the model */
  const card = (
    bg,
    [pattern, ...settings],
    model,
    { tone, lift = [8, 10] } = {}
  ) => {
    const dark = light(bg) < 0.5;
    const print =
      tone || (dark ? mix(bg, "#ffffff", 0.1) : mix(bg, "#000000", 0.08));
    const { outline, body } = fold(model);
    const shadow = mix(bg, "#000000", dark ? 0.45 : 0.3);
    return (
      `<rect width="400" height="400" fill="${bg}"/>` +
      patterns[pattern](print, bg, ...settings) +
      frame(dark ? mix(bg, "#ffffff", 0.4) : mix(bg, "#000000", 0.22)) +
      `<path d="${outline}" transform="translate(${lift[0]} ${lift[1]})" fill="${shadow}" stroke="${shadow}" stroke-width="1.6" stroke-linejoin="round"/>` +
      body
    );
  };

  const WHITE = ["#ffffff", "#e9ebf6", "#c9cee4", "#a7aecb"];
  const BLACK = ["#5d5f73", "#3b3c4b", "#292a35", "#1a1b23"];

  /* ---------- the models ---------- */

  const crane = () =>
    card("#2a2e78", ["asanoha", 60], {
      tints: WHITE,
      crease: "#ffffff",
      back: ["#e8413c", "#b92c2c"],
      scale: 1.06,
      dx: 6,
      dy: 2,
      facets: [
        /* far wing */
        [2, 205, 215, 268, 72, 288, 262],
        /* tail */
        [1, 222, 240, 352, 116, 242, 257],
        [3, 242, 257, 352, 116, 262, 274],
        /* neck and head */
        [0, 140, 272, 70, 112, 159, 256],
        [2, 159, 256, 70, 112, 178, 240],
        [1, 70, 112, 30, 150, 86, 140],
        ["w", 70, 112, 57, 124, 78, 127],
        /* body */
        [1, 140, 272, 200, 273, 200, 318],
        [3, 200, 273, 262, 274, 200, 318],
        /* near wing */
        [0, 140, 272, 182, 52, 205, 273],
        [1, 205, 273, 182, 52, 262, 274],
        [2, 160, 273, 200, 236, 240, 274],
      ],
    });

  const fox = () =>
    card("#148783", ["uroko", 46], {
      paper: "#f37a2b",
      scale: 1.06,
      dx: -6,
      dy: -4,
      facets: [
        /* tail */
        [2, 240, 322, 322, 322, 362, 215, 352, 185, 302, 195, 290, 225],
        ["w", 330, 118, 352, 185, 302, 195],
        /* far ear */
        [3, 205, 103, 232, 44, 246, 118],
        /* body, chest, haunch */
        [1, 128, 322, 262, 322, 228, 150, 185, 165],
        ["w", 128, 322, 185, 165, 205, 235, 172, 322],
        [2, 205, 322, 262, 322, 250, 240, 215, 262],
        /* head */
        ["w", 88, 182, 190, 150, 240, 115, 222, 180, 165, 200],
        [0, 240, 115, 165, 92, 88, 182, 190, 150],
        [1, 165, 92, 172, 36, 208, 104],
        [3, 88, 182, 104, 172, 106, 186],
      ],
      dots: [[160, 140, 5]],
    });

  const frog = () => {
    const half = [
      /* front leg */
      [2, 128, 145, 138, 190, 58, 212],
      [1, 56, 214, 98, 186, 54, 96, 26, 118],
      /* hind leg */
      [1, 160, 250, 152, 302, 40, 238, 52, 222],
      [3, 40, 238, 62, 228, 134, 330, 112, 342],
      [0, 128, 334, 24, 358, 98, 308],
      /* body */
      [1, 122, 150, 200, 150, 200, 300, 152, 300],
      [0, 200, 56, 122, 150, 200, 150],
      [3, 134, 222, 200, 222, 200, 246, 140, 246],
      [2, 152, 300, 200, 300, 200, 330],
    ];
    return card("#6d2462", ["kagome", 46], {
      paper: "#6ecb3c",
      facets: both(half),
      dots: [
        [172, 118, 6],
        [228, 118, 6],
      ],
    });
  };

  const sailboat = () =>
    card("#2aaec4", ["zigzag"], {
      paper: "#ffcf33",
      scale: 1.08,
      dy: 4,
      facets: [
        ["w", 190, 50, 190, 246, 62, 246],
        ["x", 206, 112, 206, 246, 318, 246],
        [1, 122, 246, 278, 246, 285, 320, 115, 320],
        [0, 42, 246, 122, 246, 115, 320],
        [2, 278, 246, 358, 246, 285, 320],
        [3, 62, 246, 338, 246, 330, 262, 70, 262],
      ],
      lines: [[190, 50, 128, 246]],
    });

  const butterfly = () => {
    const half = [
      /* hind wing */
      [2, 194, 205, 100, 218, 62, 262, 92, 335],
      [3, 194, 205, 92, 335, 172, 298],
      /* fore wing */
      [1, 194, 165, 36, 150, 100, 218, 194, 205],
      [0, 194, 165, 60, 55, 36, 150],
      ["w", 194, 165, 60, 55, 84, 96, 194, 184],
      /* feeler */
      [3, 198, 150, 168, 88, 195, 162],
    ];
    return card("#cfe8a0", ["dots", 40, 7], {
      paper: "#8a4bd6",
      facets: [
        ...both(half),
        [1, 200, 140, 190, 205, 200, 312],
        [3, 200, 140, 210, 205, 200, 312],
      ],
    });
  };

  const elephant = () =>
    card("#e9792b", ["sankuzushi", 50], {
      paper: "#9ab0c6",
      dx: 4,
      facets: [
        /* far legs */
        [3, 178, 235, 215, 235, 212, 312, 178, 312],
        [3, 245, 235, 290, 235, 290, 312, 250, 312],
        /* tail */
        [3, 350, 152, 370, 228, 357, 230],
        /* body */
        [1, 118, 116, 300, 100, 290, 238, 140, 238],
        [2, 300, 100, 352, 150, 345, 238, 290, 238],
        /* near legs */
        [1, 128, 238, 180, 238, 176, 322, 132, 322],
        [2, 288, 238, 345, 238, 342, 322, 292, 322],
        /* head and trunk */
        [1, 68, 138, 104, 90, 160, 92, 182, 150, 150, 216, 106, 206],
        [1, 68, 138, 106, 206, 92, 262, 44, 244],
        [2, 44, 244, 92, 262, 82, 316, 40, 306],
        [0, 40, 306, 82, 316, 22, 334],
        ["w", 104, 200, 56, 238, 118, 218],
        /* ear */
        [0, 140, 98, 224, 110, 236, 188, 192, 244, 150, 202],
        [1, 224, 110, 236, 188, 192, 244],
      ],
      lines: [
        [132, 306, 176, 306],
        [292, 306, 342, 306],
      ],
      dots: [[104, 140, 5]],
    });

  const whale = () =>
    card("#a9e0d4", ["tatewaku", 44, true], {
      paper: "#23508e",
      dx: -18,
      dy: 8,
      facets: [
        /* tail */
        [2, 286, 150, 330, 186, 358, 132, 340, 118],
        [1, 350, 126, 338, 98, 292, 72, 320, 120],
        [3, 350, 126, 362, 98, 392, 64, 378, 118],
        /* belly and back */
        ["w", 46, 206, 330, 186, 258, 276, 108, 282, 58, 250],
        [1, 46, 206, 46, 156, 98, 106, 250, 100, 330, 186],
        [0, 98, 106, 250, 100, 218, 124, 116, 130],
        [2, 152, 230, 214, 226, 200, 302],
      ],
      lines: [
        [62, 224, 190, 262],
        [70, 244, 168, 272],
      ],
      dots: [[94, 180, 5.5]],
    });

  const rabbit = () =>
    card("#1e6a47", ["tatewaku", 44], {
      paper: "#f8aec6",
      dy: 6,
      facets: [
        [3, 142, 160, 215, 52, 172, 172],
        ["w", 336, 226, 366, 202, 362, 256],
        [
          1, 118, 235, 165, 165, 262, 142, 322, 178, 342, 240, 325, 308, 135,
          308,
        ],
        [0, 165, 165, 262, 142, 232, 240, 150, 238],
        [2, 232, 240, 276, 194, 324, 212, 338, 262, 324, 308, 240, 308],
        [0, 240, 308, 324, 308, 210, 326],
        [2, 135, 308, 150, 245, 184, 308],
        [0, 52, 224, 108, 165, 165, 165, 150, 238, 92, 264],
        [1, 112, 168, 168, 42, 152, 172],
        ["w", 125, 160, 165, 62, 146, 165],
        [3, 52, 224, 64, 217, 64, 232],
      ],
      dots: [[105, 200, 5]],
    });

  const swan = () =>
    card("#b4243a", ["seigaiha", 44], {
      tints: WHITE,
      crease: "#ffffff",
      back: ["#f7a72c", "#d98a1c"],
      dx: -4,
      dy: 6,
      facets: [
        /* body */
        [3, 112, 258, 215, 322, 356, 200],
        [1, 112, 258, 356, 200, 250, 190, 150, 230],
        /* wing: three pleats */
        [2, 160, 252, 306, 190, 348, 190, 250, 232],
        [1, 160, 252, 268, 156, 314, 142, 306, 190],
        [0, 160, 252, 262, 98, 268, 156],
        /* neck and head */
        [0, 106, 262, 148, 56, 138, 250],
        [2, 138, 250, 148, 56, 164, 238],
        [1, 148, 56, 74, 110, 146, 102],
        ["w", 74, 110, 102, 90, 108, 107],
      ],
      dots: [[128, 84, 4]],
    });

  const koi = () =>
    card("#3d8fde", ["shippo", 50], {
      paper: "#ee4a2c",
      turn: -24,
      scale: 0.94,
      dx: -12,
      dy: 4,
      facets: [
        /* fins */
        [0, 112, 168, 150, 96, 176, 160],
        [3, 112, 232, 150, 304, 176, 240],
        [2, 236, 162, 268, 130, 262, 166],
        [3, 236, 238, 268, 270, 262, 234],
        /* tail: a pleated fan */
        [0, 296, 200, 374, 108, 384, 158],
        [2, 296, 200, 384, 158, 366, 200],
        [1, 296, 200, 366, 200, 384, 242],
        [3, 296, 200, 384, 242, 374, 292],
        /* body: the back of the sheet, with red folded over it */
        ["w", 40, 200, 118, 156, 300, 188, 300, 200],
        ["x", 40, 200, 300, 200, 300, 212, 118, 244],
        [1, 50, 200, 98, 173, 128, 200],
        [2, 50, 200, 128, 200, 98, 227],
        [1, 152, 160, 214, 172, 240, 200, 176, 200],
        [2, 176, 200, 240, 200, 222, 226, 164, 236],
        [2, 266, 183, 300, 188, 300, 212, 266, 217],
      ],
      dots: [
        [82, 180, 4.5],
        [82, 220, 4.5],
      ],
    });

  const penguin = () =>
    card("#c5c0f0", ["kikko", 26], {
      tints: BLACK,
      crease: "#9093a8",
      eye: "#ffffff",
      scale: 1.1,
      dx: -8,
      facets: [
        [2, 150, 318, 118, 340, 195, 328],
        [3, 232, 318, 215, 342, 290, 330],
        [1, 205, 60, 300, 318, 240, 318, 175, 120],
        ["w", 175, 120, 240, 318, 132, 318, 140, 210],
        [0, 215, 150, 262, 290, 205, 255],
        [2, 205, 60, 240, 110, 175, 140, 160, 105],
        [3, 162, 100, 100, 122, 172, 130],
      ],
      dots: [[190, 98, 4]],
    });

  const cat = () => {
    const half = [
      [1, 200, 205, 150, 205, 112, 335, 200, 335],
      [0, 200, 232, 176, 335, 200, 335],
      [1, 200, 112, 162, 112, 128, 58, 112, 160, 200, 222],
      ["w", 136, 84, 154, 114, 124, 128],
      ["w", 150, 150, 180, 158, 158, 168],
    ];
    return card("#d93a8a", ["ichimatsu", 40], {
      tints: BLACK,
      crease: "#9093a8",
      facets: [
        [2, 262, 300, 288, 335, 352, 318, 340, 290],
        [1, 340, 290, 352, 318, 372, 215, 352, 205],
        ...both(half),
      ],
    });
  };

  const plane = () =>
    card("#cfe3f2", ["stripes", 18, -45], {
      paper: "#f2542d",
      turn: -48,
      scale: 0.9,
      dx: -22,
      dy: 6,
      facets: [
        /* the keel, seen through the gap between the wings */
        ["w", 200, 60, 186, 306, 200, 336, 214, 306],
        /* left wing: the sheet and the corner folded over it */
        [3, 200, 30, 62, 338, 136, 318],
        [2, 200, 30, 136, 318, 190, 304],
        /* right wing */
        [1, 200, 30, 210, 304, 264, 318],
        [0, 200, 30, 264, 318, 338, 338],
      ],
      lines: [
        [200, 30, 100, 328],
        [200, 30, 300, 328],
      ],
    });

  const dino = () =>
    card("#e6cf9e", ["stripes", 26, 0], {
      paper: "#14717a",
      facets: [
        [3, 228, 222, 275, 232, 262, 300, 232, 292],
        [3, 232, 292, 262, 300, 255, 338, 205, 338],
        [1, 245, 148, 380, 240, 290, 205],
        [2, 290, 205, 380, 240, 268, 240],
        [1, 150, 118, 245, 148, 290, 205, 268, 240, 185, 250, 150, 190],
        [0, 150, 118, 190, 130, 185, 250, 150, 190],
        [2, 172, 128, 70, 148, 95, 165, 165, 165],
        [
          "w",
          62,
          128,
          72,
          140,
          82,
          128,
          92,
          140,
          102,
          128,
          112,
          140,
          122,
          128,
          132,
          140,
          142,
          128,
        ],
        [0, 52, 95, 120, 62, 172, 82, 180, 128, 60, 128],
        [0, 185, 190, 250, 205, 238, 285, 195, 275],
        [1, 195, 275, 238, 285, 240, 322, 212, 318],
        [2, 212, 318, 240, 322, 242, 340, 160, 340],
        [3, 160, 195, 122, 222, 150, 212],
      ],
      dots: [[120, 92, 5]],
    });

  const turned = (flat, quarter) =>
    flat.map((v, i) => {
      const x = flat[i & 1 ? i - 1 : i] - 200;
      const y = flat[i & 1 ? i : i + 1] - 200;
      const a = (quarter * TAU) / 4;
      return i & 1
        ? 200 + x * Math.sin(a) + y * Math.cos(a)
        : 200 + x * Math.cos(a) - y * Math.sin(a);
    });

  const pinwheel = () =>
    card("#f4c531", ["koushi", 66], {
      paper: "#2e55cc",
      turn: 14,
      scale: 0.94,
      facets: [
        ...range(4, (k) => [
          [[1, 2, 3, 1][k], ...turned([200, 118, 282, 118, 282, 36], k)],
          [
            k === 1 || k === 2 ? "x" : "w",
            ...turned([200, 200, 200, 118, 282, 118], k),
          ],
          [[2, 3, 3, 2][k], ...turned([200, 200, 282, 118, 282, 200], k)],
        ]).flat(),
        [3, 200, 186, 214, 200, 200, 214, 186, 200],
      ],
    });

  const lotus = () => {
    const petal = (angle, from, to, wide, base) => {
      const at = (r, off = 0) => [
        200 + Math.cos(angle) * r - Math.sin(angle) * off,
        200 + Math.sin(angle) * r + Math.cos(angle) * off,
      ];
      const mid = from + (to - from) * 0.5;
      const shady = (dx, dy) => base + (dx + dy > 0.01 ? 1 : 0);
      return [
        [
          shady(Math.sin(angle), -Math.cos(angle)),
          ...at(from),
          ...at(mid, -wide),
          ...at(to),
        ],
        [
          shady(-Math.sin(angle), Math.cos(angle)),
          ...at(from),
          ...at(mid, wide),
          ...at(to),
        ],
      ];
    };
    const circle = (count, start, ...rest) =>
      range(count, (i) => petal(start + (i / count) * TAU, ...rest)).flat();
    return card("#131c3b", ["shippo", 50], {
      paper: "#f0619f",
      facets: [
        ...circle(8, TAU / 16, 30, 176, 44, 2),
        ...circle(8, 0, 10, 134, 38, 1),
        ...circle(8, TAU / 16, 0, 84, 25, 0),
        ["w", 200, 182, 218, 200, 200, 218, 182, 200],
      ],
    });
  };

  const owl = () => {
    const half = [
      [3, 176, 328, 160, 350, 196, 344],
      [1, 200, 180, 150, 175, 160, 305, 200, 338],
      [2, 105, 170, 150, 175, 166, 308, 138, 300],
      [1, 200, 92, 152, 98, 115, 55, 105, 170, 200, 195],
      ["w", 200, 122, 160, 112, 128, 150, 165, 186, 200, 168],
      [3, 200, 150, 187, 166, 200, 196],
    ];
    return card("#322c2c", ["hishi", 40, 60], {
      paper: "#c88a4a",
      facets: both(half),
      lines: [
        [160, 220, 180, 232, 200, 220, 220, 232, 240, 220],
        [164, 250, 182, 262, 200, 250, 218, 262, 236, 250],
        [168, 280, 184, 292, 200, 280, 216, 292, 232, 280],
      ],
      dots: [
        [163, 150, 9],
        [237, 150, 9],
      ],
    });
  };

  const heart = () => {
    const half = [
      [1, 60, 192, 200, 192, 200, 336],
      [0, 200, 126, 160, 80, 102, 80, 60, 124, 60, 192, 200, 192],
      /* the flap that locks the fold */
      [2, 200, 192, 132, 192, 200, 262],
      ["w", 200, 126, 170, 160, 200, 192],
    ];
    return card("#f9cfd6", ["kanoko", 34], {
      paper: "#e3263a",
      facets: both(half),
      lines: [[102, 80, 200, 192, 298, 80]],
    });
  };

  const helmet = () => {
    const half = [
      [2, 200, 92, 72, 240, 200, 240],
      [0, 200, 240, 135, 180, 70, 55, 165, 150],
      [1, 200, 240, 165, 150, 200, 165],
      [0, 60, 240, 200, 240, 200, 290, 100, 290],
      ["w", 76, 240, 200, 240, 200, 256, 88, 256],
      [3, 100, 290, 200, 290, 200, 330],
    ];
    return card("#47287a", ["yagasuri", 44, 34], {
      paper: "#eab52e",
      facets: both(half),
    });
  };

  const turtle = () => {
    const outer = [200, 95, 290, 145, 290, 265, 200, 315, 110, 265, 110, 145];
    const inner = [200, 150, 245, 175, 245, 235, 200, 260, 155, 235, 155, 175];
    const side = (i) => {
      const j = (i + 1) % 6;
      return [
        outer[i * 2],
        outer[i * 2 + 1],
        outer[j * 2],
        outer[j * 2 + 1],
        inner[j * 2],
        inner[j * 2 + 1],
        inner[i * 2],
        inner[i * 2 + 1],
      ];
    };
    const limbs = [
      [1, 138, 116, 66, 70, 20, 164, 76, 132, 108, 162],
      [2, 124, 258, 70, 298, 90, 336, 146, 296],
      [1, 200, 22, 168, 62, 180, 108, 200, 108],
      [1, 188, 308, 200, 358, 200, 308],
    ];
    return card("#f6876a", ["kikko", 30], {
      paper: "#2fa36b",
      turn: 18,
      scale: 0.96,
      dy: 6,
      facets: [
        ...both(limbs),
        ...[1, 2, 3, 3, 2, 0].map((tint, i) => [tint, ...side(i)]),
        [1, ...inner],
      ],
      dots: [
        [188, 62, 3.5],
        [212, 62, 3.5],
      ],
    });
  };

  const snail = () => {
    /* the shell is one band wound two and a half times round, in eighths */
    const at = (k) => {
      const a = TAU * (0.36 + k / 8);
      const r = 118 * Math.pow(0.62, k / 8);
      return [232 + Math.cos(a) * r, 186 + Math.sin(a) * r];
    };
    const shell = range(16, (k) => {
      const [x, y] = at(k + 0.5);
      return [
        lit(x - 232, y - 186),
        ...at(k),
        ...at(k + 1),
        ...at(k + 9),
        ...at(k + 8),
      ];
    });
    return card("#4c9a3e", ["hishi", 34, 34], {
      paper: "#f7d24a",
      dy: 6,
      facets: [
        [1, 64, 204, 36, 128, 82, 206],
        [2, 90, 208, 108, 130, 108, 216],
        [1, 28, 318, 66, 270, 300, 262, 378, 318],
        [3, 28, 318, 378, 318, 336, 332, 54, 332],
        [0, 48, 296, 58, 200, 112, 214, 140, 268, 84, 300],
        ...shell,
        ["w", ...range(8, (k) => at(k + 16)).flat()],
      ],
      lines: [[66, 290, 320, 284]],
      dots: [[82, 236, 4]],
    });
  };

  const cards = {
    crane: crane(),
    fox: fox(),
    sailboat: sailboat(),
    frog: frog(),
    butterfly: butterfly(),
    elephant: elephant(),
    whale: whale(),
    rabbit: rabbit(),
    swan: swan(),
    koi: koi(),
    penguin: penguin(),
    cat: cat(),
    plane: plane(),
    dino: dino(),
    pinwheel: pinwheel(),
    lotus: lotus(),
    owl: owl(),
    heart: heart(),
    helmet: helmet(),
    turtle: turtle(),
    snail: snail(),
  };

  return { name: "origami", cards };
};
