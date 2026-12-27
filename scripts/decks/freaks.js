/* The "freaks" deck: absurd mash-up characters drawn as pop-art stickers, each
   with a white halo and a drop shadow, on a loud patterned background. */
module.exports = (kit) => {
  const {
    INK,
    ROUND,
    circle,
    shade,
    both,
    E,
    R,
    P,
    part,
    limb,
    twin,
    body,
    line,
    shape,
    dot,
    blob,
    eye,
    smile,
    mouth,
    fang,
    ring,
    star,
  } = kit;

  /* ---------- backgrounds ---------- */

  const flat = (color) => `<rect width="400" height="400" fill="${color}"/>`;

  /* a sunburst of wedges around a point */
  const rays = (
    base,
    color,
    { count = 12, cx = 200, cy = 200, start = 0 } = {}
  ) => {
    const at = (angle) =>
      `${(cx + Math.cos(angle) * 620).toFixed(1)} ${(cy + Math.sin(angle) * 620).toFixed(1)}`;
    const wedges = Array.from({ length: count }, (_, i) => {
      const angle = start + (i / count) * Math.PI * 2;
      return `M${cx} ${cy}L${at(angle)}L${at(angle + Math.PI / count)}Z`;
    }).join("");
    return flat(base) + `<path d="${wedges}" fill="${color}"/>`;
  };

  /* printed dots that swell across the card */
  const halftone = (
    base,
    color,
    { step = 40, max = 13, mode = "diagonal" } = {}
  ) => {
    const dots = [];
    for (let row = 0; row * (step / 2) <= 400 + step; row++) {
      for (let column = 0; column * step <= 400 + step; column++) {
        const x = column * step + (row % 2 ? step / 2 : 0);
        const y = row * (step / 2);
        const amount =
          mode === "radial"
            ? Math.hypot(x - 200, y - 200) / 283
            : mode === "down"
              ? y / 400
              : (x + y) / 800;
        const radius = max * Math.min(1, Math.max(0, amount));
        if (radius >= 1.2) dots.push(circle(x, y, +radius.toFixed(1)));
      }
    }
    return flat(base) + `<path d="${dots.join("")}" fill="${color}"/>`;
  };

  const zigzag = (
    base,
    color,
    { period = 100, amp = 34, gap = 84, width = 40 } = {}
  ) => {
    let d = "";
    for (let y = -gap; y <= 400 + gap; y += gap) {
      d += `M${-period} ${y}`;
      for (
        let x = -period / 2, up = true;
        x <= 400 + period;
        x += period / 2, up = !up
      ) {
        d += `L${x} ${up ? y - amp : y + amp}`;
      }
    }
    return (
      flat(base) +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="miter"/>`
    );
  };

  const stripes = (base, color, { width = 32, angle = -45 } = {}) => {
    let d = "";
    for (let x = -240; x < 640; x += width * 2)
      d += `M${x} -240h${width}v880h${-width}Z`;
    return (
      flat(base) +
      `<path d="${d}" fill="${color}" transform="rotate(${angle} 200 200)"/>`
    );
  };

  const rings = (base, color, { cx = 200, cy = 200, step = 34 } = {}) => {
    let d = "";
    for (let radius = step * 1.5; radius < 620; radius += step * 2) {
      d += circle(cx, cy, radius) + circle(cx, cy, radius - step);
    }
    return flat(base) + `<path d="${d}" fill="${color}" fill-rule="evenodd"/>`;
  };

  const checker = (base, color, { size = 50, angle = 0 } = {}) => {
    let d = "";
    for (let row = -3; row * size < 560; row++) {
      for (let column = -3; column * size < 560; column++) {
        if ((row + column) % 2 === 0) {
          d += `M${column * size} ${row * size}h${size}v${size}h${-size}Z`;
        }
      }
    }
    return (
      flat(base) +
      `<path d="${d}" fill="${color}" transform="rotate(${angle} 200 200)"/>`
    );
  };

  /* the comic-book explosion behind a character */
  const pow = (
    color,
    {
      cx = 200,
      cy = 200,
      outer = 196,
      inner = 150,
      points = 14,
      start = -1.3,
    } = {}
  ) => {
    const d = star(cx, cy, outer, inner, points, start);
    return (
      `<path d="${d}" fill="${INK}" opacity="0.35" transform="translate(8 10)"/>` +
      `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`
    );
  };

  const sparkle = (x, y, radius, color = "#ffffff") =>
    `<path d="${star(x, y, radius, radius * 0.28, 4)}" fill="${color}"/>`;

  /* ---------- stickers ---------- */

  const paint = (parts, color, extra) =>
    parts
      .map(({ shape: source, grow = 0, width }) =>
        source.replace(
          "@",
          width
            ? `fill="none" stroke="${color}" stroke-width="${width + extra}" ${ROUND}`
            : `fill="${color}" stroke="${color}" stroke-width="${grow + extra}" ${ROUND}`
        )
      )
      .join("");

  /*
   * A card is a background and layers of { parts, top, sw, halo, t }: every
   * layer casts a shadow and gets a white halo under all of the ink, then its
   * parts are outlined together and its details go on top.
   */
  const scene = (background, layers, extras = "") => {
    const all = layers.map((layer) => ({
      sw: 10,
      halo: 11,
      t: "",
      top: "",
      ...layer,
    }));
    const wrap = ({ t }, content) =>
      t ? `<g transform="${t}">${content}</g>` : content;
    const under = (color) =>
      all
        .filter((layer) => layer.halo)
        .map((layer) =>
          wrap(layer, paint(layer.parts, color, (layer.sw + layer.halo) * 2))
        )
        .join("");
    return (
      background +
      `<g opacity="0.3" transform="translate(7 9)">${under("#000000")}</g>` +
      under("#ffffff") +
      all
        .map((layer) => wrap(layer, body(layer.parts, layer.sw) + layer.top))
        .join("") +
      extras
    );
  };

  /* a small eye, for faces the kit's eye would be too heavy for */
  const peep = (x, y, r, { px = 0, py = 0, sw = 4, white = "#ffffff" } = {}) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${white}" stroke="${INK}" stroke-width="${sw}"/>` +
    dot(x + px, y + py, r * 0.5, INK);

  const fill = (d, color, opacity = 1) =>
    `<path d="${d}" fill="${color}" opacity="${opacity}"/>`;

  const scaled = (content, factor, cx, cy) =>
    `<g transform="translate(${cx} ${cy}) scale(${factor}) translate(${-cx} ${-cy})">${content}</g>`;

  const turned = (source, angle, cx, cy) =>
    `<g transform="rotate(${angle} ${cx} ${cy})">${source}</g>`;

  const lerp = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const points = (list) =>
    "M" +
    list.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") +
    "Z";

  /* ---------- the cast ---------- */

  const ufocow = () => {
    const metal = "#c9d1e6";
    return scene(
      halftone("#1b1f7a", "#3c42d6", { mode: "radial", max: 12 }) +
        sparkle(52, 60, 16) +
        sparkle(352, 52, 11) +
        sparkle(40, 250, 10) +
        sparkle(362, 290, 15) +
        fill("M140 170L62 400H338L260 170Z", "#e4ff3a", 0.92) +
        fill("M172 170L132 400H268L228 170Z", "#fbffb8", 0.8),
      [
        {
          parts: [
            part(E(200, 112, 74, 70), "#9df3ff"),
            part(E(200, 152, 152, 44), metal),
          ],
          top:
            blob(200, 86, 25, 20, "#5fd94f") +
            dot(190, 84, 6, INK) +
            dot(210, 84, 6, INK) +
            line("M150 92Q156 66 180 56", 7, "#ffffff", 0.85) +
            fill(
              "M56 166A152 44 0 0 0 344 166A160 30 0 0 1 56 166Z",
              shade(metal, -0.22)
            ) +
            [72, 115, 158, 200, 242, 285, 328]
              .map((x, i) =>
                dot(
                  x,
                  150 - Math.abs(x - 200) * 0.06,
                  8,
                  i % 2 ? "#ff2e93" : "#ffe14d"
                )
              )
              .join(""),
        },
        {
          sw: 7,
          halo: 0,
          t: "rotate(-14 200 300)",
          parts: [
            limb("M146 292Q122 284 120 310", "#ffffff", 5),
            limb("M166 320L160 356", "#ffffff", 12),
            limb("M186 328L185 364", "#ffffff", 12),
            limb("M212 328L216 364", "#ffffff", 12),
            limb("M232 320L240 354", "#ffffff", 12),
            part(E(200, 334, 13, 9), "#ff9ebb"),
            part(E(236, 250, 11, 6), "#ff9ebb"),
            part(E(278, 252, 11, 6), "#ff9ebb"),
            part(E(196, 298, 54, 35), "#ffffff"),
            part(E(257, 270, 27, 24), "#ffffff"),
          ],
          top:
            blob(178, 290, 18, 13, INK) +
            blob(214, 312, 12, 8, INK) +
            blob(160, 312, 8, 6, INK) +
            blob(262, 282, 17, 11, "#ff9ebb") +
            dot(256, 283, 2.5, INK) +
            dot(268, 283, 2.5, INK) +
            peep(247, 263, 7, { py: -1 }) +
            peep(267, 263, 7, { py: -1 }),
        },
      ]
    );
  };

  const brainjar = () => {
    const pink = "#ff7eb6";
    const metal = "#5a3fc0";
    return scene(rays("#c8ff1a", "#98e000", { count: 14 }), [
      {
        parts: [
          part(R(125, 36, 150, 42, 10), metal),
          part(R(88, 72, 224, 262, 46), "#d4f7ff"),
          part(R(104, 322, 192, 42, 12), metal),
        ],
        top:
          `<rect x="102" y="110" width="196" height="208" rx="34" fill="#8fe6fa"/>` +
          line("M140 57H260", 6, shade(metal, 0.35)) +
          line("M124 343H276", 6, shade(metal, 0.35)) +
          `<circle cx="268" cy="140" r="9" fill="none" stroke="#ffffff" stroke-width="4"/>` +
          `<circle cx="136" cy="292" r="7" fill="none" stroke="#ffffff" stroke-width="4"/>` +
          `<circle cx="252" cy="118" r="5" fill="none" stroke="#ffffff" stroke-width="3"/>`,
      },
      {
        sw: 7,
        halo: 0,
        parts: [
          limb("M200 255Q196 282 208 300", "#ffa3cd", 12),
          part(E(200, 205, 64, 50), pink),
          ...ring(200, 205, 1, 9, (x, y, a) =>
            part(E(200 + Math.cos(a) * 58, 205 + Math.sin(a) * 46, 23), pink)
          ),
        ],
        top:
          [
            "M200 140Q192 160 200 178",
            "M148 172Q166 158 180 176",
            "M222 172Q240 158 256 176",
            "M132 212Q146 200 152 220",
            "M270 212Q256 200 250 222",
            "M160 258Q176 248 190 260",
            "M214 260Q230 248 246 256",
          ]
            .map((d) => line(d, 5, "#c2185b"))
            .join("") +
          eye(173, 212, 21, { px: 4, py: 3 }) +
          eye(229, 212, 21, { px: -4, py: 3 }) +
          smile(201, 242, 13, 5, 6),
      },
      {
        halo: 0,
        parts: [],
        top:
          line("M113 125V255", 10, "#ffffff", 0.75) +
          line("M113 280V296", 10, "#ffffff", 0.75),
      },
    ]);
  };

  const eyewalker = () => {
    const skin = "#ffc48a";
    return scene(zigzag("#ff2e93", "#c9006b"), [
      {
        parts: [
          ...twin(limb("M168 272Q164 310 152 338", skin, 14)),
          ...twin(part(E(138, 350, 38, 19), "#ffd60a")),
          ...twin(limb("M86 185Q52 172 44 138", skin, 12)),
          ...twin(part(E(43, 132, 13), skin)),
          part(E(200, 165, 120), "#ffffff"),
        ],
        top:
          [
            "M92 118Q116 128 124 150",
            "M302 96Q288 118 270 122",
            "M92 222Q120 222 134 204",
            "M308 228Q288 228 276 210",
            "M150 62Q160 80 152 94",
          ]
            .map((d) => line(d, 4, "#ff4d4d"))
            .join("") +
          `<circle cx="208" cy="172" r="64" fill="#1e90ff" stroke="${INK}" stroke-width="7"/>` +
          ring(208, 172, 46, 12, (x, y, a) =>
            line(
              `M${x} ${y}L${Math.round(208 + Math.cos(a) * 58)} ${Math.round(172 + Math.sin(a) * 58)}`,
              4,
              "#8ecbff"
            )
          ).join("") +
          dot(208, 172, 32, INK) +
          dot(190, 152, 13, "#ffffff") +
          dot(226, 190, 6, "#ffffff") +
          both(line("M112 348H140", 5)) +
          both(blob(160, 352, 12, 10, "#ffffff")),
      },
    ]);
  };

  const toaster = () => {
    const chrome = "#d8e6f3";
    const toastShape =
      "M-34 40V-8Q-48 -14 -44 -30Q-38 -46 0 -46Q38 -46 44 -30Q48 -14 34 -8V40Z";
    const toast = (x, y, angle) =>
      `<g transform="translate(${x} ${y}) rotate(${angle})">${P(toastShape)}</g>`;
    const crumb = (x, y, angle) =>
      `<g transform="translate(${x} ${y}) rotate(${angle}) scale(0.68)">${fill(toastShape, "#ffd68f")}</g>`;
    /* an open pincer, its wrist at the bottom */
    const claw =
      "M52 196C22 178 16 138 40 112L50 150L72 122C96 146 92 184 66 198Z";
    return scene(rays("#ff3b30", "#d1001f", { cy: 235 }), [
      {
        sw: 8,
        parts: [part(toast(120, 84, -24), "#c97b2a")],
        top: crumb(120, 84, -24),
      },
      {
        parts: [
          part(toast(215, 138, 8), "#c97b2a"),
          ...twin(limb("M104 262Q62 256 58 204", "#55607a", 14)),
          ...twin(part(P(claw), "#ffd60a", 4)),
          ...twin(part(E(140, 338, 24, 10), "#55607a")),
          part(R(304, 200, 26, 18, 6), "#ffd60a"),
          part(R(92, 150, 216, 176, 42), chrome),
        ],
        top:
          crumb(215, 138, 8) +
          `<path d="M134 152H266" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>` +
          both(line("M36 132Q30 150 36 166", 5, "#ffffff", 0.8)) +
          fill(
            "M96 290H304V292Q304 322 270 326H130Q96 322 96 292Z",
            shade(chrome, -0.2)
          ) +
          line("M116 196Q120 174 140 168", 8, "#ffffff", 0.9) +
          eye(162, 226, 24, { py: 3 }) +
          eye(238, 226, 24, { py: 3 }) +
          both(line("M132 190L186 204", 10)) +
          mouth(200, 262, 44, 40, { teeth: true }) +
          line("M154 56L174 48", 6, "#ffffff") +
          line("M164 86L186 82", 6, "#ffffff"),
      },
    ]);
  };

  const banana = () => {
    const yellow = "#ffe135";
    const gold = "#ffb700";
    const peel =
      "M228 48C90 80 60 280 235 352C262 366 292 352 282 334C215 280 215 150 262 78C272 60 250 40 228 48Z";
    const lens = (x) =>
      `<path d="M${x} 130h62v24q-31 26-62 0z" fill="#1d1d2b" stroke="${INK}" stroke-width="7" ${ROUND}/>` +
      line(`M${x + 12} 138l10 12M${x + 28} 136l8 10`, 4, "#ffffff", 0.9);
    return scene(stripes("#7b2ff7", "#5a12d1", { width: 34, angle: -30 }), [
      {
        parts: [
          part(P("M222 58L236 20L264 28L256 66Z"), "#8a5a1c", 4),
          part(P(peel), yellow),
        ],
        top:
          line("M150 120Q118 200 160 285", 9, "#fff59a", 0.9) +
          line("M255 110Q236 150 236 200", 7, "#e8b800", 0.9) +
          dot(271, 345, 9, "#6b4410") +
          blob(132, 300, 7, 5, "#b8860b", 0.7) +
          blob(214, 318, 5, 4, "#b8860b", 0.7) +
          line("M112 140H256", 7) +
          lens(112) +
          lens(186) +
          line("M158 196Q188 220 222 192", 8) +
          shape("M186 207l14 -3v13h-13z", gold, 4) +
          line("M108 238Q150 318 232 250", 17) +
          line("M108 238Q150 318 232 250", 9, gold) +
          `<path d="M108 238Q150 318 232 250" fill="none" stroke="#a86b00" stroke-width="9" stroke-dasharray="3 13"/>` +
          `<circle cx="160" cy="292" r="24" fill="${gold}" stroke="${INK}" stroke-width="7"/>` +
          `<path d="${star(160, 292, 15, 6.5, 5)}" fill="#fff3a0" stroke="#a86b00" stroke-width="3" stroke-linejoin="round"/>`,
      },
    ]);
  };

  const donut = () => {
    const turn = "rotate(-18 200 205)";
    const orbit = { shape: E(200, 205, 166, 58), fill: "#5ee6ff", width: 16 };
    const frosting =
      "M" +
      Array.from({ length: 90 }, (_, i) => {
        const a = (i / 90) * Math.PI * 2;
        const radius = 96 + Math.sin(a * 7) * 9;
        return `${(200 + Math.cos(a) * radius).toFixed(1)} ${(205 + Math.sin(a) * radius).toFixed(1)}`;
      }).join("L") +
      "Z";
    const sprinkles = [
      [150, 128, 30, "#ffffff"],
      [205, 118, -40, "#ffe14d"],
      [255, 136, 60, "#5ee6ff"],
      [118, 176, -70, "#ffe14d"],
      [283, 190, 20, "#ffffff"],
      [128, 228, 50, "#5ee6ff"],
      [176, 292, -20, "#ffffff"],
      [232, 290, 40, "#ffe14d"],
      [270, 240, -50, "#b14dff"],
      [180, 140, 80, "#b14dff"],
    ]
      .map(([x, y, angle, color]) => {
        const dx = Math.cos((angle * Math.PI) / 180) * 7;
        const dy = Math.sin((angle * Math.PI) / 180) * 7;
        return (
          line(`M${x - dx} ${y - dy}L${x + dx} ${y + dy}`, 10) +
          line(`M${x - dx} ${y - dy}L${x + dx} ${y + dy}`, 6, color)
        );
      })
      .join("");
    return (
      `<defs><clipPath id="front"><rect x="0" y="205" width="400" height="220"/></clipPath></defs>` +
      scene(
        rays("#ffb703", "#ff8a00", { count: 16 }) +
          sparkle(62, 66, 18) +
          sparkle(338, 338, 16) +
          sparkle(70, 336, 9) +
          sparkle(330, 60, 8),
        [
          { t: turn, parts: [orbit] },
          {
            parts: [part(E(200, 205, 116), "#e9a85c")],
            top:
              `<path d="${frosting}" fill="#ff5fa2" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
              sprinkles +
              both(blob(140, 208, 15, 10, "#ff9ec8")) +
              eye(160, 172, 23, { px: 3, py: 4 }) +
              eye(240, 172, 23, { px: -3, py: 4 }) +
              `<circle cx="200" cy="216" r="22" fill="#4a1226" stroke="${INK}" stroke-width="7"/>` +
              blob(200, 227, 11, 6, "#ff6b8b"),
          },
          {
            halo: 0,
            t: turn,
            parts: [],
            top:
              `<g clip-path="url(#front)">` +
              body([orbit]) +
              line("M70 232Q200 300 330 232", 4, "#ffffff", 0.8) +
              `</g>`,
          },
        ]
      )
    );
  };

  const tv = () => {
    const cabinet = "#8e5cf7";
    const swirl = (cx, cy) =>
      "M" +
      Array.from({ length: 40 }, (_, i) => {
        const a = (i / 39) * Math.PI * 5;
        const r = 2 + (i / 39) * 19;
        return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
      }).join("L");
    return scene(
      halftone("#fff3d0", "#ff3b30", { mode: "radial", step: 56, max: 19 }),
      [
        {
          parts: [
            limb("M200 118L140 42", "#8d99ae", 7),
            limb("M200 118L264 42", "#8d99ae", 7),
            part(E(138, 40, 11), "#ff2e93"),
            part(E(266, 40, 11), "#ff2e93"),
            ...twin(limb("M126 305L104 352", "#55607a", 13)),
            part(R(56, 108, 288, 206, 40), cabinet),
          ],
          top:
            fill(
              "M62 280H338V282Q338 314 304 314H96Q62 314 62 282Z",
              shade(cabinet, -0.22)
            ) +
            `<rect x="80" y="130" width="196" height="160" rx="36" fill="#b6ff3b" stroke="${INK}" stroke-width="8"/>` +
            [156, 182, 208, 234, 260]
              .map((y) => line(`M92 ${y}H264`, 4, "#e2ff9c", 0.8))
              .join("") +
            line("M98 170Q102 152 122 146", 7, "#ffffff", 0.9) +
            eye(140, 192, 27, { px: 5, py: 4 }) +
            `<circle cx="216" cy="192" r="27" fill="#ffffff" stroke="${INK}" stroke-width="7"/>` +
            line(swirl(216, 192), 6) +
            mouth(178, 234, 44, 38, { teeth: true }) +
            [158, 204]
              .map(
                (y) =>
                  `<circle cx="308" cy="${y}" r="16" fill="#ffd60a" stroke="${INK}" stroke-width="6"/>` +
                  line(`M308 ${y}l7 -8`, 5)
              )
              .join("") +
            line("M293 244H323M293 259H323M293 274H323", 5),
        },
      ]
    );
  };

  const angler = () => {
    const c = "#4338ca";
    const light = "#8474ff";
    return scene(
      rings("#ff8c1a", "#ffa63f", { cx: 90, cy: 134, step: 30 }) +
        dot(90, 134, 58, "#fff7b0", 0.75),
      [
        {
          parts: [
            part(P("M316 228L366 176Q352 228 366 284Z"), light, 8),
            part(P("M180 138L208 86L230 126L262 94L276 146Z"), light, 6),
            limb("M222 130Q214 52 136 60Q98 66 92 98", c, 8),
            part(E(212, 230, 118, 100), c),
          ],
          top:
            blob(240, 290, 70, 30, shade(c, 0.22)) +
            dot(288, 196, 10, light) +
            dot(304, 236, 7, light) +
            dot(268, 166, 6, light) +
            shape(
              "M96 222Q170 218 244 250Q200 326 128 304Q98 276 96 222Z",
              "#4a1226",
              7
            ) +
            blob(170, 286, 34, 14, "#ff6b8b") +
            fang(118, 224, 28, 8) +
            fang(146, 226, 32, 8) +
            fang(176, 231, 28, 8) +
            fang(204, 238, 22, 7) +
            fang(136, 304, -28, 8) +
            fang(164, 309, -30, 8) +
            fang(192, 302, -24, 7) +
            shape("M264 256Q302 258 306 298Q278 296 260 278Z", light, 6) +
            eye(196, 182, 27, { px: -8, py: 3, white: "#fff27a" }) +
            line("M166 150L226 160", 10),
        },
        {
          sw: 7,
          halo: 9,
          parts: [
            part(R(79, 92, 26, 20, 5), "#9aa5b1"),
            part(E(92, 136, 27), "#fff27a"),
          ],
          top:
            line("M82 142L88 128L94 142L100 128", 4, "#ff9500") +
            line("M74 124Q78 114 88 112", 4, "#ffffff"),
        },
      ]
    );
  };

  const hotdog = () => {
    const mustard =
      "M108 200L128 184L148 216L168 184L188 216L208 184L228 216L248 184L264 200";
    return scene(stripes("#3aa5ff", "#74c3ff", { width: 30, angle: -35 }), [
      {
        t: "translate(14 -10) rotate(-35 200 200)",
        parts: [
          part(
            P("M96 166L46 148L62 180L4 200L62 220L46 252L96 234Z"),
            "#ff7b00",
            6
          ),
          part(P("M168 130L104 74L112 138Z"), "#7b2ff7", 8),
          part(P("M168 270L104 326L112 262Z"), "#7b2ff7", 8),
          part(R(100, 125, 232, 150, 72), "#f3b562"),
          part(R(72, 162, 290, 76, 38), "#e23d28"),
        ],
        top:
          fill(
            "M84 182L52 174L62 192L30 200L62 208L52 226L84 218Z",
            "#ffe14d"
          ) +
          line("M132 148Q200 132 280 148", 8, "#ffd699", 0.9) +
          line("M100 172Q88 200 100 228", 6, shade("#e23d28", -0.25)) +
          line("M290 176Q320 170 340 184", 6, "#ff8a75") +
          line(mustard, 17) +
          line(mustard, 9, "#ffd60a") +
          eye(296, 191, 16, { px: 3 }) +
          eye(334, 191, 16, { px: 3 }) +
          smile(315, 216, 12, 6, 6),
      },
    ]);
  };

  const cupcake = () => {
    const bone = "#fffdf2";
    const wrap = "#ff2e93";
    const mint = "#5ee6c8";
    return scene(halftone("#b79cff", "#8d63ff", { max: 14 }), [
      {
        parts: [
          part(E(204, 52, 21), "#e5172f"),
          part(E(200, 150, 100, 86), bone),
          part(R(157, 200, 86, 44, 14), bone),
          part(P("M112 284L136 360H264L288 284Z"), wrap, 12),
          ...[112, 156, 200, 244, 288].map((x) =>
            part(E(x, 266, 31, 30), mint)
          ),
        ],
        top:
          dot(197, 45, 6, "#ff8a9a") +
          [150, 175, 200, 225, 250]
            .map((x) =>
              line(
                `M${x} 304L${200 + (x - 200) * 0.86} 358`,
                6,
                shade(wrap, -0.25)
              )
            )
            .join("") +
          [
            [112, 262, "#ffe14d", 30],
            [150, 272, "#ff2e93", -40],
            [196, 262, "#ffffff", 60],
            [240, 274, "#ffe14d", -20],
            [282, 262, "#ff2e93", 40],
          ]
            .map(([x, y, color, angle]) =>
              turned(line(`M${x - 6} ${y}H${x + 6}`, 6, color), angle, x, y)
            )
            .join("") +
          blob(160, 152, 28, 31, INK) +
          blob(240, 152, 28, 31, INK) +
          dot(166, 156, 9, "#ff2e93") +
          dot(234, 156, 9, "#ff2e93") +
          dot(163, 153, 3, "#ffffff") +
          dot(231, 153, 3, "#ffffff") +
          fill("M200 180L188 202Q200 196 212 202Z", INK) +
          line("M166 216H234", 5) +
          line("M183 207V226M200 207V226M217 207V226", 5) +
          line("M262 92L250 108L264 118", 4) +
          line("M120 150Q118 120 136 100", 8, "#e6e0cf", 0.9),
      },
    ]);
  };

  const avocado = () => {
    const skin = "#2f7d32";
    const pear =
      "M200 32C140 32 128 100 116 150C95 215 106 286 200 286C294 286 305 215 284 150C272 100 260 32 200 32Z";
    return scene(stripes("#ff6b5e", "#ff8f73", { width: 30, angle: 45 }), [
      {
        t: "rotate(-6 200 210)",
        parts: [
          part(E(128, 348, 15), "#ffd60a"),
          part(E(272, 348, 15), "#ffd60a"),
          limb("M72 306Q80 322 105 322H295Q320 322 328 306", "#19d3ff", 16),
          ...twin(limb("M176 280L168 308", skin, 13)),
          limb("M120 180Q82 172 58 138", skin, 12),
          limb("M280 180Q322 186 344 150", skin, 12),
          part(P(pear), skin),
        ],
        top:
          dot(128, 348, 5, INK) +
          dot(272, 348, 5, INK) +
          line("M112 320H288", 5, "#ffffff", 0.7) +
          scaled(fill(pear, "#a7d93c"), 0.88, 200, 165) +
          scaled(fill(pear, "#e8f7a4"), 0.76, 200, 165) +
          `<circle cx="200" cy="212" r="42" fill="#9c5221" stroke="${INK}" stroke-width="7"/>` +
          blob(186, 196, 12, 8, "#c98045") +
          eye(174, 112, 17, { px: 3, py: 2 }) +
          eye(226, 112, 17, { px: -3, py: 2 }) +
          mouth(200, 138, 16, 16),
      },
    ]);
  };

  const lavalamp = () => {
    const metal = "#c9cfe6";
    const lava = "#ffb703";
    return scene(
      flat("#00796b") + pow("#19d3ae", { outer: 198, inner: 148, points: 12 }),
      [
        {
          parts: [
            part(P("M170 40H230L250 92H150Z"), metal, 8),
            part(P("M100 270L146 318L124 356H276L254 318L300 270Z"), metal, 8),
            part(P("M150 92L100 270H300L250 92Z"), "#c61aff", 4),
          ],
          top:
            fill(
              "M110 268Q140 214 184 246Q212 266 238 240Q272 222 290 268Z",
              lava
            ) +
            fill(
              "M132 268Q160 244 192 262Q216 274 250 258L270 268Z",
              "#ff6d00"
            ) +
            blob(232, 124, 13, 17, lava) +
            blob(170, 122, 8, 10, lava) +
            blob(262, 214, 12, 16, lava) +
            blob(138, 226, 9, 12, "#ff6d00") +
            line("M158 118L138 196", 8, "#ffffff", 0.6) +
            line("M150 318H250", 6) +
            line("M176 66H224", 5, shade(metal, -0.25)) +
            line("M150 338H250", 5, shade(metal, -0.25)) +
            eye(176, 172, 20, { px: 3, py: 3 }) +
            eye(226, 172, 20, { px: -3, py: 3 }) +
            mouth(201, 204, 20, 20),
        },
      ]
    );
  };

  const dice = () => {
    const red = "#ff2d2d";
    return scene(halftone("#19d3ff", "#0796cf", { max: 14 }), [
      {
        t: "rotate(-8 200 205)",
        parts: [
          part(P("M65 135L120 67H330L275 135Z"), shade(red, 0.3)),
          part(P("M275 135L330 67V277L275 345Z"), shade(red, -0.3)),
          part(P("M65 135H275V345H65Z"), red),
        ],
        top:
          line("M65 135H275V345", 8) +
          line("M275 135L330 67", 8) +
          blob(148, 118, 17, 9, "#ffffff") +
          blob(198, 101, 17, 9, "#ffffff") +
          blob(248, 84, 17, 9, "#ffffff") +
          blob(302, 150, 9, 17, "#ffffff") +
          blob(302, 258, 9, 17, "#ffffff") +
          eye(124, 192, 26, { px: 4, py: 4 }) +
          eye(216, 192, 26, { px: -4, py: 4 }) +
          line("M92 156L150 170", 10) +
          line("M248 156L190 170", 10) +
          shape("M90 246H250Q252 322 170 326Q88 322 90 246Z", "#4a1226", 7) +
          blob(170, 310, 34, 12, "#ff6b8b") +
          [106, 134, 162, 190, 218, 240]
            .map((x) => fang(x, 247, 24, 11))
            .join("") +
          fang(136, 322, -22, 10) +
          fang(170, 325, -24, 10) +
          fang(204, 322, -22, 10),
      },
    ]);
  };

  const snail = () => {
    const c = "#c8f03c";
    const steel = "#9db4d6";
    const spiral =
      "M" +
      Array.from({ length: 60 }, (_, i) => {
        const a = (i / 59) * Math.PI * 5 + 0.6;
        const radius = 5 + (i / 59) * 43;
        return `${(176 + Math.cos(a) * radius).toFixed(1)} ${(232 + Math.sin(a) * radius).toFixed(1)}`;
      }).join("L");
    return scene(rays("#ff8fc7", "#ff6cb4", { count: 14, cx: 60, cy: 226 }), [
      {
        t: "translate(0 -12)",
        parts: [
          part(
            P("M84 198L52 188L62 210L36 226L62 242L52 264L84 254Z"),
            "#ff7b00",
            4
          ),
          part(P("M106 184L78 198V254L106 268Z"), "#55607a", 6),
          part(
            P(
              "M80 322Q80 300 112 300H255Q275 300 278 270L286 195Q289 165 312 165Q338 165 336 198L328 300Q324 346 275 346H104Q80 346 80 322Z"
            ),
            c
          ),
          limb("M300 172L288 120", c, 10),
          limb("M326 172L346 122", c, 10),
          part(R(100, 164, 176, 138, 42), steel),
        ],
        top:
          fill(
            "M80 210L60 204L66 218L50 226L66 234L60 248L80 242Z",
            "#ffe14d"
          ) +
          line("M122 178H236", 7, "#ffffff", 0.8) +
          line("M118 176V292", 10, "#ff3b30") +
          line(spiral, 7) +
          `<ellipse cx="254" cy="233" rx="20" ry="58" fill="#2b2d42" stroke="${INK}" stroke-width="7"/>` +
          blob(256, 233, 8, 22, "#ff2e93") +
          line("M96 322H270", 5, shade(c, -0.22)) +
          eye(286, 106, 19, { px: 4 }) +
          eye(348, 110, 19, { px: 4 }) +
          mouth(310, 226, 15, 16) +
          blob(322, 256, 8, 5, "#8fc21a"),
      },
    ]);
  };

  const chili = () => {
    const red = "#e5172f";
    const green = "#3bb143";
    const gold = "#ffc300";
    const pepper =
      "M120 120C120 70 282 70 282 125C290 220 240 320 140 362C118 370 108 345 128 337C175 310 125 210 120 120Z";
    return scene(
      rays("#211c33", "#3a2a5c", { count: 10, start: 0.2 }) +
        pow("#ff8c00", { outer: 200, inner: 152, points: 11, start: -1.45 }),
      [
        {
          sw: 7,
          parts: [
            limb("M70 346V140", gold, 8),
            limb("M44 92V118Q44 142 70 142Q96 142 96 118V92", gold, 8),
            limb("M70 142V84", gold, 8),
          ],
        },
        {
          parts: [
            limb("M268 262Q334 276 340 218", red, 10),
            part(P("M340 216L320 204L342 166L360 206Z"), shade(red, -0.2), 4),
            limb("M134 218Q102 236 74 214", red, 13),
            ...twin(
              part(P("M150 100Q120 72 128 34Q152 62 184 80Z"), "#fff3d6", 4)
            ),
            limb("M200 82Q204 56 226 46", green, 12),
            part(P(pepper), red),
            part(
              P("M158 88Q200 64 244 88Q238 110 200 102Q164 110 158 88Z"),
              green,
              6
            ),
          ],
          top:
            line("M264 140Q270 190 254 240", 9, "#ff7a8a", 0.9) +
            eye(168, 168, 24, { px: 3, py: 4, white: "#fff27a" }) +
            eye(236, 168, 24, { px: -3, py: 4, white: "#fff27a" }) +
            line("M134 134L190 152", 10) +
            line("M270 134L214 152", 10) +
            mouth(202, 210, 48, 44, { teeth: true }) +
            fang(166, 211, 20, 8) +
            fang(238, 211, 20, 8),
        },
      ]
    );
  };

  const tooth = () => {
    const gold = "#ffae00";
    const molar =
      "M106 150C106 92 160 98 200 114C240 98 294 92 294 150C294 215 278 235 270 290C264 338 240 352 232 312C226 282 215 256 200 256C185 256 174 282 168 312C160 352 136 338 130 290C122 235 106 215 106 150Z";
    return scene(
      flat("#00a86b") + pow("#ffe14d", { outer: 198, inner: 152, points: 16 }),
      [
        {
          parts: [
            ...twin(part(P("M116 178Q58 250 74 336L150 292Z"), "#e5172f", 6)),
            part(P(molar), "#ffffff"),
            part(
              P("M120 114L108 44L160 82L200 30L240 82L292 44L280 114Z"),
              gold,
              6
            ),
          ],
          top:
            line("M276 160Q276 215 262 268Q256 300 246 318", 11, "#cfe6ff") +
            line("M124 100H276", 5, "#b87f00") +
            `<circle cx="200" cy="68" r="10" fill="#e5172f" stroke="${INK}" stroke-width="5"/>` +
            `<circle cx="146" cy="84" r="7" fill="#19d3ff" stroke="${INK}" stroke-width="4"/>` +
            `<circle cx="254" cy="84" r="7" fill="#19d3ff" stroke="${INK}" stroke-width="4"/>` +
            both(blob(142, 208, 16, 10, "#ffb3c7")) +
            eye(166, 176, 22, { py: 4, lid: "#e3f1ff" }) +
            eye(234, 176, 22, { py: 4, lid: "#e3f1ff" }) +
            smile(200, 212, 30, 13) +
            shape(star(278, 142, 20, 6, 4), "#ffffff", 5),
        },
      ]
    );
  };

  const clock = () => {
    const frame = "#ffa200";
    const melt =
      "M200 50C290 50 335 120 330 200C327 260 335 300 320 335C312 355 290 352 288 330C286 300 270 290 255 300C240 312 248 350 228 362C208 372 196 350 198 325C200 300 180 290 165 300C150 310 158 340 140 345C120 350 110 330 112 305C115 270 72 260 70 190C68 115 115 50 200 50Z";
    return scene(
      zigzag("#8effc1", "#3fd99a", {
        period: 134,
        amp: 40,
        gap: 100,
        width: 46,
      }),
      [
        {
          parts: [
            part(E(200, 48, 11), "#55607a"),
            ...twin(part(turned(E(130, 72, 40, 26), -32, 130, 72), "#e5172f")),
            part(P(melt), frame),
          ],
          top:
            scaled(
              `<path d="${melt}" fill="#fff8e1" stroke="${INK}" stroke-width="8" ${ROUND}/>`,
              0.8,
              200,
              190
            ) +
            ring(200, 184, 88, 12, (x, y, a) =>
              Math.sin(a) < 0.55
                ? line(
                    `M${x} ${y}L${Math.round(200 + Math.cos(a) * 73)} ${Math.round(184 + Math.sin(a) * 73)}`,
                    7
                  )
                : ""
            ).join("") +
            eye(164, 162, 21, { py: 6, lid: frame }) +
            eye(236, 162, 21, { py: 6, lid: frame }) +
            line("M200 206V124", 8) +
            line("M200 206Q248 204 258 250", 8) +
            `<circle cx="200" cy="206" r="10" fill="#e5172f" stroke="${INK}" stroke-width="6"/>` +
            line("M166 262Q183 248 200 262Q217 276 234 262", 7) +
            line("M92 150Q100 120 118 102", 8, "#ffd97a", 0.9),
        },
      ]
    );
  };

  const burger = () => {
    const bun = "#f2a444";
    return scene(checker("#e5172f", "#fff1e0", { size: 50, angle: 12 }), [
      {
        t: "translate(0 -14)",
        parts: [
          part(R(80, 274, 240, 64, 30), bun),
          part(P("M170 268Q162 342 204 350Q246 342 238 268Z"), "#ff6b8b"),
          part(R(66, 230, 268, 50, 24), "#6b3a1e"),
          part(
            P(
              "M74 214H326V230L296 236L272 260L246 234H176L146 258L116 234L74 230Z"
            ),
            "#ffd60a",
            6
          ),
          ...[84, 130, 176, 222, 268, 314].map((x) =>
            part(E(x, 208, 24, 16), "#58d058")
          ),
          part(P("M74 196C74 92 326 92 326 196Z"), bun, 14),
        ],
        top:
          line("M204 292V328", 5, "#d94a6b") +
          line("M100 316H300", 6, shade(bun, -0.2), 0.8) +
          [
            [104, 170, -30],
            [128, 128, 20],
            [272, 126, -20],
            [298, 168, 30],
            [150, 104, -10],
            [250, 104, 10],
          ]
            .map(([x, y, angle]) =>
              turned(blob(x, y, 8, 4.5, "#fff3d6"), angle, x, y)
            )
            .join("") +
          eye(200, 148, 41, { px: 7, py: 9 }) +
          fang(140, 281, 18, 9) +
          fang(266, 281, 18, 9),
      },
    ]);
  };

  const bomb = () => {
    const dark = "#3d405b";
    const apex = [76, 69];
    const left = [99, 193];
    const right = [185, 133];
    const band = (from, to, color) =>
      fill(
        points([
          lerp(apex, left, from),
          lerp(apex, right, from),
          lerp(apex, right, to),
          lerp(apex, left, to),
        ]),
        color
      );
    return scene(
      halftone("#ffd000", "#ff9500", { step: 60, max: 20 }) +
        pow("#fffbe0", { outer: 198, inner: 146, points: 13, cy: 215 }),
      [
        {
          parts: [
            limb("M268 158Q284 126 308 120Q332 114 328 92", "#b08968", 8),
            part(turned(R(240, 128, 56, 36, 8), 40, 268, 146), "#8d99ae"),
            part(E(200, 245, 108), dark),
          ],
          top:
            line("M290 210Q300 250 286 292", 9, "#7b80a8", 0.9) +
            eye(164, 234, 28, { px: 5, py: 4 }) +
            eye(240, 234, 28, { px: -5, py: 4 }) +
            mouth(202, 276, 54, 48, { teeth: true }),
        },
        {
          sw: 8,
          parts: [
            part(P(points([left, apex, right])), "#ff2e93"),
            part(E(74, 64, 15), "#19d3ff"),
          ],
          top:
            band(0.3, 0.5, "#ffe14d") +
            band(0.72, 0.9, "#19d3ff") +
            line(points([left, apex, right]), 1, "none"),
        },
        {
          sw: 6,
          halo: 7,
          parts: [part(P(star(330, 78, 30, 13, 8)), "#ff5a00", 2)],
          top: fill(star(330, 78, 17, 7, 8), "#ffe14d"),
        },
      ]
    );
  };

  const cheeseghost = () => {
    const c = "#ffc93c";
    const wedge =
      "M50 252L268 76Q304 60 308 108V292Q308 352 280 350Q254 348 248 312Q236 288 224 312Q214 362 182 356Q152 350 150 312Q138 288 126 312Q114 358 88 346Q62 332 70 292Q44 282 50 252Z";
    const hole = (x, y, rx, ry) =>
      blob(x, y, rx, ry, "#d98c00") +
      blob(x + 2, y + 3, rx - 3, ry - 3, "#f2a81d");
    return scene(
      rings("#0b4f3a", "#117a58", { cx: 200, cy: 215, step: 32 }) +
        sparkle(60, 80, 15, "#b8ff5a") +
        sparkle(120, 48, 9, "#b8ff5a") +
        sparkle(60, 350, 11, "#b8ff5a"),
      [
        {
          parts: [
            limb("M300 232Q342 226 340 184", c, 20),
            limb("M122 206Q88 190 92 152", c, 20),
            part(P(wedge), c),
          ],
          top:
            fill("M60 248L268 78Q286 70 300 80L94 260Z", "#ffe58a") +
            hole(264, 132, 19, 15) +
            hole(280, 296, 13, 11) +
            hole(112, 284, 12, 10) +
            hole(170, 178, 10, 8) +
            blob(190, 222, 18, 27, INK) +
            blob(250, 212, 18, 27, INK) +
            dot(185, 211, 6, "#ffffff") +
            dot(245, 201, 6, "#ffffff") +
            `<ellipse cx="222" cy="284" rx="17" ry="22" fill="#4a1226" stroke="${INK}" stroke-width="7"/>`,
        },
      ]
    );
  };

  const sushi = () => {
    const dark = "#2b2d42";
    const salmon = "#ff7f50";
    const fish =
      "M70 222C62 158 120 126 200 126C280 126 338 158 330 222C328 242 310 240 300 228C240 207 160 207 100 228C90 240 72 242 70 222Z";
    return scene(rays("#0a6cff", "#3f8dff", { count: 16 }), [
      {
        sw: 6,
        halo: 8,
        parts: [part(P(star(64, 118, 32, 11, 4, 0.5)), "#c9cfe6", 2)],
        top: dot(64, 118, 5, INK),
      },
      {
        parts: [
          limb("M150 140L114 52", "#e0a458", 9),
          limb("M250 140L288 52", "#e0a458", 9),
          part(P("M318 252L368 230L354 258L372 284L318 276Z"), dark, 4),
          ...twin(limb("M166 322L160 350", dark, 15)),
          part(R(85, 205, 230, 122, 45), "#fffdf5"),
          part(R(78, 244, 244, 46, 10), dark),
          part(P(fish), salmon),
        ],
        top:
          [
            "M124 150L112 214",
            "M164 136L158 206",
            "M204 132L204 203",
            "M244 136L250 206",
            "M284 150L296 214",
          ]
            .map((d) => line(d, 7, "#ffd0bd"))
            .join("") +
          [
            "M112 306h12",
            "M146 312h12",
            "M186 304h12",
            "M226 312h12",
            "M262 304h12",
            "M286 312h10",
          ]
            .map((d) => line(d, 5, "#d9d4c7"))
            .join("") +
          eye(160, 268, 17, { px: 3, py: 2 }) +
          eye(240, 268, 17, { px: -3, py: 2 }) +
          fill("M134 244H186V262Z", dark) +
          fill("M266 244H214V262Z", dark),
      },
    ]);
  };

  const cards = {
    ufocow: ufocow(),
    brainjar: brainjar(),
    eyewalker: eyewalker(),
    toaster: toaster(),
    banana: banana(),
    donut: donut(),
    tv: tv(),
    angler: angler(),
    hotdog: hotdog(),
    cupcake: cupcake(),
    avocado: avocado(),
    lavalamp: lavalamp(),
    dice: dice(),
    snail: snail(),
    chili: chili(),
    tooth: tooth(),
    clock: clock(),
    burger: burger(),
    bomb: bomb(),
    cheeseghost: cheeseghost(),
    sushi: sushi(),
  };

  return { name: "freaks", cards };
};
