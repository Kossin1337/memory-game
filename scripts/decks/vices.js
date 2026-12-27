/* The "vices" deck: bad habits and guilty pleasures as old-school tattoo
   flash gone weird. Aged paper, fat black lines, a handful of flat colours
   with a spot of shade, and small fillers around every subject. */
module.exports = (kit) => {
  const {
    INK,
    ROUND,
    circle,
    shade,
    mirror,
    E,
    R,
    P,
    line,
    shape,
    dot,
    blob,
    ring,
    star,
  } = kit;

  const RED = "#c3272b";
  const MUSTARD = "#e9ab2c";
  const TEAL = "#2c938a";
  const PINK = "#ee95a0";
  const BLUE = "#4a78a8";
  const GREEN = "#5f9a46";
  const BROWN = "#8f5a2c";
  const CREAM = "#fdf6e0";
  const STEEL = "#aab9b8";

  /* ---------- paper ---------- */

  /* the same card always gets the same specks */
  const random = (seed) => {
    let state = [...seed].reduce(
      (sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0,
      7
    );
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const paper = (seed) => {
    const next = random(seed);
    let specks = "";
    for (let i = 0; i < 26; i++) {
      specks += circle(
        Math.round(next() * 400),
        Math.round(next() * 400),
        +(1 + next() * 1.8).toFixed(1)
      );
    }
    /* printed in flat steps: a smooth vignette is all grain, and grain
       does not pack */
    const steps = ["#ecdcb4", "#e4d0a2", "#dbc390", "#d3b47a"]
      .map((color, i) => {
        const r = 268 + i * 22;
        return (
          `<path fill-rule="evenodd" fill="${color}" d="M0 0H400V400H0Z` +
          `M${200 - r} 184a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z"/>`
        );
      })
      .join("");
    return (
      `<rect width="400" height="400" fill="#f4e7c5"/>` +
      steps +
      `<path d="${specks}" fill="#a98a52" opacity="0.5"/>`
    );
  };

  /* ---------- inked shapes ---------- */

  let uid = 0;
  const id = () => `v${++uid}`;

  const pt = (source, fill, options = {}) => ({
    shape: source,
    fill,
    ...options,
  });
  const arm = (d, fill, width) => ({ shape: P(d), fill, width });

  /*
   * a colour with a band of shade along its lower right edge, and when "hi"
   * is set a pale band along the upper left one
   */
  const tint = (source, fill, { dark, dx = 11, dy = 9, hi = 0, flat } = {}) => {
    if (flat || !(dx || dy || hi)) return source.replace("@", `fill="${fill}"`);
    const whole = id();
    const lit = id();
    const moved = `transform="translate(${-dx} ${-dy})"`;
    return (
      `<clipPath id="${whole}">${source.replace("@", "")}</clipPath>` +
      `<clipPath id="${lit}">${source.replace("@", moved)}</clipPath>` +
      `<g clip-path="url(#${whole})">` +
      source.replace("@", `fill="${dark || shade(fill, -0.32)}"`) +
      `<g clip-path="url(#${lit})">` +
      (hi
        ? source.replace("@", `fill="${shade(fill, 0.45)}" ${moved}`) +
          source.replace(
            "@",
            `fill="${fill}" transform="translate(${hi} ${hi})"`
          )
        : source.replace("@", `fill="${fill}" ${moved}`)) +
      `</g></g>`
    );
  };

  /* parts share one outline, like the kit's body, and are then shaded */
  const figure = (parts, sw = 9) =>
    parts
      .map(({ shape: source, width }) =>
        source.replace(
          "@",
          width
            ? `fill="none" stroke="${INK}" stroke-width="${width + sw * 2}" ${ROUND}`
            : `fill="${INK}" stroke="${INK}" stroke-width="${sw * 2}" ${ROUND}`
        )
      )
      .join("") +
    parts
      .map((p) =>
        p.width
          ? p.shape.replace(
              "@",
              `fill="none" stroke="${p.fill}" stroke-width="${p.width}" ${ROUND}`
            )
          : tint(p.shape, p.fill, p)
      )
      .join("");

  const inked = (source, fill, options = {}, sw = 9) =>
    figure([pt(source, fill, options)], sw);

  const turned = (content, angle, cx = 200, cy = 200) =>
    `<g transform="rotate(${angle} ${cx} ${cy})">${content}</g>`;
  const moved = (content, x, y, scale = 1) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;

  const scaled = (content, factor, cx = 200, cy = 200) =>
    `<g transform="translate(${cx} ${cy}) scale(${factor}) translate(${-cx} ${-cy})">${content}</g>`;

  const fill = (d, color, opacity = 1) =>
    `<path d="${d}" fill="${color}" opacity="${opacity}"/>`;

  /* ---------- flash vocabulary ---------- */

  /* whip shading: a fan of tapering strokes flicked away from an edge */
  const whip = (x, y, angle, { length = 26, count = 4, gap = 9 } = {}) => {
    const a = (angle * Math.PI) / 180;
    const along = [Math.cos(a), Math.sin(a)];
    const across = [-along[1], along[0]];
    let d = "";
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * gap;
      const reach = length * (1 - Math.abs(offset) / (count * gap));
      const sx = x + across[0] * offset;
      const sy = y + across[1] * offset;
      d +=
        `M${(sx - across[0] * 2.6).toFixed(1)} ${(sy - across[1] * 2.6).toFixed(1)}` +
        `L${(sx + along[0] * reach).toFixed(1)} ${(sy + along[1] * reach).toFixed(1)}` +
        `L${(sx + across[0] * 2.6).toFixed(1)} ${(sy + across[1] * 2.6).toFixed(1)}Z`;
    }
    return `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
  };

  const fstar = (x, y, r, color = MUSTARD, sw = 4) =>
    shape(star(x, y, r, r * 0.45, 5), color, sw);

  const spark = (x, y, r, color = INK) =>
    fill(star(x, y, r, r * 0.3, 4), color);

  const dots = (x, y, gap = 12, r = 3.6) =>
    dot(x, y - gap * 0.6, r, INK) +
    dot(x - gap * 0.6, y + gap * 0.4, r, INK) +
    dot(x + gap * 0.6, y + gap * 0.4, r, INK);

  const heartPath = (cx, cy, s) =>
    `M${cx} ${cy + s * 0.9}C${cx - s * 1.5} ${cy - s * 0.1} ${cx - s * 0.8} ${cy - s * 1.1} ${cx} ${cy - s * 0.35}` +
    `C${cx + s * 0.8} ${cy - s * 1.1} ${cx + s * 1.5} ${cy - s * 0.1} ${cx} ${cy + s * 0.9}Z`;

  const spadePath = (cx, cy, s) =>
    `M${cx} ${cy - s}C${cx + s * 1.6} ${cy} ${cx + s * 0.85} ${cy + s * 1.05} ${cx} ${cy + s * 0.3}` +
    `C${cx - s * 0.85} ${cy + s * 1.05} ${cx - s * 1.6} ${cy} ${cx} ${cy - s}Z` +
    `M${cx} ${cy + s * 0.1}L${cx + s * 0.4} ${cy + s}H${cx - s * 0.4}Z`;

  const diamondPath = (cx, cy, w, h = w * 1.3) =>
    `M${cx} ${cy - h}L${cx + w} ${cy}L${cx} ${cy + h}L${cx - w} ${cy}Z`;

  const boltPath = (x, y, s) =>
    `M${x + 8 * s} ${y - 40 * s}L${x - 17 * s} ${y + 5 * s}L${x - 2 * s} ${y + 5 * s}` +
    `L${x - 10 * s} ${y + 40 * s}L${x + 17 * s} ${y - 7 * s}L${x + 2 * s} ${y - 7 * s}Z`;

  const dropPath = (x, y, r) =>
    `M${x} ${y - r * 1.9}C${x + r * 0.4} ${y - r} ${x + r} ${y - r * 0.4} ${x + r} ${y}` +
    `A${r} ${r} 0 0 1 ${x - r} ${y}C${x - r} ${y - r * 0.4} ${x - r * 0.4} ${y - r} ${x} ${y - r * 1.9}Z`;

  /* a flame leaning a little, standing on (x, y) */
  const flamePath = (x, y, w, h) =>
    `M${x - w} ${y}C${x - w * 1.5} ${y - h * 0.45} ${x - w * 0.5} ${y - h * 0.55} ${x - w * 0.25} ${y - h}` +
    `C${x + w * 0.2} ${y - h * 0.75} ${x + w * 1.5} ${y - h * 0.5} ${x + w} ${y}` +
    `Q${x} ${y + w * 0.5} ${x - w} ${y}Z`;

  /* a small rose: a red knot between two leaves */
  const rose = (x, y, r, color = RED) =>
    shape(
      `M${x - r * 0.6} ${y + r * 0.4}Q${x - r * 2.2} ${y + r * 0.1} ${x - r * 2.3} ${y + r * 1.3}Q${x - r * 1.1} ${y + r * 1.6} ${x - r * 0.6} ${y + r * 0.4}Z` +
        `M${x + r * 0.6} ${y + r * 0.4}Q${x + r * 2.2} ${y + r * 0.1} ${x + r * 2.3} ${y + r * 1.3}Q${x + r * 1.1} ${y + r * 1.6} ${x + r * 0.6} ${y + r * 0.4}Z`,
      GREEN,
      4
    ) +
    shape(circle(x, y, r), color, 4) +
    line(
      `M${x - r * 0.55} ${y + r * 0.1}Q${x - r * 0.3} ${y - r * 0.75} ${x + r * 0.35} ${y - r * 0.4}` +
        `Q${x + r * 0.7} ${y + r * 0.2} ${x} ${y + r * 0.35}Q${x - r * 0.25} ${y + r * 0.1} ${x} ${y - r * 0.1}`,
      3.5
    );

  /* a round eye: optional iris colour and a lid that covers part of it */
  const eye = (
    x,
    y,
    r,
    {
      px = 0,
      py = 0,
      iris,
      lid = 0,
      lidColor = CREAM,
      white = CREAM,
      sw = 5,
    } = {}
  ) => {
    const pupil = iris ? r * 0.34 : r * 0.5;
    const cut = -r + 2 * r * lid;
    const half = Math.sqrt(Math.max(0, r * r - cut * cut));
    return (
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${white}" stroke="${INK}" stroke-width="${sw}"/>` +
      (iris ? dot(x + px, y + py, r * 0.62, iris) : "") +
      dot(x + px, y + py, pupil, INK) +
      dot(x + px - pupil * 0.4, y + py - pupil * 0.45, pupil * 0.34, CREAM) +
      (lid
        ? shape(
            `M${(x - half).toFixed(1)} ${y + cut}A${r} ${r} 0 ${lid > 0.5 ? 1 : 0} 1 ${(x + half).toFixed(1)} ${y + cut}Z`,
            lidColor,
            sw
          )
        : "")
    );
  };

  /* a swirl instead of a pupil, for the ones that are far gone */
  const swirlEye = (x, y, r, color = INK) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>` +
    line(
      `M${x} ${y}a${r * 0.18} ${r * 0.18} 0 0 1 ${r * 0.36} 0a${r * 0.36} ${r * 0.36} 0 0 1 ${-r * 0.72} 0` +
        `a${r * 0.54} ${r * 0.54} 0 0 1 ${r * 1.08} 0`,
      r * 0.2,
      color
    );

  /* an open mouth; the teeth and the tongue are cut to its shape */
  const grin = (
    x,
    y,
    w,
    h,
    {
      lift = 0,
      teeth = 0.4,
      gaps = 4,
      fangs = false,
      tongue = false,
      sw = 6,
    } = {}
  ) => {
    const d = `M${x - w} ${y}Q${x} ${y + lift} ${x + w} ${y}Q${x} ${y + h * 2} ${x - w} ${y}Z`;
    const clip = id();
    let inside = "";
    if (tongue) inside += blob(x, y + h * 0.95, w * 0.5, h * 0.42, PINK);
    if (teeth) {
      inside += `<rect x="${x - w}" y="${y - 20}" width="${w * 2}" height="${20 + h * teeth}" fill="${CREAM}"/>`;
      inside += line(`M${x - w} ${y + h * teeth}H${x + w}`, 4);
      for (let i = 1; i < gaps; i++) {
        const tx = x - w + (i * w * 2) / gaps;
        inside += line(`M${tx} ${y - 10}V${y + h * teeth}`, 4);
      }
    }
    if (fangs) {
      inside += [-0.55, 0.55]
        .map((f) =>
          shape(
            `M${x + w * f - w * 0.16} ${y - 6}L${x + w * f} ${y + h * 0.78}L${x + w * f + w * 0.16} ${y - 6}Z`,
            CREAM,
            4
          )
        )
        .join("");
    }
    return (
      `<clipPath id="${clip}"><path d="${d}"/></clipPath>` +
      fill(d, "#4d0f1c") +
      `<g clip-path="url(#${clip})">${inside}</g>` +
      `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${sw}" ${ROUND}/>`
    );
  };

  /* a round backdrop with a thin second ring, the way flash frames things */
  const disc = (cx, cy, r, color) =>
    inked(E(cx, cy, r), color, { dx: 16, dy: 14 }, 6) +
    `<circle cx="${cx}" cy="${cy}" r="${r - 12}" fill="none" stroke="${INK}" stroke-width="3" opacity="0.55"/>`;

  /* pointed rays around a point */
  const rays = (cx, cy, inner, outer, count, color, start = 0) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const a = start + (i / count) * Math.PI * 2;
      const half = (Math.PI / count) * 0.62;
      d +=
        `M${(cx + Math.cos(a - half) * inner).toFixed(1)} ${(cy + Math.sin(a - half) * inner).toFixed(1)}` +
        `L${(cx + Math.cos(a) * outer).toFixed(1)} ${(cy + Math.sin(a) * outer).toFixed(1)}` +
        `L${(cx + Math.cos(a + half) * inner).toFixed(1)} ${(cy + Math.sin(a + half) * inner).toFixed(1)}Z`;
    }
    return shape(d, color, 5);
  };

  /* a cloud: overlapping puffs under one outline */
  const cloud = (puffs, color, options = {}, sw = 8) =>
    figure(
      puffs.map(([x, y, rx, ry = rx]) => pt(E(x, y, rx, ry), color, options)),
      sw
    );

  /* a thin limb in ink that ends in a pale glove or shoe */
  const limb = (d, hx, hy, rx = 13, ry = rx, color = CREAM) =>
    line(d, 9) + inked(E(hx, hy, rx, ry), color, { dx: 5, dy: 4 }, 5);

  /* ---------- the vices ---------- */

  const cigarette = () =>
    cloud(
      [
        [250, 78, 62, 46],
        [318, 112, 52, 42],
        [176, 62, 56, 40],
        [116, 96, 48, 36],
        [300, 172, 40, 32],
        [222, 118, 70, 40],
      ],
      "#8fb4cf",
      { dx: 12, dy: 12 }
    ) +
    line("M150 92q22 -22 44 0t44 0", 5) +
    line("M262 128q20 -18 40 0t34 -6", 5) +
    line("M286 70a14 14 0 1 1 14 14", 5) +
    fstar(68, 300, 20) +
    fstar(338, 330, 14, RED) +
    dots(54, 200) +
    spark(352, 248, 14) +
    spark(96, 352, 10) +
    turned(
      limb("M158 200Q112 196 100 158", 98, 152) +
        limb("M244 214Q292 226 306 262", 308, 266) +
        limb("M178 336Q172 356 160 372", 152, 376, 18, 11, RED) +
        limb("M224 336Q232 356 246 372", 254, 376, 18, 11, RED) +
        figure([
          pt(
            P("M157 104V76L172 62L186 76L200 58L216 74L230 62L243 78V104Z"),
            "#9a948c",
            { flat: true }
          ),
          pt(R(155, 96, 90, 16, 0), "#f0642b", { flat: true }),
          pt(R(155, 110, 90, 150, 0), "#fffaf0", { dark: "#cdbfa2" }),
          pt(R(155, 254, 90, 88, 12), MUSTARD),
        ]) +
        line("M155 110H245", 5) +
        line("M155 254H245", 6) +
        line("M155 268H245", 3, shade(MUSTARD, -0.4)) +
        [
          [172, 290],
          [200, 304],
          [226, 286],
          [184, 322],
          [218, 324],
        ]
          .map(([x, y]) => dot(x, y, 3.4, shade(MUSTARD, -0.45)))
          .join("") +
        dot(176, 86, 3, INK) +
        dot(222, 88, 3, INK) +
        eye(180, 160, 18, { px: 4, py: 5, lid: 0.3, lidColor: "#fffaf0" }) +
        eye(222, 158, 21, { px: 3, py: 6, iris: RED }) +
        line("M162 138L196 146", 8) +
        line("M244 132L206 142", 8) +
        grin(201, 204, 32, 17, { fangs: true, teeth: 0 }) +
        whip(240, 232, 180, { length: 20, count: 3, gap: 8 }),
      13
    );

  const cigar = () => {
    const leaf = (flip) =>
      turned(
        inked(
          P("M200 20C280 80 290 250 200 380C110 250 120 80 200 20Z"),
          GREEN,
          { dx: 14, dy: 6 },
          7
        ) +
          line("M200 44V360", 5) +
          [90, 140, 190, 240, 290]
            .map((y) =>
              line(`M200 ${y}L${236} ${y - 30}M200 ${y}L164 ${y - 30}`, 4)
            )
            .join(""),
        flip * 48,
        200,
        200
      );
    return (
      leaf(1) +
      leaf(-1) +
      fstar(200, 44, 18) +
      dots(200, 372) +
      spark(48, 200, 13) +
      spark(352, 200, 13) +
      moved(
        turned(
          line("M60 200Q30 196 30 168", 9) +
            shape("M30 172L18 150L44 154Z", RED, 5) +
            figure([
              pt(P("M132 158Q124 124 104 112Q104 146 114 164Z"), CREAM),
              pt(P("M252 158Q260 124 280 112Q280 146 270 164Z"), CREAM),
              pt(
                P(
                  "M318 152L332 144L340 156L352 148L358 164L366 190L360 232L346 246L336 238L326 250L318 246Z"
                ),
                "#a8a39b",
                { flat: true }
              ),
              pt(R(300, 150, 24, 98, 6), "#f0642b", { flat: true }),
              pt(R(44, 150, 264, 98, 46), BROWN, { dx: 6, dy: 14, hi: 7 }),
            ]) +
            line("M300 152V246", 5) +
            [130, 176, 222, 268]
              .map((x) =>
                line(
                  `M${x} 240Q${x + 12} 222 ${x + 30} 216`,
                  4,
                  shade(BROWN, -0.45)
                )
              )
              .join("") +
            inked(R(76, 146, 46, 106, 8), RED, { dx: 3, dy: 12 }, 6) +
            line("M84 150V248M114 150V248", 3.5, MUSTARD) +
            shape(diamondPath(99, 199, 11, 17), MUSTARD, 4) +
            eye(166, 190, 19, { px: 5, py: 3, lid: 0.34, lidColor: BROWN }) +
            eye(218, 190, 19, { px: 5, py: 3, lid: 0.34, lidColor: BROWN }) +
            line("M142 168L186 176M242 168L198 176", 8) +
            grin(196, 218, 30, 12, { teeth: 0.55, gaps: 5 }) +
            shape("M206 218h11v9h-11z", MUSTARD, 3) +
            dot(340, 176, 3, INK) +
            dot(350, 214, 3, INK),
          -24
        ),
        0,
        6
      ) +
      cloud(
        [
          [322, 76, 28, 22],
          [352, 100, 20, 16],
          [296, 96, 18, 14],
        ],
        "#d9e3dc",
        { dx: 6, dy: 6 },
        6
      )
    );
  };

  const pipe = () =>
    disc(206, 150, 142, "#1d5f66") +
    spark(92, 76, 12, MUSTARD) +
    spark(322, 70, 9, MUSTARD) +
    spark(330, 214, 12, MUSTARD) +
    spark(84, 196, 8, MUSTARD) +
    figure([
      arm("M160 318Q240 336 290 292Q314 270 340 266", "#a3242c", 26),
      pt(P("M66 250H176V304Q176 352 121 352Q66 352 66 304Z"), "#a3242c", {
        dx: 12,
        dy: 6,
        hi: 7,
      }),
    ]) +
    figure([arm("M318 270Q342 262 372 262", "#2a2320", 18)], 7) +
    inked(R(296, 262, 22, 36, 6), MUSTARD, { dx: 4, dy: 4 }, 6) +
    figure([
      arm("M124 240Q118 206 168 190", "#eef0e2", 30),
      pt(E(214, 124, 84, 78), "#eef0e2", { dark: "#9fb9bb", dx: 14, dy: 12 }),
      pt(E(142, 116, 30), "#eef0e2", { dark: "#9fb9bb" }),
      pt(E(160, 66, 36), "#eef0e2", { dark: "#9fb9bb" }),
      pt(E(214, 44, 38), "#eef0e2", { dark: "#9fb9bb" }),
      pt(E(270, 62, 36), "#eef0e2", { dark: "#9fb9bb" }),
      pt(E(292, 114, 30), "#eef0e2", { dark: "#9fb9bb" }),
      pt(R(170, 160, 90, 62, 22), "#eef0e2", { dark: "#9fb9bb" }),
    ]) +
    inked(R(58, 236, 126, 24, 9), MUSTARD, { dx: 4, dy: 8 }, 7) +
    blob(184, 122, 24, 28, INK) +
    blob(246, 122, 24, 28, INK) +
    dot(188, 126, 7, RED) +
    dot(242, 126, 7, RED) +
    fill("M215 146L228 172H202Z", INK) +
    line("M178 192H252", 5) +
    line("M196 180V206M215 180V208M234 180V206", 5) +
    line("M150 84q10 -14 24 -6M262 78q14 -8 22 6", 5, "#9fb9bb") +
    whip(96, 300, 0, { length: 24, count: 3 }) +
    fstar(60, 372, 13, RED) +
    dots(352, 340);

  const lighter = () => {
    const tongue =
      "M186 176C150 128 196 96 180 40C216 60 226 86 236 104C242 72 252 40 246 12C292 50 302 92 294 112C306 98 314 82 314 62C344 112 326 152 306 176Z";
    return (
      rays(246, 110, 116, 150, 16, MUSTARD, 0.2) +
      fstar(70, 320, 17, RED) +
      dots(64, 60) +
      spark(350, 316, 14) +
      spark(104, 372, 9) +
      inked(P(tongue), RED, { dark: "#8e1622", dx: 10, dy: 4 }) +
      moved(
        `<g transform="translate(${-246} ${-176})">` +
          shape(tongue, MUSTARD, 5) +
          "</g>",
        246,
        176,
        0.76
      ) +
      shape("M198 92L238 116L200 130Z", CREAM, 5) +
      shape("M294 92L254 116L292 130Z", CREAM, 5) +
      dot(216, 114, 6, INK) +
      dot(276, 114, 6, INK) +
      grin(246, 134, 30, 15, { fangs: true, teeth: 0, sw: 5 }) +
      turned(
        inked(R(170, 148, 140, 64, 12), STEEL, { dx: 10, dy: 5 }) +
          line("M186 164H294", 4, CREAM),
        -100,
        170,
        212
      ) +
      inked(R(196, 164, 100, 54, 6), "#7f8f90", { dx: 8, dy: 0 }, 8) +
      [216, 246, 276]
        .map((x) => dot(x, 182, 6, INK) + dot(x, 202, 6, INK))
        .join("") +
      inked(R(170, 212, 140, 150, 14), STEEL, { dx: 12, dy: 8, hi: 6 }) +
      shape(circle(180, 206, 15), "#5e6a6c", 6) +
      dot(180, 206, 4, INK) +
      line("M170 232H310", 5) +
      /* engraved, and it watches */
      shape("M196 296Q240 252 284 296Q240 340 196 296Z", CREAM, 6) +
      dot(240, 296, 19, RED) +
      dot(240, 296, 9, INK) +
      dot(235, 290, 4, CREAM) +
      line("M240 262V250M214 270L206 260M266 270L274 260", 5) +
      whip(304, 340, 180, { length: 20, count: 3 })
    );
  };

  const matches = () =>
    rays(222, 84, 62, 92, 12, MUSTARD, 0.1) +
    fstar(70, 84, 17, TEAL) +
    fstar(346, 150, 13, RED) +
    dots(330, 56) +
    spark(54, 372, 10) +
    spark(356, 372, 12) +
    limb("M112 338Q106 356 96 368", 88, 372, 18, 11, RED) +
    limb("M214 338Q222 356 234 368", 242, 372, 18, 11, RED) +
    /* the drawer, with the next ones waiting in it */
    [286, 310, 334]
      .map(
        (x, i) =>
          line(`M${x} 232V${198 - i * 4}`, 9) +
          line(`M${x} 232V${198 - i * 4}`, 4, CREAM) +
          shape(circle(x, 194 - i * 4, 9), RED, 4)
      )
      .join("") +
    inked(R(250, 222, 100, 106, 6), MUSTARD, { dx: 6, dy: 6 }, 8) +
    line("M268 244H336", 4, shade(MUSTARD, -0.4)) +
    /* the match it is holding */
    turned(
      line("M170 232V112", 22) +
        line("M170 232V112", 12, "#f6e6bd") +
        shape("M158 122a12 16 0 0 1 24 0v14h-24z", "#6d1a1f", 5),
      26,
      170,
      232
    ) +
    inked(P(flamePath(226, 128, 36, 96)), RED, {
      dark: "#8e1622",
      dx: 8,
      dy: 2,
    }) +
    shape(flamePath(228, 124, 20, 56), MUSTARD, 5) +
    dot(228, 110, 6, CREAM) +
    figure([
      pt(R(48, 204, 220, 136, 12), BLUE, { dx: 8, dy: 30, dark: "#3a2a26" }),
    ]) +
    inked(R(66, 220, 184, 78, 8), CREAM, { dx: 6, dy: 5, dark: "#d9c79c" }, 6) +
    [72, 104, 136, 168, 200, 232]
      .map((x) => dot(x, 324, 3.5, MUSTARD))
      .join("") +
    eye(118, 250, 19, { px: 5, py: -3, iris: TEAL }) +
    eye(190, 250, 19, { px: 5, py: -3, iris: TEAL }) +
    line("M96 226L136 232M212 226L172 232", 7) +
    grin(154, 272, 30, 9, { teeth: 0.6, gaps: 5, sw: 5 }) +
    inked(E(176, 200, 16), CREAM, { dx: 5, dy: 4 }, 5);

  const mushroom = () => {
    const drips = [
      [318, 30],
      [268, 66],
      [214, 22],
      [160, 46],
      [104, 82],
      [66, 24],
    ];
    let cap = "M352 206C352 102 282 46 200 46C118 46 48 102 48 206";
    let edge = "M352 206";
    for (const [x, length] of drips) {
      edge += `L${x + 14} 206V${206 + length - 14}a14 14 0 0 1 -28 0V206`;
    }
    edge += "L48 206";
    cap = `M48 206C48 102 118 46 200 46C282 46 352 102 352 206${edge.slice(8)}Z`;
    const small = (x, y, s) =>
      moved(
        inked(
          P("M-9 0Q-12 22 -14 34H14Q12 22 9 0Z"),
          CREAM,
          { dx: 4, dy: 3 },
          6
        ) +
          inked(P("M-30 4C-30 -30 30 -30 30 4Z"), RED, { dx: 5, dy: 4 }, 6) +
          dot(-10, -10, 5, CREAM) +
          dot(10, -6, 4, CREAM),
        x,
        y,
        s
      );
    return (
      disc(200, 170, 150, MUSTARD) +
      spark(52, 52, 12) +
      spark(350, 48, 10) +
      dots(46, 330) +
      small(326, 320, 1.1) +
      small(70, 290, 0.8) +
      inked(
        P(
          "M156 190C150 260 132 300 124 344Q200 376 276 344C268 300 250 260 244 190Z"
        ),
        "#f7ecd0",
        { dark: "#cdb98c", dx: 14, dy: 4 }
      ) +
      line(
        "M128 352q14 -18 22 0q10 -22 20 0M232 352q10 -22 20 0q8 -18 22 0",
        6
      ) +
      inked(P(cap), RED, { dark: "#8a1420", dx: 14, dy: 12, hi: 8 }) +
      [
        [128, 124, 27, 20],
        [214, 94, 31, 22],
        [292, 142, 24, 18],
        [178, 168, 17, 12],
        [250, 184, 13, 9],
        [92, 178, 13, 10],
        [324, 188, 10, 8],
      ]
        .map(
          ([x, y, rx, ry]) =>
            `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>`
        )
        .join("") +
      swirlEye(174, 290, 19, TEAL) +
      swirlEye(228, 290, 19, TEAL) +
      grin(201, 322, 22, 11, { teeth: 0, tongue: true, sw: 5 }) +
      whip(262, 300, 180, { length: 18, count: 3, gap: 8 })
    );
  };

  const leaf = () => {
    const base = [200, 288];
    /* one serrated finger of the leaf, pointing away from the base */
    const finger = (degrees, length, width) => {
      const a = ((degrees - 90) * Math.PI) / 180;
      const along = [Math.cos(a), Math.sin(a)];
      const across = [-along[1], along[0]];
      const teeth = Math.round(length / 24);
      const at = (t, side, bite) => {
        const w = width * Math.sin(Math.PI * Math.pow(t, 0.8)) * bite * side;
        return `${(base[0] + along[0] * t * length + across[0] * w).toFixed(1)} ${(
          base[1] +
          along[1] * t * length +
          across[1] * w
        ).toFixed(1)}`;
      };
      const side = (sign) => {
        const list = [];
        for (let i = 1; i < teeth; i++) {
          list.push(at((i - 0.35) / teeth, sign, 0.74));
          list.push(at(i / teeth, sign, 1.08));
        }
        return list;
      };
      return (
        `M${base[0]} ${base[1]}L` +
        [...side(-1), at(1, 0, 0), ...side(1).reverse()].join("L") +
        "Z"
      );
    };
    const fingers = [
      [-104, 92, 20],
      [104, 92, 20],
      [-68, 150, 27],
      [68, 150, 27],
      [-34, 200, 32],
      [34, 200, 32],
      [0, 236, 37],
    ];
    const vein = ([degrees, length]) => {
      const a = ((degrees - 90) * Math.PI) / 180;
      return line(
        `M${base[0]} ${base[1]}L${(base[0] + Math.cos(a) * length * 0.86).toFixed(1)} ${(
          base[1] +
          Math.sin(a) * length * 0.86
        ).toFixed(1)}`,
        4,
        shade(GREEN, -0.5)
      );
    };
    return (
      rays(200, 176, 132, 172, 18, MUSTARD) +
      disc(200, 176, 124, RED) +
      dots(52, 356) +
      spark(350, 352, 13) +
      spark(44, 60, 11) +
      fstar(354, 62, 15, TEAL) +
      figure([
        arm("M200 288Q204 330 190 366", GREEN, 10),
        ...fingers.map(([degrees, length, width]) =>
          pt(P(finger(degrees, length, width)), GREEN, { dx: 7, dy: 5 })
        ),
        pt(E(200, 252, 46, 40), GREEN, { dx: 7, dy: 6 }),
      ]) +
      fingers.map(vein).join("") +
      inked(E(200, 252, 46, 40), GREEN, { dx: 7, dy: 6 }, 0) +
      eye(180, 244, 17, {
        py: 6,
        lid: 0.56,
        lidColor: shade(GREEN, -0.25),
        white: "#f8cfc4",
      }) +
      eye(221, 244, 17, {
        py: 6,
        lid: 0.56,
        lidColor: shade(GREEN, -0.25),
        white: "#f8cfc4",
      }) +
      line("M184 272Q200 284 218 270", 6) +
      shape("M204 277q8 -1 10 -5q4 14 -4 16q-8 0 -6 -11z", PINK, 4) +
      cloud(
        [
          [300, 300, 20, 16],
          [322, 284, 15, 13],
          [282, 286, 13, 11],
        ],
        "#d9e3dc",
        { dx: 5, dy: 5 },
        5
      )
    );
  };

  const cocktail = () => {
    const glass = "#e2f0e8";
    return (
      inked(P(diamondPath(200, 196, 176, 186)), PINK, { dx: 14, dy: 14 }, 6) +
      fstar(50, 56, 16) +
      fstar(352, 344, 16) +
      dots(350, 60) +
      spark(48, 340, 13) +
      figure([
        arm("M200 228V338", glass, 12),
        pt(E(200, 344, 74, 15), glass, { dx: 8, dy: 6, dark: "#9fc4bd" }),
        pt(P("M58 84H342L212 236H188Z"), glass, { dx: 0, dy: 0 }),
      ]) +
      tint(
        P("M96 128Q124 112 150 126T204 126T258 124T304 128L212 236H188Z"),
        TEAL,
        { dx: 16, dy: 4 }
      ) +
      line("M96 128Q124 112 150 126T204 126T258 124T304 128", 6) +
      line("M82 100L112 134", 6, CREAM) +
      `<circle cx="178" cy="170" r="7" fill="none" stroke="${CREAM}" stroke-width="4"/>` +
      `<circle cx="204" cy="200" r="5" fill="none" stroke="${CREAM}" stroke-width="4"/>` +
      `<circle cx="160" cy="146" r="4" fill="none" stroke="${CREAM}" stroke-width="3"/>` +
      line("M330 34L196 176", 13) +
      line("M330 34L196 176", 5, MUSTARD) +
      /* the olive looks back */
      inked(E(244, 124, 42), GREEN, { dx: 8, dy: 7 }, 7) +
      eye(244, 124, 28, { px: -5, py: 4, iris: RED, sw: 5 }) +
      line("M222 108l9 5M264 106l-7 7M268 138l-9 -3", 3, RED) +
      shape(circle(330, 34, 11), RED, 5) +
      /* a slice on the rim */
      inked(E(78, 84, 34), MUSTARD, { dx: 6, dy: 6 }, 7) +
      `<circle cx="78" cy="84" r="23" fill="${shade(MUSTARD, 0.55)}" stroke="${INK}" stroke-width="3.5"/>` +
      line("M78 61V107M55 84H101M62 68L94 100M94 68L62 100", 3.5) +
      shape(dropPath(318, 196, 9), TEAL, 4) +
      shape(dropPath(84, 190, 7), TEAL, 4) +
      shape(dropPath(126, 44, 8), TEAL, 4)
    );
  };

  const beer = () => {
    const foam = "#fff9e8";
    return (
      disc(200, 208, 152, BLUE) +
      spark(48, 50, 12) +
      spark(356, 56, 12) +
      fstar(48, 356, 15, RED) +
      dots(352, 350) +
      figure([
        arm("M266 196Q338 196 338 252Q338 308 266 308", "#dfeae2", 22),
        pt(R(86, 332, 188, 28, 10), "#dfeae2", {
          dx: 8,
          dy: 6,
          dark: "#9fb9bb",
        }),
        pt(R(92, 150, 176, 196, 14), MUSTARD, { dx: 16, dy: 0, hi: 9 }),
      ]) +
      line("M150 214V318M208 214V318", 5, shade(MUSTARD, -0.3)) +
      line("M92 332H268", 5) +
      `<circle cx="116" cy="304" r="6" fill="none" stroke="${CREAM}" stroke-width="4"/>` +
      `<circle cx="244" cy="296" r="5" fill="none" stroke="${CREAM}" stroke-width="4"/>` +
      `<circle cx="236" cy="316" r="3.5" fill="none" stroke="${CREAM}" stroke-width="3"/>` +
      figure([
        pt(
          P(
            "M118 146L96 60L146 112L152 24L188 104L202 16L222 104L254 26L256 114L302 64L282 148Z"
          ),
          foam,
          { dark: PINK, dx: 9, dy: 0 }
        ),
        pt(R(84, 150, 34, 84, 17), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
        pt(R(232, 150, 30, 48, 15), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
        pt(E(112, 148, 32, 26), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
        pt(E(158, 142, 34, 26), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
        pt(E(210, 142, 34, 26), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
        pt(E(256, 148, 30, 26), foam, { dark: "#d9c79c", dx: 5, dy: 6 }),
      ]) +
      eye(150, 226, 21, { px: 4, py: 4, lid: 0.3, lidColor: MUSTARD }) +
      eye(212, 226, 21, { px: -2, py: 4, lid: 0.3, lidColor: MUSTARD }) +
      line("M124 198L170 210M238 198L192 210", 9) +
      grin(181, 266, 44, 20, { teeth: 0.5, gaps: 6 }) +
      whip(262, 300, 180, { length: 18, count: 3, gap: 8 })
    );
  };

  const wine = () => {
    const glass = "#e9f0e4";
    const deep = "#8c1a32";
    return (
      rose(84, 300, 19) +
      rose(316, 300, 19) +
      fstar(62, 84, 16) +
      fstar(92, 176, 10, TEAL) +
      dots(330, 190) +
      spark(60, 372, 10) +
      spark(342, 372, 10) +
      /* what did not stay in the glass */
      inked(
        P("M236 70Q262 20 318 30Q292 44 300 72Q326 60 344 84Q306 86 290 110Z"),
        deep,
        { dx: 6, dy: 6 },
        7
      ) +
      shape(dropPath(346, 130, 10), deep, 4.5) +
      shape(dropPath(318, 152, 7), deep, 4) +
      figure([
        arm("M200 200V338", glass, 12),
        pt(E(200, 346, 68, 15), glass, { dx: 8, dy: 6, dark: "#a9c2b4" }),
        pt(
          P(
            "M112 50H288Q300 152 254 188Q228 206 200 206Q172 206 146 188Q100 152 112 50Z"
          ),
          glass,
          { dx: 0, dy: 0 }
        ),
      ]) +
      tint(
        P(
          "M120 104Q150 90 180 104T240 104T281 100Q284 150 246 180Q224 196 200 196Q176 196 154 180Q116 150 120 104Z"
        ),
        deep,
        { dx: 14, dy: 8, dark: "#5c0f22" }
      ) +
      line("M120 104Q150 90 180 104T240 104T281 100", 6) +
      line("M128 62Q126 80 128 92", 6, CREAM) +
      eye(166, 138, 19, { py: 7, lid: 0.6, lidColor: TEAL }) +
      eye(234, 138, 19, { py: 7, lid: 0.6, lidColor: TEAL }) +
      shape(
        "M178 172Q190 162 200 168Q210 162 222 172Q210 188 200 188Q190 188 178 172Z",
        PINK,
        4.5
      ) +
      line("M180 173Q200 178 220 173", 3) +
      dot(250, 168, 3.5, CREAM) +
      inked(P(heartPath(200, 262, 38)), RED, { dx: 7, dy: 6, hi: 5 }, 8)
    );
  };

  const whisky = () =>
    disc(200, 214, 146, MUSTARD) +
    fstar(50, 60, 16, RED) +
    dots(350, 348) +
    spark(46, 352, 12) +
    spark(346, 96, 10) +
    scaled(
      turned(
        /* the cork has had enough */
        line("M176 40L160 20M224 40L240 20M200 36V14", 6) +
          turned(
            inked(R(184, -4, 36, 32, 7), "#d6a565", { dx: 6, dy: 4 }, 7),
            28,
            250,
            20
          ) +
          figure([
            pt(R(168, 56, 64, 22, 7), "#2f7d53", { dx: 5, dy: 4 }),
            pt(
              P("M124 196Q124 142 176 130V70H224V130Q276 142 276 196Z"),
              "#2f7d53",
              { dx: 14, dy: 0 }
            ),
            pt(R(124, 176, 152, 190, 18), "#2f7d53", { dx: 14, dy: 6, hi: 8 }),
          ]) +
          line("M176 96H224", 5) +
          line("M146 196Q150 160 180 148", 6, shade("#2f7d53", 0.55)) +
          inked(
            R(136, 222, 128, 106, 8),
            CREAM,
            { dx: 8, dy: 6, dark: "#d9c79c" },
            6
          ) +
          eye(176, 258, 18, { px: 5, py: 6, lid: 0.5 }) +
          eye(226, 254, 22, { px: -7, py: 7, lid: 0.28 }) +
          line("M170 300Q184 292 198 300T228 296", 6) +
          shape("M204 300q10 -2 16 -4q6 22 -8 24q-12 0 -8 -20z", PINK, 4.5) +
          dot(152, 284, 7, PINK, 0.8) +
          dot(250, 282, 7, PINK, 0.8) +
          shape(diamondPath(200, 348, 8, 11), MUSTARD, 3.5) +
          dot(176, 348, 3.5, MUSTARD) +
          dot(224, 348, 3.5, MUSTARD),
        11
      ),
      0.93,
      200,
      380
    ) +
    `<circle cx="96" cy="128" r="11" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>` +
    `<circle cx="70" cy="160" r="7" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="118" cy="96" r="6" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>`;

  const coffee = () =>
    shape(star(200, 204, 192, 148, 14, 0.2), MUSTARD, 6) +
    line("M54 214q12 10 0 22t0 22M346 210q-12 10 0 22t0 22", 6) +
    turned(shape(boltPath(112, 78, 1.05), RED, 5), -24, 112, 78) +
    shape(boltPath(196, 60, 1.25), RED, 5) +
    turned(shape(boltPath(284, 78, 1.05), RED, 5), 24, 284, 78) +
    inked(E(192, 338, 136, 22), CREAM, { dx: 10, dy: 8, dark: "#d9c79c" }, 8) +
    figure([
      arm("M284 190Q350 186 344 238Q338 286 268 280", BLUE, 20),
      pt(P("M90 150H290L270 294Q264 330 228 330H152Q116 330 110 294Z"), BLUE, {
        dx: 14,
        dy: 6,
        hi: 8,
      }),
    ]) +
    inked(E(190, 150, 100, 24), CREAM, { dx: 0, dy: 0 }, 8) +
    blob(190, 152, 84, 15, "#4a2a18") +
    blob(166, 149, 22, 4, "#8a5a34") +
    eye(150, 218, 31, { px: 3, py: 2 }) +
    eye(228, 214, 25, { px: -2, py: 3 }) +
    dot(153, 220, 15.5, CREAM) +
    dot(226, 217, 12.5, CREAM) +
    dot(153, 220, 6, INK) +
    dot(226, 217, 5, INK) +
    line(
      "M126 204l12 8M172 198l-8 10M130 236l10 -6M246 200l-7 8M210 228l8 -5",
      3,
      RED
    ) +
    inked(R(146, 262, 88, 30, 11), CREAM, { dx: 0, dy: 0 }, 6) +
    line("M146 277H234M164 262V292M182 262V292M200 262V292M218 262V292", 4) +
    shape(dropPath(104, 206, 8), CREAM, 4) +
    shape(dropPath(268, 180, 7), CREAM, 4);

  const energy = () => {
    const can = "#2f2927";
    return (
      shape(star(200, 204, 190, 142, 12, 0.1), PINK, 6) +
      shape(boltPath(60, 92, 0.6), MUSTARD, 4.5) +
      shape(boltPath(344, 300, 0.6), MUSTARD, 4.5) +
      spark(344, 84, 12) +
      spark(58, 318, 12) +
      /* what the squeeze pushes out */
      inked(
        P("M184 76Q170 26 118 22Q150 44 156 82Z"),
        TEAL,
        { dx: 5, dy: 4 },
        7
      ) +
      inked(
        P("M196 72Q196 28 214 6Q230 36 222 74Z"),
        TEAL,
        { dx: 5, dy: 4 },
        7
      ) +
      inked(
        P("M228 78Q250 36 296 36Q264 56 256 88Z"),
        TEAL,
        { dx: 5, dy: 4 },
        7
      ) +
      shape(dropPath(102, 52, 8), TEAL, 4) +
      shape(dropPath(308, 70, 8), TEAL, 4) +
      line("M134 150Q76 150 84 196Q88 214 130 216", 10) +
      line("M266 150Q324 150 316 196Q312 214 270 216", 10) +
      figure([
        pt(
          P(
            "M130 86L138 152L174 198L160 216L176 236L136 280L132 334Q200 356 268 334L264 280L224 236L240 216L226 198L262 152L270 86Z"
          ),
          can,
          { dx: 10, dy: 0, dark: "#151110", hi: 7 }
        ),
      ]) +
      line("M176 198L210 208M224 236L192 224M160 216H186", 5, STEEL) +
      inked(E(200, 86, 70, 17), STEEL, { dx: 8, dy: 5 }, 8) +
      blob(206, 86, 26, 8, INK) +
      shape("M168 80h22v10h-22z", "#7f8f90", 3.5) +
      shape(boltPath(200, 292, 0.78), MUSTARD, 4) +
      eye(170, 142, 26, { px: 8, py: 8 }) +
      eye(234, 136, 31, { px: -9, py: 9 }) +
      dot(178, 150, 13, CREAM) +
      dot(225, 145, 15.5, CREAM) +
      dot(178, 150, 5.5, INK) +
      dot(225, 145, 6.5, INK) +
      line("M150 132l10 7M254 118l-9 9M250 156l-10 -5", 3, RED) +
      shape("M186 176q14 -8 28 0q-4 16 -14 16t-14 -16z", "#4d0f1c", 5) +
      inked(E(146, 216, 26, 19), CREAM, { dx: 5, dy: 5 }, 6) +
      line("M150 204q10 10 0 24M136 206q8 10 0 20", 3.5) +
      inked(E(254, 216, 26, 19), CREAM, { dx: 5, dy: 5 }, 6) +
      line("M250 204q-10 10 0 24M264 206q-8 10 0 20", 3.5)
    );
  };

  const pill = () =>
    disc(200, 200, 156, "#2b2523") +
    spark(44, 48, 12) +
    spark(356, 352, 12) +
    dots(350, 52) +
    dots(50, 350) +
    turned(
      /* everything it was holding in */
      shape(star(200, 200, 30, 13, 5), MUSTARD, 5) +
        shape(star(186, 118, 22, 10, 5), MUSTARD, 4.5) +
        shape(star(218, 288, 22, 10, 5), MUSTARD, 4.5) +
        shape(star(226, 52, 15, 7, 5), CREAM, 4) +
        shape(star(176, 350, 15, 7, 5), CREAM, 4) +
        shape(circle(214, 150, 10), TEAL, 4) +
        shape(circle(180, 250, 10), PINK, 4) +
        shape(circle(196, 76, 8), PINK, 4) +
        shape(circle(206, 326, 8), TEAL, 4) +
        dot(170, 168, 5, CREAM) +
        dot(232, 236, 5, CREAM) +
        dot(228, 104, 4, MUSTARD) +
        dot(170, 300, 4, MUSTARD) +
        turned(
          inked(P("M150 138H92A62 62 0 0 0 92 262H150Z"), CREAM, {
            dx: 4,
            dy: 14,
            dark: "#d2bd8e",
          }) +
            inked(E(150, 200, 15, 62), "#4d0f1c", { flat: true }, 8) +
            eye(72, 186, 15, { px: 5, py: 2 }) +
            eye(112, 186, 15, { px: 5, py: 2 }) +
            line("M54 164L84 170M130 164L100 170", 6) +
            grin(92, 218, 26, 12, { teeth: 0.5, gaps: 4, sw: 5 }),
          8,
          150,
          200
        ) +
        turned(
          inked(P("M250 138H308A62 62 0 0 1 308 262H250Z"), RED, {
            dx: 4,
            dy: 14,
            hi: 7,
          }) +
            inked(E(250, 200, 15, 62), "#4d0f1c", { flat: true }, 8) +
            eye(288, 186, 16, { px: -6, py: 3 }) +
            eye(330, 186, 16, { px: -6, py: 3 }) +
            line("M270 160L298 168M348 160L320 168", 6) +
            shape("M296 220q13 -10 26 0q-2 20 -13 20t-13 -20z", "#4d0f1c", 5),
          -8,
          250,
          200
        ),
      -40
    );

  const dice = () => {
    /* a cube seen from the front, a little from above and from the right */
    const die = (size, depth, colors, face) => {
      const rise = depth * 0.7;
      return (
        figure([
          pt(
            P(`M0 0L${depth} ${-rise}H${size + depth}L${size} 0Z`),
            colors[1],
            {
              flat: true,
            }
          ),
          pt(
            P(
              `M${size} 0L${size + depth} ${-rise}V${size - rise}L${size} ${size}Z`
            ),
            colors[2],
            { flat: true }
          ),
          pt(R(0, 0, size, size, size * 0.1), colors[0], { dx: 8, dy: 8 }),
        ]) +
        line(
          `M4 0H${size}V${size - 4}M${size} 0L${size + depth - 2} ${-rise + 2}`,
          6
        ) +
        face
      );
    };
    const tilted = (angle, pips, color) =>
      pips
        .map(
          ([x, y]) =>
            `<ellipse cx="${x}" cy="${y}" rx="11" ry="6.5" fill="${color}" transform="rotate(${angle} ${x} ${y})"/>`
        )
        .join("");
    const dark = "#2f2927";
    return (
      figure([
        pt(P(flamePath(96, 372, 64, 250)), RED, {
          dark: "#8e1622",
          dx: 8,
          dy: 0,
        }),
        pt(P(flamePath(206, 372, 84, 352)), RED, {
          dark: "#8e1622",
          dx: 8,
          dy: 0,
        }),
        pt(P(flamePath(312, 372, 62, 230)), RED, {
          dark: "#8e1622",
          dx: 8,
          dy: 0,
        }),
      ]) +
      shape(flamePath(98, 372, 34, 150), MUSTARD, 5) +
      shape(flamePath(310, 372, 32, 140), MUSTARD, 5) +
      shape(flamePath(204, 150, 30, 86), MUSTARD, 5) +
      spark(48, 60, 13) +
      spark(350, 76, 13) +
      dots(60, 130) +
      `<g transform="translate(222 74) rotate(14)">` +
      die(
        118,
        30,
        [dark, "#4a413d", "#191514"],
        tilted(-24, [[74, -11]], CREAM) +
          tilted(
            60,
            [
              [133, 26],
              [133, 76],
            ],
            CREAM
          ) +
          eye(59, 44, 27, { px: -5, py: 5, iris: MUSTARD }) +
          line("M26 12L92 14", 9) +
          grin(59, 82, 36, 13, { fangs: true, teeth: 0, sw: 5 })
      ) +
      "</g>" +
      `<g transform="translate(36 214) rotate(-9)">` +
      die(
        154,
        40,
        [CREAM, "#fffdf2", "#d2bd8e"],
        tilted(
          -24,
          [
            [60, -15],
            [102, -15],
            [144, -15],
          ],
          INK
        ) +
          tilted(
            60,
            [
              [174, 26],
              [174, 100],
            ],
            INK
          ) +
          dot(44, 46, 19, INK) +
          dot(110, 46, 19, INK) +
          dot(39, 40, 6, CREAM) +
          dot(105, 40, 6, CREAM) +
          grin(77, 88, 54, 24, { teeth: 0.42, gaps: 6, fangs: true })
      ) +
      "</g>"
    );
  };

  const cards = () => {
    const club = (x, y, s) =>
      fill(
        circle(x, y - s * 0.55, s * 0.5) +
          circle(x - s * 0.55, y + s * 0.2, s * 0.5) +
          circle(x + s * 0.55, y + s * 0.2, s * 0.5) +
          `M${x} ${y}L${x + s * 0.4} ${y + s * 1.1}H${x - s * 0.4}Z`,
        INK
      );
    const pips = [
      fill(heartPath(172, 134, 13), RED),
      club(172, 132, 12),
      fill(diamondPath(172, 132, 11, 15), RED),
      fill(heartPath(172, 134, 13), RED),
      fill(spadePath(172, 132, 12), INK),
    ];
    const card = (angle, i) =>
      turned(
        inked(
          R(148, 104, 104, 172, 11),
          CREAM,
          { dx: 5, dy: 5, dark: "#d2bd8e" },
          7
        ) +
          pips[i] +
          (i === 4
            ? fill(spadePath(200, 184, 44), INK) +
              eye(200, 190, 15, { iris: RED, sw: 0 }) +
              turned(fill(spadePath(172, 132, 12), INK), 180, 200, 190)
            : ""),
        angle,
        200,
        372
      );
    return (
      rays(200, 176, 156, 190, 22, MUSTARD, 0.07) +
      disc(200, 176, 150, TEAL) +
      [-33, -16.5, 0, 16.5, 33].map(card).join("") +
      /* a ribbon with nothing to say */
      figure(
        [
          pt(P("M74 330L40 318L52 344L36 368L76 362Z"), shade(MUSTARD, -0.3), {
            flat: true,
          }),
          pt(
            P("M326 330L360 318L348 344L364 368L324 362Z"),
            shade(MUSTARD, -0.3),
            {
              flat: true,
            }
          ),
          pt(P("M66 316Q200 286 334 316V362Q200 332 66 362Z"), MUSTARD, {
            dx: 0,
            dy: 8,
          }),
        ],
        7
      ) +
      fill(diamondPath(200, 322, 7, 10), INK) +
      dot(170, 325, 4, INK) +
      dot(230, 325, 4, INK) +
      dot(144, 330, 3, INK) +
      dot(256, 330, 3, INK) +
      fstar(46, 62, 15, RED) +
      fstar(354, 62, 15, RED) +
      dots(40, 250) +
      dots(360, 250)
    );
  };

  const chip = () => {
    const wing = () =>
      inked(
        P(
          "M124 192Q92 118 20 86Q24 128 44 150Q24 154 22 180Q48 188 60 202Q42 210 46 234Q76 234 92 246Q84 260 94 276Q120 264 132 244Z"
        ),
        CREAM,
        { dx: 6, dy: 6, dark: "#a9c2c8" }
      ) + line("M48 150Q86 162 114 198M62 202Q92 208 118 226", 4.5);
    return (
      cloud(
        [
          [84, 318, 40, 24],
          [128, 330, 34, 20],
          [50, 334, 26, 16],
        ],
        "#8fb4cf",
        { dx: 6, dy: 6 },
        6
      ) +
      cloud(
        [
          [318, 322, 38, 22],
          [276, 334, 30, 18],
          [352, 336, 24, 15],
        ],
        "#8fb4cf",
        { dx: 6, dy: 6 },
        6
      ) +
      fstar(60, 56, 15) +
      fstar(340, 56, 15) +
      dots(200, 366) +
      spark(112, 36, 9) +
      spark(288, 36, 9) +
      wing() +
      mirror(wing()) +
      `<ellipse cx="200" cy="82" rx="54" ry="15" fill="none" stroke="${INK}" stroke-width="19"/>` +
      `<ellipse cx="200" cy="82" rx="54" ry="15" fill="none" stroke="${MUSTARD}" stroke-width="9"/>` +
      inked(E(200, 216, 100), RED, { dx: 8, dy: 8, dark: "#8e1622" }) +
      `<circle cx="200" cy="216" r="86" fill="none" stroke="${CREAM}" stroke-width="24" stroke-dasharray="30 37.54" transform="rotate(-13 200 216)"/>` +
      `<circle cx="200" cy="216" r="70" fill="${CREAM}" stroke="${INK}" stroke-width="6"/>` +
      `<circle cx="200" cy="216" r="60" fill="none" stroke="${RED}" stroke-width="3.5" stroke-dasharray="3 9" stroke-linecap="round"/>` +
      eye(176, 204, 17, { px: 5, py: 4, lid: 0.42, lidColor: PINK }) +
      eye(224, 204, 17, { px: 5, py: 4, lid: 0.42, lidColor: PINK }) +
      line("M154 182L190 184M246 182L210 184", 6) +
      grin(200, 232, 30, 14, { teeth: 0.5, gaps: 5, sw: 5 }) +
      shape("M209 232h11v8h-11z", MUSTARD, 3)
    );
  };

  const slots = () => {
    const coin = (x, y, r = 15) =>
      shape(circle(x, y, r), MUSTARD, 4.5) +
      `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="${shade(MUSTARD, -0.4)}" stroke-width="3"/>`;
    return (
      fstar(48, 70, 16, RED) +
      dots(48, 200) +
      spark(350, 40, 12) +
      spark(356, 300, 10) +
      coin(52, 300, 13) +
      coin(346, 356, 13) +
      /* the arm you pull */
      line("M280 244H326V124", 26) +
      line("M280 244H326V124", 12, STEEL) +
      inked(E(326, 110, 24), RED, { dx: 6, dy: 6, hi: 5 }, 8) +
      figure([
        pt(P("M104 110Q104 34 186 34Q268 34 268 110Z"), RED, {
          dx: 10,
          dy: 4,
          hi: 7,
        }),
        pt(R(70, 334, 232, 34, 10), MUSTARD, { dx: 8, dy: 8 }),
        pt(R(86, 98, 200, 246, 20), TEAL, { dx: 14, dy: 8, hi: 8 }),
      ]) +
      line("M86 334H286", 6) +
      line("M104 104H268", 6) +
      eye(160, 72, 19, { px: 4, py: 5, lid: 0.3, lidColor: RED }) +
      eye(212, 72, 19, { px: 4, py: 5, lid: 0.3, lidColor: RED }) +
      line("M136 46L176 54M236 46L196 54", 7) +
      inked(
        R(104, 122, 164, 86, 9),
        CREAM,
        { dx: 6, dy: 6, dark: "#d2bd8e" },
        7
      ) +
      line("M159 122V208M213 122V208", 5) +
      /* cherries, a bell and a star */
      line("M124 176Q126 150 140 144Q138 160 142 172", 4, GREEN) +
      shape(circle(123, 180, 10), RED, 4) +
      shape(circle(143, 176, 10), RED, 4) +
      shape(
        "M168 182Q174 176 174 162Q174 146 186 146Q198 146 198 162Q198 176 204 182Z",
        MUSTARD,
        4
      ) +
      dot(186, 188, 5, INK) +
      shape(star(240, 166, 20, 9, 5), RED, 4) +
      grin(186, 250, 66, 30, { lift: -6, teeth: 0.36, gaps: 7 }) +
      coin(160, 300) +
      coin(214, 296) +
      coin(186, 312, 17) +
      coin(140, 328) +
      coin(232, 326) +
      coin(186, 346, 16) +
      whip(280, 300, 180, { length: 20, count: 3, gap: 9 })
    );
  };

  const roulette = () => {
    const almond = "M20 200Q200 -30 380 200Q200 430 20 200Z";
    const clip = id();
    const wedges = ring(200, 200, 1, 16, (x, y, angle, i) => {
      const point = (a) =>
        `${(200 + Math.cos(a) * 99).toFixed(1)} ${(200 + Math.sin(a) * 99).toFixed(1)}`;
      return fill(
        `M200 200L${point(angle)}A99 99 0 0 1 ${point(angle + Math.PI / 8)}Z`,
        i === 12 ? GREEN : i % 2 ? RED : "#2b2523"
      );
    }).join("");
    const spokes = ring(200, 200, 99, 16, (x, y) => `M200 200L${x} ${y}`).join(
      ""
    );
    const lashes = [-66, -44, -22, 0, 22, 44, 66]
      .map((degrees) => {
        const a = ((degrees - 90) * Math.PI) / 180;
        const reach = 196 - Math.abs(degrees) * 0.55;
        const foot = [200 + Math.sin((degrees * Math.PI) / 180) * 178, 0];
        const t = (foot[0] - 20) / 360;
        foot[1] = 200 - 4 * 115 * t * (1 - t) + 6;
        return (
          `M${(foot[0] - 9).toFixed(1)} ${foot[1].toFixed(1)}` +
          `L${(foot[0] + Math.cos(a) * (reach - 130)).toFixed(1)} ${(foot[1] + Math.sin(a) * (reach - 130)).toFixed(1)}` +
          `L${(foot[0] + 9).toFixed(1)} ${foot[1].toFixed(1)}Z`
        );
      })
      .join("");
    return (
      `<path d="${lashes}" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      dots(52, 60) +
      dots(348, 60) +
      fstar(56, 340, 15, MUSTARD) +
      fstar(344, 340, 15, MUSTARD) +
      spark(200, 372, 12) +
      inked(P(almond), CREAM, { dx: 0, dy: 10, dark: "#d2bd8e" }, 10) +
      `<clipPath id="${clip}"><path d="${almond}"/></clipPath>` +
      `<g clip-path="url(#${clip})">` +
      fill("M20 200Q200 -30 380 200Q200 30 20 200Z", TEAL) +
      line("M20 200Q200 30 380 200", 6) +
      line("M50 186l26 8M350 186l-26 8M62 222l20 -8M338 222l-20 -8", 3.5, RED) +
      `<circle cx="200" cy="200" r="110" fill="${MUSTARD}" stroke="${INK}" stroke-width="7"/>` +
      wedges +
      `<path d="${spokes}" fill="none" stroke="${INK}" stroke-width="3.5"/>` +
      `<circle cx="200" cy="200" r="99" fill="none" stroke="${INK}" stroke-width="5"/>` +
      `<circle cx="200" cy="200" r="50" fill="${MUSTARD}" stroke="${INK}" stroke-width="6"/>` +
      `<circle cx="200" cy="200" r="30" fill="${INK}"/>` +
      dot(190, 188, 9, CREAM) +
      `<circle cx="262" cy="150" r="11" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>` +
      "</g>" +
      `<path d="${almond}" fill="none" stroke="${INK}" stroke-width="10" ${ROUND}/>`
    );
  };

  const lollipop = () => {
    let swirl = "M200 136";
    for (let i = 1; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 5;
      const r = 6 + (i / 60) * 66;
      swirl += `L${(200 + Math.cos(a) * r).toFixed(1)} ${(136 + Math.sin(a) * r * 0.92).toFixed(1)}`;
    }
    const bow =
      "M196 286L150 262Q142 286 152 312ZM204 286L250 262Q258 286 248 312Z";
    return (
      inked(P(diamondPath(200, 190, 170, 182)), BLUE, { dx: 14, dy: 14 }, 6) +
      fstar(50, 58, 16) +
      fstar(350, 334, 16, RED) +
      dots(350, 60) +
      spark(54, 330, 13) +
      line("M200 240L196 384", 26) +
      line("M200 240L196 380", 12, CREAM) +
      inked(P(bow), TEAL, { dx: 5, dy: 5 }, 7) +
      inked(E(200, 288, 13, 15), TEAL, { dx: 4, dy: 4 }, 7) +
      figure([
        pt(R(150, 176, 100, 76, 26), PINK, { dx: 10, dy: 8, dark: "#c25e74" }),
        pt(E(200, 136, 96, 88), PINK, {
          dx: 12,
          dy: 10,
          dark: "#c25e74",
          hi: 8,
        }),
      ]) +
      `<path d="${swirl}" fill="none" stroke="${CREAM}" stroke-width="9" ${ROUND} opacity="0.9"/>` +
      blob(166, 150, 25, 27, INK) +
      blob(234, 150, 25, 27, INK) +
      fill(star(166, 152, 13, 5.5, 4), MUSTARD) +
      fill(star(234, 152, 13, 5.5, 4), MUSTARD) +
      fill("M200 176L212 198H188Z", INK) +
      line("M166 216H234", 5) +
      line("M180 204V232M200 204V236M220 204V232", 5) +
      line("M122 106Q130 76 156 62", 7, CREAM) +
      shape(dropPath(120, 238, 9), PINK, 4.5) +
      shape(dropPath(286, 226, 7), PINK, 4)
    );
  };

  const heart = () => {
    const s = 136;
    const cx = 200;
    const cy = 176;
    const crack = [
      [cx, cy - s * 0.35],
      [176, 160],
      [214, 196],
      [180, 232],
      [212, 262],
      [cx, cy + s * 0.9],
    ];
    const zig = (list) => list.map(([x, y]) => `L${x} ${y}`).join("");
    const left =
      `M${cx} ${cy + s * 0.9}C${cx - s * 1.5} ${cy - s * 0.1} ${cx - s * 0.8} ${cy - s * 1.1} ${cx} ${cy - s * 0.35}` +
      zig(crack.slice(1)) +
      "Z";
    const right =
      `M${cx} ${cy - s * 0.35}C${cx + s * 0.8} ${cy - s * 1.1} ${cx + s * 1.5} ${cy - s * 0.1} ${cx} ${cy + s * 0.9}` +
      zig(crack.slice(0, -1).reverse()) +
      "Z";
    return (
      rays(200, 184, 158, 196, 20, MUSTARD, 0.08) +
      dots(50, 346) +
      dots(350, 346) +
      spark(48, 52, 12) +
      spark(352, 52, 12) +
      turned(
        inked(P(left), RED, { dx: 10, dy: 10, dark: "#8e1622", hi: 8 }) +
          eye(142, 142, 23, { px: 7, py: 6, lid: 0.3, lidColor: RED }) +
          line("M116 118L160 106", 8) +
          line("M150 252Q170 238 190 248", 7),
        -5,
        200,
        300
      ) +
      turned(
        inked(P(right), RED, { dx: 12, dy: 10, dark: "#8e1622" }) +
          eye(256, 142, 23, { px: -7, py: 6, lid: 0.3, lidColor: RED }) +
          line("M282 118L238 106", 8),
        6,
        200,
        300
      ) +
      turned(
        inked(
          R(92, 176, 216, 50, 14),
          "#f4dcae",
          { dx: 4, dy: 8, dark: "#c9a86c" },
          7
        ) +
          inked(
            R(168, 176, 64, 50, 4),
            CREAM,
            { dx: 3, dy: 6, dark: "#d9c79c" },
            5
          ) +
          [112, 130, 148, 252, 270, 288]
            .map((x) => dot(x, 190, 3.2, INK) + dot(x, 212, 3.2, INK))
            .join(""),
        -14,
        200,
        200
      ) +
      shape(dropPath(124, 186, 10), BLUE, 4.5) +
      shape(dropPath(108, 232, 8), BLUE, 4) +
      shape(dropPath(288, 176, 10), BLUE, 4.5) +
      shape(dropPath(304, 230, 8), BLUE, 4)
    );
  };

  const draw = {
    cigarette,
    cigar,
    pipe,
    lighter,
    matches,
    mushroom,
    leaf,
    cocktail,
    beer,
    wine,
    whisky,
    coffee,
    energy,
    pill,
    dice,
    cards,
    chip,
    slots,
    roulette,
    lollipop,
    heart,
  };

  return {
    name: "vices",
    cards: Object.fromEntries(
      Object.entries(draw).map(([name, make]) => {
        uid = 0;
        return [name, paper(name) + make()];
      })
    ),
  };
};
