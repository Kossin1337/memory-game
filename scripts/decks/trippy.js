/* The "trippy" deck: psychedelic op-art patterns and poster icons, all drawn
 * procedurally. One motif and one palette per card, so pairs stay tellable. */
module.exports = (kit) => {
  const { INK, star } = kit;
  const TAU = Math.PI * 2;

  /* ---------- small drawing helpers ---------- */

  /* short numbers keep the SVG small */
  const n = (v) => +v.toFixed(1);
  const bg = (fill) => `<rect width="400" height="400" fill="${fill}"/>`;
  const poly = (points) =>
    "M" + points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L") + "Z";
  const fill = (d, color, extra = "") =>
    `<path d="${d}" fill="${color}" ${extra}/>`;
  const stroke = (d, color, width, extra = "") =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
  const disc = (cx, cy, r, color, extra = "") =>
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${color}" ${extra}/>`;
  const range = (count, make) =>
    Array.from({ length: count }, (_, i) => make(i));

  /* blend two hex colours, t = 0 gives a and t = 1 gives b */
  const mix = (a, b, t) =>
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i, i + 2), 16) * (1 - t) +
            parseInt(b.slice(i, i + 2), 16) * t
        )
          .toString(16)
          .padStart(2, "0")
      )
      .join("");

  /* a wedge from the centre between angles a and b; bend(t) turns it on its
   * way out (t runs from 0 to 1), into a blade or a wobbly ray */
  const wedge = (cx, cy, a, b, radius, bend) => {
    const steps = bend ? 40 : 1;
    const edge = (angle, back) =>
      range(steps + 1, (i) => {
        const t = (back ? steps - i : i) / steps;
        const turned = angle + (bend ? bend(t) : 0);
        return [
          cx + Math.cos(turned) * radius * t,
          cy + Math.sin(turned) * radius * t,
        ];
      });
    return poly([...edge(a), ...edge(b, true)]);
  };

  /* every other wedge of a full turn, as one path */
  const rays = (cx, cy, count, color, { bend, start = 0, radius = 420 } = {}) =>
    fill(
      range(count, (i) => {
        const a = start + (i / count) * TAU;
        return wedge(cx, cy, a, a + TAU / count / 2, radius, bend);
      }).join(""),
      color
    );

  /* a closed curve whose radius depends on the angle */
  const polar = (cx, cy, radius, samples = 120) =>
    poly(
      range(samples, (i) => {
        const a = (i / samples) * TAU;
        return [cx + Math.cos(a) * radius(a), cy + Math.sin(a) * radius(a)];
      })
    );

  /* a regular polygon, first corner at angle start */
  const regular = (cx, cy, r, sides, start = -Math.PI / 2) =>
    poly(
      range(sides, (i) => {
        const a = start + (i / sides) * TAU;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      })
    );

  /* the area under a line y = f(x), down to the bottom of the card */
  const below = (f, step = 10) =>
    "M0 400L" +
    range(400 / step + 1, (i) => `${i * step} ${n(f(i * step))}`).join("L") +
    "L400 400Z";

  /* melts whatever it is applied to into one gooey shape */
  const gooFilter = (id, blur = 10) =>
    `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400" color-interpolation-filters="sRGB">` +
    `<feGaussianBlur stdDeviation="${blur}"/>` +
    `<feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 30 -13"/></filter>`;

  /* goo is made of circles [x, y, r] and round lines [x1, y1, x2, y2, width] */
  const goo = (id, parts, color, grow = 0) =>
    `<g filter="url(#${id})">` +
    parts
      .map((p) =>
        p.length === 3
          ? disc(p[0], p[1], p[2] + grow, color)
          : stroke(`M${p[0]} ${p[1]}L${p[2]} ${p[3]}`, color, p[4] + grow * 2)
      )
      .join("") +
    `</g>`;

  /* an almond eye: outline, white, ringed iris clipped to the lids, pupil */
  const almondEye = (id, cx, cy, w, h, irisR, irisColors, outline = 9) => {
    const lids = `M${cx - w} ${cy}Q${cx} ${cy - h * 2} ${cx + w} ${cy}Q${cx} ${cy + h * 2} ${cx - w} ${cy}Z`;
    return (
      `<clipPath id="${id}"><path d="${lids}"/></clipPath>` +
      fill(lids, "#ffffff") +
      `<g clip-path="url(#${id})">` +
      irisColors
        .map((color, i) =>
          disc(cx, cy, irisR * (1 - i / (irisColors.length + 0.6)), color)
        )
        .join("") +
      disc(cx, cy, irisR * 0.32, INK) +
      disc(cx - irisR * 0.3, cy - irisR * 0.34, irisR * 0.14, "#ffffff") +
      `</g>` +
      stroke(lids, INK, outline)
    );
  };

  /* ---------- pure patterns ---------- */

  /* one fat hypnotic spiral arm that widens on its way out */
  const spiral = () => {
    const r = (angle) => 6.5 * Math.pow(angle, 1.25);
    const steps = 300;
    const turns = 3.9;
    const at = (i, offset) => {
      const a = (i / steps) * turns * TAU;
      return [
        200 + Math.cos(a) * r(a + offset),
        200 + Math.sin(a) * r(a + offset),
      ];
    };
    const arm = poly([
      ...range(steps + 1, (i) => at(i, 0)),
      ...range(steps + 1, (i) => at(steps - i, Math.PI)),
    ]);
    return (
      `<defs><radialGradient id="g" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#ff0033"/><stop offset="1" stop-color="#b3001f"/></radialGradient></defs>` +
      bg("#ffffff") +
      fill(arm, "url(#g)")
    );
  };

  /* nested circles that drift sideways: looking down a bending pipe */
  const rings = () => {
    let out = bg("#b6ff00");
    range(13, (i) => {
      const r = 300 - i * 23;
      const drift = (300 - r) * 0.42;
      const angle = -0.9 + i * 0.1;
      out += disc(
        200 + Math.cos(angle) * drift,
        200 + Math.sin(angle) * drift,
        r,
        i % 2 ? "#b6ff00" : "#101010"
      );
    });
    return out;
  };

  /* squares turning inside squares */
  const tunnel = () => {
    const turn = (13 * Math.PI) / 180;
    const shrink = 1 / (Math.cos(turn) + Math.sin(turn));
    let out = bg("#100840");
    let radius = 300;
    range(18, (i) => {
      const color =
        i % 2 ? "#100840" : mix("#00f0ff", "#c51cff", Math.min(1, i / 12));
      out += fill(regular(200, 200, radius, 4, Math.PI / 4 + i * turn), color);
      radius *= shrink;
    });
    return out;
  };

  const sunburst = () =>
    bg("#ffe600") +
    rays(200, 200, 12, "#ff1e8e", {
      bend: (t) => 0.24 * Math.sin(t * TAU * 1.5),
    }) +
    disc(200, 200, 86, "#ffe600") +
    disc(200, 200, 66, "#ff1e8e") +
    disc(200, 200, 46, "#ff8a00") +
    disc(200, 200, 22, "#ffffff");

  /* a checkerboard seen through a fisheye lens */
  const checker = () => {
    const bulge = ([x, y]) => {
      const dx = x - 200;
      const dy = y - 200;
      const d = Math.min(1, Math.hypot(dx, dy) / 270);
      const scale = 1 + 1.5 * (1 - d) * (1 - d);
      return [200 + dx * scale, 200 + dy * scale];
    };
    const size = 40;
    const cut = 5;
    let d = "";
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        if ((row + col) % 2) continue;
        const x = col * size;
        const y = row * size;
        const edge = (x1, y1, x2, y2) =>
          range(cut, (i) => [
            x1 + ((x2 - x1) * i) / cut,
            y1 + ((y2 - y1) * i) / cut,
          ]);
        d += poly(
          [
            ...edge(x, y, x + size, y),
            ...edge(x + size, y, x + size, y + size),
            ...edge(x + size, y + size, x, y + size),
            ...edge(x, y + size, x, y),
          ].map(bulge)
        );
      }
    }
    return bg("#ffffff") + fill(d, "#0c0c0c");
  };

  const chevrons = () => {
    const colors = ["#ff7a00", "#fff3d6", "#00a6a6", "#06454f"];
    return (
      bg(colors[3]) +
      range(15, (i) =>
        fill(
          below((x) => -80 + i * 36 + (Math.round(x / 50) % 2 ? 0 : 50), 50),
          colors[i % 4]
        )
      ).join("")
    );
  };

  /* rainbow bands that swell and pinch as the waves drift apart */
  const waves = () => {
    const colors = [
      "#ff1f4b",
      "#ff8a00",
      "#ffe600",
      "#17d94e",
      "#1e90ff",
      "#8b2bff",
    ];
    return (
      bg(colors[5]) +
      range(13, (i) =>
        fill(
          below(
            (x) =>
              -50 + i * 40 + 26 * Math.sin((x / 400) * TAU * 1.5 + i * 0.75)
          ),
          colors[i % 6]
        )
      ).join("")
    );
  };

  /* dots that grow towards one corner */
  const halftone = () => {
    const gap = 58;
    let out = bg("#00e1ff");
    for (let row = -1; row < 16; row++) {
      for (let col = -1; col < 8; col++) {
        const x = col * gap + (row % 2 ? gap / 2 : 0) + 12;
        const y = (row * gap) / 2 + 8;
        const far = Math.hypot(x, y - 400) / 566;
        const r = 27 * Math.pow(Math.max(0, 1 - far), 1.15) + 2.5;
        out += disc(x, y, r, "#ff00a8");
      }
    }
    return out;
  };

  const honeycomb = () => {
    const r = 66;
    const w = r * Math.sqrt(3);
    let out = bg("#161000");
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const x = 200 + col * w + (row % 2 ? w / 2 : 0);
        const y = 200 + row * r * 1.5;
        out +=
          fill(regular(x, y, r - 7, 6), "#ffd000") +
          fill(regular(x, y, r - 27, 6), "#ff7b00") +
          fill(regular(x, y, r - 47, 6), "#161000");
      }
    }
    return out;
  };

  /* a harlequin lattice of nested diamonds */
  const diamonds = () => {
    const w = 100;
    const h = 133.4;
    const diamond = (x, y, s) =>
      poly([
        [x, y - h * s],
        [x + w * s, y],
        [x, y + h * s],
        [x - w * s, y],
      ]);
    const palettes = [
      ["#00c26e", "#ffffff", "#ff2e9a"],
      ["#0b2b24", "#ff2e9a", "#ffffff"],
    ];
    let out = "";
    for (let row = 0; row <= 3; row++) {
      for (let col = 0; col <= 2; col++) {
        const odd = Math.abs(row) % 2;
        const x = col * w * 2 + odd * w;
        const y = row * h;
        out += palettes[odd]
          .map((color, i) => fill(diamond(x, y, 1 - i * 0.33), color))
          .join("");
      }
    }
    return bg("#0b2b24") + out;
  };

  /* twelve bent blades in three colours */
  const pinwheel = () => {
    const colors = ["#7a1cff", "#ff9d00", "#ffffff"];
    return (
      bg(colors[0]) +
      range(12, (i) =>
        fill(
          wedge(
            200,
            200,
            (i / 12) * TAU,
            ((i + 1.02) / 12) * TAU,
            460,
            (t) => t * 1.5
          ),
          colors[i % 3]
        )
      ).join("") +
      disc(200, 200, 30, "#2a0066") +
      disc(200, 200, 16, "#ff9d00")
    );
  };

  /* ---------- organic goo ---------- */

  const lava = () => {
    const blobs = [
      [80, 410, 95],
      [215, 430, 115],
      [345, 405, 85],
      [110, -15, 85],
      [285, -25, 105],
      [140, 255, 62],
      [152, 325, 30],
      [140, 180, 20],
      [128, 132, 34],
      [292, 150, 54],
      [286, 92, 26],
      [302, 228, 22],
      [250, 312, 26],
      [48, 205, 20],
      [352, 300, 16],
    ];
    return (
      `<defs>${gooFilter("goo", 12)}` +
      `<linearGradient id="hot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff200"/><stop offset="0.55" stop-color="#ff8a00"/><stop offset="1" stop-color="#ff2a00"/></linearGradient>` +
      `<linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a0a8a"/><stop offset="1" stop-color="#2a0050"/></linearGradient>` +
      `<mask id="m">${goo("goo", blobs, "#ffffff")}</mask></defs>` +
      bg("url(#deep)") +
      goo("goo", blobs, "#ff2a6d", 9) +
      `<rect width="400" height="400" fill="url(#hot)" mask="url(#m)"/>` +
      [
        [120, 232, 16, 10],
        [276, 128, 14, 9],
        [118, 120, 8, 6],
      ]
        .map(
          ([x, y, rx, ry]) =>
            `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ffffff" opacity="0.75" transform="rotate(-30 ${x} ${y})"/>`
        )
        .join("")
    );
  };

  /* thick paint running down the card */
  const drips = () => {
    /* [x, length, width] */
    const runs = [
      [30, 160, 42],
      [100, 300, 46],
      [168, 120, 38],
      [236, 240, 46],
      [304, 95, 38],
      [372, 320, 44],
    ];
    const paint = (extra, lift) => [
      [-40, 20 - lift, 440, 20 - lift, 120],
      ...runs.flatMap(([x, length, width]) => [
        [x, 60, x, length + extra, width],
        [x, length + extra, width / 2 + 7],
      ]),
    ];
    return (
      `<defs>${gooFilter("goo", 9)}</defs>` +
      bg("#8dffd2") +
      range(6, (i) =>
        range(6, (j) =>
          disc(35 + i * 66 + (j % 2) * 33, 70 + j * 62, 13, "#35e0a5")
        ).join("")
      ).join("") +
      goo("goo", paint(34, 0), "#a8005f") +
      goo("goo", paint(0, 14), "#ff2e9a") +
      disc(168, 222, 15, "#ff2e9a") +
      disc(304, 196, 13, "#ff2e9a") +
      runs
        .map(([x, length, width]) =>
          stroke(
            `M${x - width / 4} ${Math.max(40, length - 70)}V${length - 12}`,
            "#ffffff",
            9,
            `opacity="0.75"`
          )
        )
        .join("")
    );
  };

  /* ---------- icons over patterns ---------- */

  const eye = () =>
    bg("#008c8c") +
    rays(200, 200, 14, "#00d6c4", { start: 0.11 }) +
    /* lashes */
    stroke(
      [-0.95, -0.55, -0.2, 0.2, 0.55, 0.95]
        .map((t) => {
          const a = -Math.PI / 2 + t;
          const from = [200 + Math.sin(t) * 190, 200 - Math.cos(t) * 98];
          return `M${n(from[0])} ${n(from[1])}l${n(Math.cos(a) * 52)} ${n(Math.sin(a) * 52)}`;
        })
        .join(""),
      INK,
      14
    ) +
    almondEye("lids", 200, 200, 182, 104, 96, [
      "#ff1e8e",
      "#ff8a00",
      "#ffe600",
    ]);

  const mushroom = () => {
    const cap =
      "M48 232C48 110 120 62 200 62C280 62 352 110 352 232C300 262 100 262 48 232Z";
    const stem =
      "M166 240C160 300 150 330 138 362C170 388 230 388 262 362C250 330 240 300 234 240Z";
    return (
      bg("#0f7a2c") +
      range(8, (i) =>
        disc(200, 190, 300 - i * 38, i % 2 ? "#0f7a2c" : "#55d43c")
      ).join("") +
      `<clipPath id="cap"><path d="${cap}"/></clipPath>` +
      stroke(stem + cap, INK, 20) +
      fill(stem, "#fff1d0") +
      fill("M160 262h80l4 36c-30 12-58 12-88 0Z", "#e3b98a") +
      fill(cap, "#a21cff") +
      `<g clip-path="url(#cap)">` +
      `<ellipse cx="200" cy="262" rx="170" ry="34" fill="#5f0fa8"/>` +
      [
        [120, 130, 26],
        [215, 118, 34],
        [300, 160, 24],
        [160, 200, 20],
        [262, 208, 18],
        [70, 205, 18],
        [345, 222, 14],
        [190, 60, 16],
      ]
        .map(
          ([x, y, r], i) =>
            disc(x, y, r, i % 2 ? "#00f0d2" : "#ffe600") +
            disc(x, y, r * 0.45, i % 2 ? "#ffe600" : "#ff3ea5")
        )
        .join("") +
      `</g>` +
      fill(star(60, 70, 26, 8, 4), "#ffe600") +
      fill(star(345, 52, 20, 6, 4), "#ffe600") +
      fill(star(332, 330, 24, 7, 4), "#ffe600")
    );
  };

  /* a three-eyed face that is running down the card */
  const smiley = () => {
    const face = [
      [200, 172, 132],
      [112, 240, 112, 322, 34],
      [112, 326, 24],
      [168, 280, 168, 356, 30],
      [168, 360, 22],
      [232, 280, 232, 330, 34],
      [232, 334, 24],
      [290, 230, 290, 302, 30],
      [290, 306, 22],
    ];
    const tiles = range(4, (row) =>
      range(4, (col) =>
        (row + col) % 2
          ? ""
          : `<rect x="${col * 100}" y="${row * 100}" width="100" height="100" fill="#5b10e0"/>`
      ).join("")
    ).join("");
    const look = (cx, cy, r, iris) =>
      disc(cx, cy, r, "#ffffff", `stroke="${INK}" stroke-width="8"`) +
      disc(cx + 3, cy + 4, r * 0.6, iris) +
      disc(cx + 3, cy + 4, r * 0.3, INK);
    const grin = "M124 214Q204 244 284 208Q270 292 200 290Q136 288 124 214Z";
    return (
      `<defs>${gooFilter("goo", 8)}</defs>` +
      bg("#8a3dff") +
      tiles +
      goo("goo", face, INK, 9) +
      goo("goo", face, "#19e3ff") +
      disc(118, 118, 20, "#ffffff", `opacity="0.55"`) +
      /* the right eye has started to slide */
      stroke("M276 122V170", INK, 54) +
      stroke("M276 122V170", "#ffffff", 38) +
      disc(279, 174, 13, "#ff3ea5") +
      disc(279, 174, 6.5, INK) +
      look(140, 150, 28, "#ff3ea5") +
      look(204, 112, 34, "#ffe600") +
      `<clipPath id="grin"><path d="${grin}"/></clipPath>` +
      fill(grin, "#3d0a5c") +
      `<g clip-path="url(#grin)">` +
      stroke("M110 222Q204 252 296 216", "#ffffff", 34) +
      stroke("M156 214V260M204 222V262M252 214V258", INK, 5) +
      disc(204, 300, 34, "#ff3ea5") +
      `</g>` +
      stroke(grin, INK, 9)
    );
  };

  const daisy = () => {
    const scallop = (r) =>
      polar(200, 200, (a) => r * (1 + 0.1 * Math.cos(a * 10)));
    const petals = (paint) =>
      range(
        12,
        (i) =>
          `<ellipse cx="200" cy="104" rx="27" ry="66" transform="rotate(${i * 30} 200 200)" ${paint}/>`
      ).join("");
    return (
      bg("#ff3414") +
      [300, 250, 200, 150]
        .map((r, i) => fill(scallop(r), i % 2 ? "#ff3414" : "#ffa400"))
        .join("") +
      petals(`fill="${INK}" stroke="${INK}" stroke-width="18"`) +
      petals(`fill="#ffffff" stroke="#d9e6ff" stroke-width="5"`) +
      disc(200, 200, 52, INK) +
      disc(200, 200, 43, "#ffd900") +
      disc(200, 200, 24, "#ff8a00")
    );
  };

  /* a mouth with an eye where the teeth should be */
  const lips = () => {
    const outer =
      "M34 204C86 146 128 100 166 108C184 112 193 124 200 134C207 124 216 112 234 108C272 100 314 146 366 204C312 290 256 322 200 322C144 322 88 290 34 204Z";
    const gap = "M78 206Q200 132 322 206Q200 288 78 206Z";
    return (
      bg("#ff2e93") +
      range(6, (row) =>
        range(6, (col) =>
          disc(col * 80 + (row % 2) * 40, row * 80, 17, "#ffe600")
        ).join("")
      ).join("") +
      stroke(outer, INK, 20) +
      fill(outer, "#00d9c5") +
      fill(
        "M34 204C86 146 128 100 166 108C184 112 193 124 200 134C207 124 216 112 234 108C272 100 314 146 366 204Q200 150 34 204Z",
        "#00a89c"
      ) +
      fill(gap, "#2a0a4a") +
      stroke(gap, INK, 9) +
      almondEye(
        "lids",
        200,
        208,
        96,
        30,
        44,
        ["#7a2cff", "#ff8a00", "#ffe600"],
        7
      ) +
      stroke("M118 276Q160 302 205 302", "#ffffff", 13, `opacity="0.85"`) +
      stroke("M120 160Q140 138 160 132", "#ffffff", 11, `opacity="0.7"`)
    );
  };

  /* a pyramid with an all-seeing eye */
  const pyramid = () =>
    bg("#170a3a") +
    rays(200, 215, 12, "#3a1787", { start: 0.13 }) +
    disc(200, 215, 150, "#ff2e9a", `opacity="0.35"`) +
    fill("M0 322H400V400H0Z", "#ff2e9a") +
    fill("M0 352H400V400H0Z", "#b0127a") +
    stroke("M200 50L36 334L364 334Z", INK, 20) +
    fill("M200 50L36 334L364 334Z", "#ffc800") +
    fill("M200 50L250 334L364 334Z", "#f07800") +
    almondEye("lids", 196, 232, 72, 40, 36, ["#00d0ff", "#0057ff"], 8) +
    fill(star(70, 80, 24, 7, 4), "#fff48a") +
    fill(star(330, 110, 18, 5, 4), "#fff48a") +
    fill(star(318, 40, 12, 4, 4), "#fff48a");

  /* a striped sun going down over a glowing grid */
  const sunset = () => {
    const horizon = 252;
    const cuts = [
      [176, 7],
      [199, 10],
      [221, 13],
      [241, 16],
    ];
    return (
      `<defs>` +
      `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16064a"/><stop offset="0.6" stop-color="#7a1bb8"/><stop offset="1" stop-color="#ff4fa8"/></linearGradient>` +
      `<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff14a"/><stop offset="0.5" stop-color="#ff9a1f"/><stop offset="1" stop-color="#ff2e88"/></linearGradient>` +
      `<mask id="m"><rect width="400" height="400" fill="#ffffff"/>` +
      cuts
        .map(
          ([y, h]) =>
            `<rect x="0" y="${y}" width="400" height="${h}" fill="#000000"/>`
        )
        .join("") +
      `</mask></defs>` +
      `<rect width="400" height="${horizon}" fill="url(#sky)"/>` +
      disc(200, 152, 112, "url(#sun)", `mask="url(#m)"`) +
      `<rect y="${horizon}" width="400" height="${400 - horizon}" fill="#12063a"/>` +
      stroke(
        range(13, (i) => `M200 ${horizon}L${200 + (i - 6) * 96} 400`).join("") +
          range(5, (i) => {
            const y = horizon + 148 * Math.pow((i + 1) / 5, 2);
            return `M0 ${n(y)}H400`;
          }).join(""),
        "#00f0ff",
        5
      ) +
      `<rect y="${horizon - 4}" width="400" height="8" fill="#ffd0f0"/>`
    );
  };

  const lightning = () => {
    const bolt = "M246 14L104 222L186 222L138 388L306 168L220 168L282 14Z";
    const aura = (width, color) =>
      `<path d="${bolt}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="miter" stroke-miterlimit="12"/>`;
    return (
      bg("#0d2bd6") +
      aura(250, "#39c8ff") +
      aura(190, "#ffffff") +
      aura(130, "#39c8ff") +
      aura(74, "#ffffff") +
      aura(22, INK) +
      fill(bolt, "#ffe600") +
      fill("M246 14L104 222L150 222L262 14Z", "#fff9a8")
    );
  };

  const cards = {
    spiral: spiral(),
    rings: rings(),
    tunnel: tunnel(),
    sunburst: sunburst(),
    checker: checker(),
    chevrons: chevrons(),
    waves: waves(),
    halftone: halftone(),
    honeycomb: honeycomb(),
    diamonds: diamonds(),
    pinwheel: pinwheel(),
    lava: lava(),
    drips: drips(),
    eye: eye(),
    mushroom: mushroom(),
    smiley: smiley(),
    daisy: daisy(),
    lips: lips(),
    pyramid: pyramid(),
    sunset: sunset(),
    lightning: lightning(),
  };
  return { name: "trippy", cards };
};
