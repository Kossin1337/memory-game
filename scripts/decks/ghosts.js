/* The "ghosts" deck: bed-sheet ghosts, each one busy with something absurd,
   glowing softly on a night sky of its own colour. */
module.exports = (kit) => {
  const {
    INK,
    ROUND,
    shade,
    E,
    R,
    P,
    part,
    limb,
    body,
    line,
    shape,
    dot,
    blob,
    mouth,
    star,
  } = kit;

  const SHEET = "#fbfcff";
  const FOLD = "#c3cfea";
  const MOUTH = "#3b1030";
  const TONGUE = "#ff6b8b";

  /* gradients and clips are referenced by id: a counter keeps them apart */
  let ids = 0;
  const id = () => `g${ids++}`;

  /* ---------- night skies ---------- */

  const mix = (from, to, t) =>
    "#" +
    [1, 3, 5]
      .map((i) => {
        const a = parseInt(from.slice(i, i + 2), 16);
        const b = parseInt(to.slice(i, i + 2), 16);
        return Math.round(a + (b - a) * t)
          .toString(16)
          .padStart(2, "0");
      })
      .join("");

  /* painted in flat bands: a smooth gradient is all grain as a PNG */
  const BANDS = 10;
  const sky = (top, bottom) =>
    Array.from(
      { length: BANDS },
      (_, i) =>
        `<rect y="${i * 40}" width="400" height="${400 - i * 40}" fill="${mix(top, bottom, i / (BANDS - 1))}"/>`
    ).join("");

  /* a patch of light that fades out */
  const haze = (cx, cy, radius, color, opacity = 0.6) => {
    const name = id();
    return (
      `<radialGradient id="${name}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
      `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#${name})"/>`
    );
  };

  const fill = (d, color, opacity = 1) =>
    `<path d="${d}" fill="${color}" opacity="${opacity}"/>`;

  const sparkle = (x, y, radius, color = "#ffffff", opacity = 1) =>
    fill(star(x, y, radius, radius * 0.26, 4), color, opacity);

  /* the same seed always scatters the same stars */
  const random = (seed) => () =>
    (seed = (seed * 16807) % 2147483647) / 2147483647;

  const stars = (seed, count, { color = "#ffffff", bottom = 400 } = {}) => {
    const next = random(seed);
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = Math.round(next() * 400);
      const y = Math.round(next() * bottom);
      const size = next();
      out +=
        size > 0.78
          ? sparkle(x, y, 8 + size * 6, color, 0.9)
          : dot(x, y, +(1.8 + size * 2.6).toFixed(1), color, 0.75);
    }
    return out;
  };

  const moon = (cx, cy, radius, color = "#fff3b0") =>
    haze(cx, cy, radius * 2.2, color, 0.5) +
    dot(cx, cy, radius, color) +
    dot(
      cx - radius * 0.35,
      cy - radius * 0.2,
      radius * 0.22,
      shade(color, -0.14)
    ) +
    dot(
      cx + radius * 0.3,
      cy + radius * 0.35,
      radius * 0.16,
      shade(color, -0.14)
    ) +
    dot(
      cx + radius * 0.25,
      cy - radius * 0.45,
      radius * 0.1,
      shade(color, -0.14)
    );

  /* everything under a rolling line */
  const swell = (y, amp, period, color, phase = 0, opacity = 1) => {
    let d = `M0 400V${y}`;
    for (let x = 0; x <= 400; x += 10) {
      d += `L${x} ${(y + Math.sin(((x + phase) / period) * Math.PI * 2) * amp).toFixed(1)}`;
    }
    return fill(`${d}V400Z`, color, opacity);
  };

  const bolt = (x, y, scale, angle = 0, color = "#fff7ae") =>
    `<path d="M0 0L-36 64H-8L-32 124L40 44H10L32 0Z" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" fill="${color}" stroke="${INK}" stroke-width="${(5 / scale).toFixed(1)}" stroke-linejoin="round"/>`;

  const beam = (x, y, angle, spread, color, opacity) =>
    `<path d="M0 0L${-spread} 620H${spread}Z" transform="translate(${x} ${y}) rotate(${angle})" fill="${color}" opacity="${opacity}"/>`;

  const hoop = (cx, cy, radius, color, width, opacity = 1) =>
    `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`;

  const turn = (content, angle, cx = 200, cy = 200) =>
    `<g transform="rotate(${angle} ${cx} ${cy})">${content}</g>`;

  /* ---------- ghosts ---------- */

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
   * A card is a sky and layers of { parts, top, sw, lit, t }: the lit layers
   * shine a blurred glow onto the sky, then every layer gets one ink outline
   * around its parts and its details on top.
   */
  const scene = (
    background,
    layers,
    { glow = "#ffffff", strength = 0.55, front = "" } = {}
  ) => {
    const all = layers.map((layer) => ({
      sw: 9,
      lit: true,
      t: "",
      top: "",
      ...layer,
    }));
    const wrap = ({ t }, content) =>
      t ? `<g transform="${t}">${content}</g>` : content;
    const blur = id();
    return (
      background +
      `<filter id="${blur}" filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400"><feGaussianBlur stdDeviation="12"/></filter>` +
      `<g filter="url(#${blur})" opacity="${strength}">${all
        .filter((layer) => layer.lit)
        .map((layer) =>
          wrap(layer, paint(layer.parts, glow, layer.sw * 2 + 14))
        )
        .join("")}</g>` +
      all
        .map((layer) => wrap(layer, body(layer.parts, layer.sw) + layer.top))
        .join("") +
      front
    );
  };

  /* a sheet over a round head, with a hem of lobes, spikes or one wave */
  const sheet = (
    cx,
    top,
    bottom,
    { head = 80, hem = 100, lobes = 4, drop = 16, lean = 0, cut = "lobes" } = {}
  ) => {
    const left = cx - hem;
    const right = cx + hem;
    const hx = cx + lean;
    const mid = top + head;
    const fall = bottom - mid;
    let d =
      `M${left} ${bottom}C${left} ${mid + fall * 0.55} ${hx - head} ${mid + fall * 0.4} ${hx - head} ${mid}` +
      `A${head} ${head} 0 0 1 ${hx + head} ${mid}` +
      `C${hx + head} ${mid + fall * 0.4} ${right} ${mid + fall * 0.55} ${right} ${bottom}`;
    const step = (hem * 2) / lobes;
    for (let i = 0; i < lobes; i++) {
      const middle = right - step * (i + 0.5);
      const end = right - step * (i + 1);
      d +=
        cut === "spikes"
          ? `L${middle} ${bottom + drop * 2}L${end} ${bottom}`
          : `Q${middle} ${bottom + drop * 2} ${end} ${bottom}`;
    }
    return `${d}Z`;
  };

  /* the shaded side of a sheet: its own shape, shifted and clipped to itself */
  const shadow = (d, dx = -14, dy = -9, color = FOLD) => {
    const name = id();
    return (
      `<clipPath id="${name}"><path d="${d}"/></clipPath>` +
      `<g clip-path="url(#${name})"><path d="${d}" fill="${color}"/>` +
      `<path d="${d}" fill="${SHEET}" transform="translate(${dx} ${dy})"/></g>`
    );
  };

  /* a ghost's eye: an ink hole with a glint */
  const peep = (x, y, rx, ry = rx * 1.3, tilt = 0) =>
    turn(
      blob(x, y, rx, ry, INK) +
        dot(x - rx * 0.28, y - ry * 0.4, rx * 0.36, "#ffffff") +
        dot(x + rx * 0.3, y + ry * 0.3, rx * 0.16, "#ffffff"),
      tilt,
      x,
      y
    );

  /* an eye shut with joy */
  const glee = (x, y, w = 15, h = 10, width = 8) =>
    line(
      `M${x - w} ${y + h / 2}Q${x} ${y - h * 1.5} ${x + w} ${y + h / 2}`,
      width
    );

  const gape = (x, y, rx, ry, tongue = true) =>
    blob(x, y, rx, ry, MOUTH) +
    (tongue ? blob(x, y + ry * 0.48, rx * 0.62, ry * 0.36, TONGUE) : "");

  const blush = (x, y, size = 15) =>
    blob(x, y, size, size * 0.62, "#ff9db5", 0.75);

  const tear = (x, y, size, color = "#8fdcff") =>
    shape(
      `M${x} ${y - size * 1.5}C${x + size * 0.9} ${y - size * 0.3} ${x + size} ${y + size} ${x} ${y + size}C${x - size} ${y + size} ${x - size * 0.9} ${y - size * 0.3} ${x} ${y - size * 1.5}Z`,
      color,
      4
    );

  const ball = (x, y, radius, color, sw = 6) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="${INK}" stroke-width="${sw}"/>` +
    line(
      `M${x - radius * 0.55} ${y - radius * 0.2}Q${x - radius * 0.45} ${y - radius * 0.55} ${x - radius * 0.1} ${y - radius * 0.62}`,
      Math.max(3, radius * 0.16),
      "#ffffff",
      0.85
    );

  /* ---------- the cast ---------- */

  const pirate = () => {
    const red = "#e63946";
    const d = sheet(194, 84, 314, { head: 86, hem: 104 });
    return scene(
      sky("#16a79c", "#04272f") +
        stars(11, 14, { bottom: 240 }) +
        moon(326, 78, 46) +
        swell(336, 8, 130, "#0c7377", 10) +
        swell(362, 7, 96, "#07454d", 50),
      [
        {
          parts: [
            limb("M110 244Q78 244 70 216", SHEET, 24),
            limb("M276 250Q312 252 324 226", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            line("M112 150Q196 176 280 190", 7) +
            blob(158, 192, 27, 25, INK) +
            line("M146 184L160 196", 4, "#4a4f63") +
            peep(232, 198, 17, 23) +
            line("M212 164L254 172", 9) +
            shape(
              "M150 240Q198 262 246 234Q236 288 194 284Q160 280 150 240Z",
              MOUTH,
              7
            ) +
            shape("M200 252L220 247L223 266L204 269Z", "#ffd23f", 4) +
            line("M250 286Q262 280 274 286", 5, FOLD),
        },
        {
          sw: 7,
          parts: [
            part(P("M58 200Q28 150 40 92Q74 136 82 192Z"), "#d5dbea", 4),
            limb("M46 204L92 190", "#ffc930", 9),
            limb("M66 198L72 222", "#8d5524", 11),
          ],
          top: line("M52 128Q56 160 68 186", 5, "#ffffff", 0.9),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(E(72, 216, 15, 14), SHEET)],
        },
        {
          sw: 7,
          parts: [
            part(P("M276 132L338 112L322 146Z"), red, 4),
            part(P("M276 142L334 178L300 172Z"), red, 4),
            part(P("M110 152A86 86 0 0 1 280 160Q196 124 110 152Z"), red, 2),
            part(E(282, 146, 13), red),
          ],
          top:
            dot(150, 112, 7, "#ffffff") +
            dot(196, 96, 7, "#ffffff") +
            dot(240, 114, 7, "#ffffff") +
            dot(126, 138, 6, "#ffffff") +
            dot(174, 126, 6, "#ffffff") +
            dot(222, 130, 6, "#ffffff") +
            dot(262, 140, 6, "#ffffff"),
        },
        {
          sw: 7,
          parts: [
            limb("M330 196Q328 156 352 160Q376 168 364 196", "#d5dbea", 9),
            part(R(312, 196, 34, 26, 7), "#8d5524"),
          ],
          top: line("M316 209H342", 5, "#5c3410"),
        },
      ],
      { glow: "#c6fff6" }
    );
  };

  const dj = () => {
    const cyan = "#22d3ee";
    const d = sheet(200, 72, 300, { head: 90, hem: 118, lobes: 5 });
    const bars = [150, 96, 190, 130, 70, 110, 60, 120, 180, 100, 160, 84]
      .map((h, i) =>
        fill(
          `M${8 + i * 33} 400V${400 - h}h22V400Z`,
          i % 2 ? "#ff7ad9" : "#c026d3",
          0.55
        )
      )
      .join("");
    const disc = (x, y, label) =>
      dot(x, y, 37, "#0d0d12") +
      hoop(x, y, 28, "#3a3a48", 3) +
      hoop(x, y, 21, "#3a3a48", 3) +
      dot(x, y, 13, label) +
      dot(x, y, 4, INK);
    const note = (x, y, color, angle) =>
      turn(
        `<ellipse cx="${x}" cy="${y}" rx="11" ry="8" fill="${color}" stroke="${INK}" stroke-width="5"/>` +
          shape(
            `M${x + 9} ${y - 2}V${y - 44}L${x + 34} ${y - 34}V${y - 20}L${x + 15} ${y - 28}V${y}Z`,
            color,
            5
          ),
        angle,
        x,
        y
      );
    return scene(
      sky("#f0229b", "#3b0764") + haze(200, 150, 210, "#ff8be0", 0.45) + bars,
      [
        {
          parts: [part(P(d), SHEET)],
          top:
            shadow(d) +
            glee(160, 176, 19, 13, 9) +
            glee(240, 176, 19, 13, 9) +
            blush(134, 204) +
            blush(266, 204) +
            mouth(200, 206, 34, 40),
        },
        {
          sw: 7,
          parts: [
            limb("M98 172A104 104 0 0 1 302 172", cyan, 13),
            part(R(78, 142, 40, 72, 16), "#0891b2"),
            part(R(282, 142, 40, 72, 16), "#0891b2"),
          ],
          top:
            line("M90 160V198", 7, "#67e8f9") +
            line("M310 160V198", 7, "#67e8f9"),
        },
        {
          sw: 8,
          parts: [part(R(44, 270, 312, 96, 18), "#2b2d42")],
          top:
            disc(118, 318, "#22d3ee") +
            disc(282, 318, "#ffd23f") +
            line("M186 296V342", 6, "#555a78") +
            line("M214 296V342", 6, "#555a78") +
            `<rect x="177" y="306" width="18" height="12" rx="3" fill="#ff2e93" stroke="${INK}" stroke-width="4"/>` +
            `<rect x="205" y="324" width="18" height="12" rx="3" fill="#a3e635" stroke="${INK}" stroke-width="4"/>`,
        },
        {
          sw: 7,
          lit: false,
          parts: [
            limb("M96 250Q70 282 104 306", SHEET, 22),
            limb("M304 250Q330 282 296 306", SHEET, 22),
          ],
        },
      ],
      {
        glow: "#ffd6f5",
        front: note(46, 96, "#ffd23f", -12) + note(336, 78, cyan, 10),
      }
    );
  };

  const chef = () => {
    const red = "#e63946";
    const d = sheet(162, 150, 326, { head: 72, hem: 88, drop: 14 });
    const tiles = Array.from({ length: 9 }, (_, i) =>
      fill(
        `M${i * 50 - 25} 352h50v24h-50Z M${i * 50} 376h50v24h-50Z`,
        "#ffb26b",
        0.28
      )
    ).join("");
    return scene(
      sky("#d9480f", "#3a0d02") +
        haze(180, 170, 230, "#ffb35c", 0.4) +
        fill("M0 352H400V400H0Z", "#2a0a02", 0.55) +
        tiles +
        line("M316 60Q300 40 316 22", 6, "#ffd9a8", 0.5) +
        line("M344 78Q330 60 344 44", 6, "#ffd9a8", 0.5),
      [
        {
          parts: [
            limb("M84 250Q60 262 62 292", SHEET, 22),
            limb("M240 256Q270 262 282 238", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(140, 216, 11, 15) +
            peep(184, 216, 11, 15) +
            line("M162 240Q146 258 124 246Q116 240 122 232", 7) +
            line("M162 240Q178 258 200 246Q208 240 202 232", 7) +
            blush(118, 232, 11) +
            blush(206, 232, 11),
        },
        {
          sw: 6,
          lit: false,
          parts: [
            limb("M92 272Q162 300 232 272", red, 13),
            part(P("M150 288L140 318L164 306L176 322L176 290Z"), red, 4),
          ],
        },
        {
          sw: 8,
          parts: [
            part(E(162, 94, 50, 42), "#ffffff"),
            part(E(120, 110, 32, 30), "#ffffff"),
            part(E(204, 110, 32, 30), "#ffffff"),
            part(R(118, 122, 88, 50, 6), "#ffffff"),
          ],
          top:
            line("M118 146H206", 6, FOLD) +
            line("M140 128V108", 5, FOLD) +
            line("M184 128V108", 5, FOLD) +
            line("M162 126V96", 5, FOLD),
        },
        {
          sw: 7,
          parts: [
            limb("M286 232H260", "#7c4a1e", 10),
            part(P("M280 218H378L366 248H292Z"), "#3d405b", 4),
          ],
          top: line("M290 224H368", 5, "#6b7094"),
        },
        {
          sw: 7,
          t: "rotate(-24 322 122)",
          parts: [part(E(322, 122, 52, 17), "#f4b860")],
          top:
            blob(322, 116, 41, 9, "#c97b2a") +
            line("M300 115Q312 110 322 114", 4, "#ffe0a8"),
        },
      ],
      {
        glow: "#ffe2b8",
        front:
          line("M286 190Q276 170 284 150", 6, "#ffffff", 0.75) +
          line("M358 196Q372 176 366 154", 6, "#ffffff", 0.75),
      }
    );
  };

  const wizard = () => {
    const blue = "#2f6bff";
    const gold = "#ffd23f";
    const d =
      "M124 204A76 76 0 0 1 276 204C276 264 266 312 212 336C168 354 108 350 80 316C116 326 144 316 138 290C130 262 124 238 124 204Z";
    return scene(
      sky("#6d28d9", "#12063a") + stars(7, 22) + haze(322, 110, 120, gold, 0.4),
      [
        {
          parts: [
            limb("M134 250Q104 244 96 216", SHEET, 22),
            limb("M266 244Q300 240 312 212", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d, -12, -10) +
            peep(172, 214, 13, 18) +
            peep(224, 214, 13, 18) +
            line("M152 190L186 196", 8) +
            line("M246 190L212 196", 8) +
            gape(198, 252, 13, 15, false),
        },
        {
          sw: 8,
          parts: [
            part(P("M128 142Q150 62 246 30Q224 74 272 140Z"), blue, 6),
            part(E(200, 146, 104, 20), shade(blue, -0.2)),
          ],
          top:
            line("M134 132Q200 150 266 130", 9, gold) +
            fill(star(196, 96, 15, 6.5, 5), gold) +
            fill(star(222, 58, 9, 4, 5), gold) +
            fill(star(162, 118, 8, 3.5, 5), gold),
        },
        {
          sw: 7,
          parts: [
            limb("M308 218L340 136", "#8d5524", 8),
            part(P(star(346, 116, 27, 12, 5)), gold, 3),
          ],
        },
      ],
      {
        glow: "#e0d4ff",
        front:
          sparkle(300, 60, 15, "#fff7ae") +
          sparkle(374, 70, 11, "#fff7ae") +
          sparkle(382, 150, 13, "#fff7ae") +
          sparkle(292, 148, 9, "#fff7ae") +
          sparkle(60, 300, 12, "#fff7ae") +
          sparkle(52, 120, 14, "#fff7ae"),
      }
    );
  };

  const cowboy = () => {
    const brown = "#9c5a25";
    const rope = "#f6d186";
    const d = sheet(186, 118, 322, { head: 80, hem: 98 });
    return scene(
      sky("#7a0f3a", "#ff7a1a") +
        dot(96, 318, 96, "#ffd166") +
        fill("M0 400V332H64V306H138V340H240V318H322V350H400V400Z", "#4a0d1e") +
        fill(
          "M352 352V262Q352 250 362 250Q372 250 372 262V352ZM336 318V286Q336 278 343 278Q350 278 350 286V304H354V318ZM374 306V272Q374 264 381 264Q388 264 388 272V306H374Z",
          "#2e0712"
        ),
      [
        {
          parts: [
            limb("M102 262Q76 276 76 306", SHEET, 24),
            limb("M262 250Q300 240 308 196", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(158, 206, 13, 15) +
            peep(214, 206, 13, 15) +
            line("M136 186L176 194", 9) +
            line("M236 186L196 194", 9) +
            line("M166 244Q190 254 212 240", 8) +
            line("M206 242L250 256", 5, "#e9c46a") +
            fill("M246 250L262 252L256 266Z", "#e9c46a"),
        },
        {
          sw: 6,
          lit: false,
          parts: [part(P(star(150, 290, 27, 12, 5)), "#ffc930", 3)],
          top: dot(150, 290, 6, "#e63946") + hoop(150, 290, 6, INK, 3),
        },
        {
          sw: 8,
          parts: [
            part(E(186, 132, 126, 22), brown),
            part(
              P("M126 128Q118 54 160 58Q186 78 212 58Q254 54 246 128Z"),
              brown,
              4
            ),
          ],
          top:
            line("M128 112Q186 128 244 112", 11, "#e63946") +
            line("M70 132Q186 160 302 132", 6, shade(brown, -0.3), 0.6),
        },
        {
          sw: 6,
          parts: [
            limb("M308 190Q338 150 322 112", rope, 7),
            limb("M258 84A62 26 -14 1 0 378 56A62 26 -14 1 0 258 84", rope, 7),
            limb("M306 204Q340 230 330 272Q322 296 340 312", rope, 7),
          ],
        },
      ],
      { glow: "#ffe9c2", strength: 0.5 }
    );
  };

  const diver = () => {
    const brass = "#f0b429";
    const d = sheet(200, 170, 330, { head: 80, hem: 96 });
    const window = id();
    return scene(
      sky("#2a7cf0", "#03103f") +
        beam(120, -30, -14, 60, "#ffffff", 0.1) +
        beam(250, -30, 8, 44, "#ffffff", 0.1) +
        beam(350, -30, 22, 30, "#ffffff", 0.08) +
        fill(
          "M18 400Q4 350 26 316Q16 280 34 250Q42 290 36 318Q56 354 44 400ZM360 400Q346 356 366 330Q360 304 374 284Q384 310 376 334Q394 364 384 400Z",
          "#052a6e"
        ),
      [
        {
          parts: [
            limb("M118 280Q84 280 70 250", SHEET, 24),
            limb("M282 280Q318 284 332 314", SHEET, 24),
            part(P(d), SHEET),
          ],
          top: shadow(d),
        },
        {
          sw: 8,
          parts: [
            limb("M214 60Q226 14 280 22Q332 32 324 -20", "#ff7b00", 11),
            part(R(180, 40, 40, 26, 7), shade(brass, -0.25)),
            part(R(92, 128, 40, 50, 12), shade(brass, -0.25)),
            part(R(268, 128, 40, 50, 12), shade(brass, -0.25)),
            part(
              P("M112 226Q200 262 288 226L300 262Q200 300 100 262Z"),
              shade(brass, -0.25),
              4
            ),
            part(E(200, 150, 94), brass),
          ],
          top:
            line("M128 120Q142 84 176 68", 9, "#fff3c4", 0.8) +
            dot(200, 154, 66, shade(brass, -0.3)) +
            `<clipPath id="${window}"><circle cx="200" cy="154" r="54"/></clipPath>` +
            `<circle cx="200" cy="154" r="54" fill="#8fe3ff" stroke="${INK}" stroke-width="7"/>` +
            `<g clip-path="url(#${window})">` +
            blob(200, 196, 62, 70, SHEET) +
            peep(178, 160, 14, 19) +
            peep(224, 160, 14, 19) +
            gape(201, 192, 9, 8, false) +
            line("M162 126Q176 112 196 110", 7, "#ffffff", 0.9) +
            `</g>` +
            hoop(200, 154, 54, INK, 7) +
            [0, 1, 2, 3, 4, 5, 6, 7]
              .map((i) =>
                dot(
                  200 + Math.cos((i / 8) * Math.PI * 2 + 0.4) * 78,
                  152 + Math.sin((i / 8) * Math.PI * 2 + 0.4) * 78,
                  5,
                  shade(brass, -0.45)
                )
              )
              .join("") +
            line("M124 250Q200 282 276 250", 6, shade(brass, -0.45)),
        },
      ],
      {
        glow: "#bfe6ff",
        front:
          hoop(60, 150, 13, "#ffffff", 5, 0.85) +
          hoop(84, 96, 8, "#ffffff", 4, 0.85) +
          hoop(46, 60, 6, "#ffffff", 4, 0.85) +
          hoop(346, 190, 11, "#ffffff", 5, 0.85) +
          hoop(366, 130, 7, "#ffffff", 4, 0.85) +
          shape(
            "M62 318Q84 298 106 318Q84 338 62 318ZM62 318L44 304V332Z",
            "#ff7b00",
            5
          ) +
          dot(92, 314, 3.5, INK),
      }
    );
  };

  const punk = () => {
    const pink = "#ff2e93";
    const d = sheet(200, 124, 330, {
      head: 72,
      hem: 90,
      lobes: 5,
      cut: "spikes",
      drop: 14,
    });
    const spikes = [-158, -128, -98, -68, -38].map((degrees, i) => {
      const a = (degrees * Math.PI) / 180;
      const at = (angle, radius) =>
        `${(200 + Math.cos(angle) * radius).toFixed(1)} ${(196 + Math.sin(angle) * radius).toFixed(1)}`;
      return part(
        P(
          `M${at(a - 0.3, 62)}L${at(a, i === 2 ? 150 : 138)}L${at(a + 0.3, 62)}Z`
        ),
        i % 2 ? "#ff7ac0" : pink,
        6
      );
    });
    return scene(
      sky("#b6f000", "#0f4d0a") +
        haze(200, 210, 220, "#eaff7a", 0.45) +
        bolt(58, 40, 1.15, 8) +
        bolt(350, 196, 1.05, -6) +
        bolt(52, 262, 0.7, -10),
      [
        { sw: 8, parts: spikes },
        {
          parts: [
            limb("M132 262Q104 276 102 306", SHEET, 22),
            limb("M268 262Q298 262 306 232", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(172, 196, 17, 21) +
            peep(232, 200, 11, 14) +
            line("M146 166L194 180", 11) +
            line("M256 176L216 184", 11) +
            line("M166 238Q200 250 236 232", 8) +
            shape("M186 242Q182 286 204 288Q226 286 222 240Z", TONGUE, 6) +
            line("M204 252V272", 4, "#c2185b") +
            fill("M124 274Q200 300 276 274L280 296Q200 322 120 296Z", INK) +
            [140, 170, 200, 230, 260]
              .map((x) =>
                shape(
                  `M${x - 9} ${290 + Math.abs(x - 200) * -0.07 + 10}L${x} ${270 + Math.abs(x - 200) * -0.07 + 10}L${x + 9} ${290 + Math.abs(x - 200) * -0.07 + 10}Z`,
                  "#e2e8f0",
                  4
                )
              )
              .join(""),
        },
        {
          sw: 5,
          lit: false,
          parts: [
            limb(
              "M250 150L284 214Q290 232 274 230Q262 228 262 214L270 160",
              "#e2e8f0",
              6
            ),
          ],
          top: dot(250, 150, 8, "#e2e8f0") + hoop(250, 150, 8, INK, 5),
        },
      ],
      { glow: "#f6ffc4" }
    );
  };

  const king = () => {
    const gold = "#ffc930";
    const velvet = "#d1123f";
    const d = sheet(200, 134, 312, { head: 90, hem: 122, lobes: 5, drop: 13 });
    const lattice = Array.from({ length: 9 }, (_, i) =>
      line(
        `M${i * 100 - 400} 0L${i * 100} 400M${i * 100} 0L${i * 100 - 400} 400`,
        4,
        gold,
        0.16
      )
    ).join("");
    return scene(
      sky("#8b2fe0", "#27084d") +
        lattice +
        haze(200, 120, 220, "#e9b8ff", 0.35),
      [
        {
          sw: 8,
          parts: [
            part(E(92, 52, 17), gold),
            part(E(308, 52, 17), gold),
            part(R(78, 42, 244, 322, 34), gold),
            part(R(46, 252, 62, 40, 14), gold),
            part(R(292, 252, 62, 40, 14), gold),
          ],
          top:
            `<rect x="98" y="62" width="204" height="284" rx="22" fill="${velvet}" stroke="${INK}" stroke-width="6"/>` +
            [
              [150, 96],
              [250, 96],
              [200, 124],
              [124, 140],
              [276, 140],
            ]
              .map(([x, y]) => fill(star(x, y, 9, 5, 4), shade(velvet, -0.3)))
              .join(""),
        },
        {
          parts: [
            limb("M88 262Q70 262 62 256", SHEET, 24),
            limb("M312 262Q326 256 334 236", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            line("M144 226Q162 244 180 226", 9) +
            line("M220 226Q238 244 256 226", 9) +
            line("M138 204L182 210", 8) +
            line("M262 204L218 210", 8) +
            blush(138, 252) +
            blush(262, 252) +
            line("M176 262Q204 280 226 256", 8),
        },
        {
          sw: 8,
          parts: [
            part(E(134, 84, 9), gold),
            part(E(200, 66, 10), gold),
            part(E(266, 84, 9), gold),
            part(
              P("M142 156L134 90L170 124L200 72L230 124L266 90L258 156Z"),
              gold,
              4
            ),
          ],
          top:
            fill("M140 138H260L258 156H142Z", shade(gold, -0.22)) +
            dot(200, 126, 10, "#e63946") +
            hoop(200, 126, 10, INK, 4) +
            dot(164, 140, 6, "#22d3ee") +
            dot(236, 140, 6, "#22d3ee"),
        },
        {
          sw: 7,
          parts: [
            limb("M338 316V172", gold, 9),
            part(E(338, 160, 19), "#22d3ee"),
          ],
          top: line("M330 152Q334 146 340 146", 4, "#ffffff", 0.9),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(E(336, 240, 15, 13), SHEET)],
        },
      ],
      { glow: "#f3d9ff", strength: 0.45 }
    );
  };

  const ninja = () => {
    const hood = "#23264a";
    const red = "#ff2e4d";
    const d =
      "M138 166A78 78 0 0 1 294 166C294 224 282 262 244 300C216 328 170 350 104 364C128 340 130 324 120 312C102 320 88 322 68 320C108 296 138 236 138 166Z";
    const blade = (x, y, radius, angle) =>
      `<path d="${star(x, y, radius, radius * 0.36, 4, angle)}" fill="#dfe6f3" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
      dot(x, y, radius * 0.2, INK);
    return scene(
      sky("#1f1d5c", "#030416") +
        stars(23, 12) +
        moon(206, 190, 158, "#ffcf4a") +
        blob(70, 84, 90, 13, "#030416", 0.85) +
        blob(340, 270, 100, 13, "#030416", 0.85) +
        fill(
          "M0 400V356Q40 350 70 372L84 360H150L164 372Q200 352 236 372L250 360H316L330 372Q360 350 400 356V400Z",
          "#030416"
        ),
      [
        {
          sw: 7,
          parts: [
            part(P("M146 150L58 112L84 152Z"), red, 4),
            part(P("M146 160L50 176L92 190Z"), red, 4),
          ],
        },
        {
          parts: [
            limb("M282 226Q316 222 334 196", SHEET, 24),
            limb("M150 250Q124 262 96 250", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d, -12, -10) +
            fill("M139 158A78 78 0 0 1 293 158Q216 140 139 158Z", hood) +
            fill(
              "M142 200Q216 214 290 200C288 228 280 250 268 268Q214 248 148 254C144 238 141 220 142 200Z",
              hood
            ) +
            line("M142 200Q216 214 290 200", 6) +
            line("M139 158Q216 140 293 158", 13, red) +
            blob(184, 182, 13, 14, INK) +
            blob(246, 182, 13, 14, INK) +
            dot(180, 178, 4.5, "#ffffff") +
            dot(242, 178, 4.5, "#ffffff") +
            line("M160 164L200 176", 9) +
            line("M270 164L230 176", 9),
        },
      ],
      {
        glow: "#fff1b8",
        strength: 0.35,
        front:
          blade(348, 160, 30, 0.3) +
          blade(330, 66, 21, 0.9) +
          line("M300 96L282 110", 6, "#ffffff", 0.8) +
          line("M312 180L296 186", 6, "#ffffff", 0.8),
      }
    );
  };

  const detective = () => {
    const brass = "#f4a300";
    const plaid = "#a8743a";
    const d = sheet(172, 98, 326, { head: 84, hem: 100 });
    const lens = id();
    return scene(
      sky("#9a9a52", "#1d2010") +
        haze(52, 96, 130, "#fff2a8", 0.75) +
        fill("M44 400V112h14V400ZM30 104h42l-8 -34h-26Z", "#12140a") +
        blob(330, 120, 150, 22, "#ffffff", 0.12) +
        blob(90, 232, 170, 24, "#ffffff", 0.12) +
        blob(300, 352, 190, 28, "#ffffff", 0.14),
      [
        {
          parts: [
            limb("M92 258Q66 270 66 300", SHEET, 24),
            limb("M256 280Q292 304 322 300", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(134, 200, 13, 17) +
            line("M110 172L154 168", 9) +
            line("M124 262Q146 250 168 262", 8),
        },
        {
          sw: 8,
          parts: [
            part(
              P("M232 150Q292 146 312 172Q270 180 226 172Z"),
              shade(plaid, -0.2),
              4
            ),
            part(
              P("M90 164Q86 86 172 84Q258 86 256 164Q172 140 90 164Z"),
              plaid,
              4
            ),
            part(E(172, 84, 11), shade(plaid, -0.2)),
          ],
          top:
            line(
              "M130 96V148M172 88V140M214 96V148",
              5,
              shade(plaid, -0.3),
              0.7
            ) + line("M96 128Q172 108 250 128", 5, shade(plaid, -0.3), 0.7),
        },
        {
          sw: 8,
          parts: [
            limb("M298 268L352 334", "#7c4a1e", 17),
            part(E(254, 222, 68), brass),
          ],
          top:
            `<clipPath id="${lens}"><circle cx="254" cy="222" r="53"/></clipPath>` +
            `<circle cx="254" cy="222" r="53" fill="#eafcff" stroke="${INK}" stroke-width="7"/>` +
            `<g clip-path="url(#${lens})">` +
            blob(250, 226, 29, 37, INK) +
            dot(238, 208, 12, "#ffffff") +
            dot(262, 242, 5, "#ffffff") +
            line("M212 176Q250 160 292 180", 9) +
            fill(
              "M290 180A53 53 0 0 1 300 250Q318 220 290 180Z",
              "#8fe3ff",
              0.7
            ) +
            `</g>` +
            line("M214 206Q220 186 238 178", 6, "#ffffff", 0.95),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(E(322, 300, 17, 15), SHEET)],
        },
      ],
      { glow: "#fff8d0", strength: 0.5 }
    );
  };

  const surfer = () => {
    const board = "#ff9f1c";
    const d = sheet(214, 70, 262, { head: 72, hem: 92, lean: 10 });
    const foam = [
      [22, 150, 20],
      [48, 112, 22],
      [84, 82, 24],
      [128, 62, 24],
      [174, 56, 22],
      [216, 62, 20],
      [250, 78, 16],
    ]
      .map(([x, y, r]) => dot(x, y, r, "#ffffff"))
      .join("");
    return scene(
      sky("#0aa3c2", "#062a4a") +
        stars(5, 10, { bottom: 200 }) +
        moon(336, 70, 34) +
        fill(
          "M0 400V150C40 60 190 20 268 88C210 76 150 104 128 160C104 230 170 296 400 300V400Z",
          "#19d3e6"
        ) +
        fill(
          "M0 400V230C50 250 90 300 190 316C260 326 330 318 400 322V400Z",
          "#0b8fb3"
        ) +
        foam +
        line("M150 150Q150 110 196 92", 8, "#b8f6ff", 0.8) +
        line("M40 250Q110 300 220 312", 7, "#b8f6ff", 0.6),
      [
        {
          sw: 8,
          t: "rotate(-10 200 306)",
          parts: [part(E(206, 306, 164, 24), board)],
          top:
            line("M60 306H350", 8, "#ffffff") +
            fill("M330 292Q364 298 370 306Q364 314 330 320Z", "#e63946"),
        },
        {
          parts: [
            limb("M140 196Q100 180 78 148", SHEET, 24),
            limb("M296 200Q334 210 356 244", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(200, 138, 13, 17) +
            peep(250, 138, 13, 17) +
            mouth(226, 166, 30, 34) +
            blush(176, 164, 12) +
            blush(274, 164, 12) +
            [
              [150, 206, "#ff5fa2"],
              [176, 222, "#ffd23f"],
              [206, 230, "#ff5fa2"],
              [238, 230, "#ffd23f"],
              [268, 222, "#ff5fa2"],
              [292, 206, "#ffd23f"],
            ]
              .map(
                ([x, y, color]) =>
                  `<circle cx="${x}" cy="${y}" r="13" fill="${color}" stroke="${INK}" stroke-width="5"/>` +
                  dot(x, y, 4, "#ffffff")
              )
              .join(""),
        },
      ],
      {
        glow: "#d9fbff",
        front:
          dot(60, 330, 9, "#ffffff", 0.9) +
          dot(96, 356, 6, "#ffffff", 0.9) +
          dot(30, 372, 7, "#ffffff", 0.9) +
          dot(372, 268, 6, "#ffffff", 0.9),
      }
    );
  };

  const rocker = () => {
    const red = "#ff2233";
    const d = sheet(196, 64, 300, { head: 80, hem: 98, lean: -14 });
    return scene(
      sky("#e0142a", "#22030a") +
        beam(40, -40, -24, 50, "#ffe45c", 0.22) +
        beam(360, -40, 24, 50, "#ffe45c", 0.22) +
        beam(200, -40, 0, 40, "#ffffff", 0.12) +
        bolt(52, 150, 0.9, 10) +
        bolt(350, 232, 0.85, -8),
      [
        {
          parts: [part(P(d), SHEET)],
          top:
            shadow(d) +
            line("M128 122L158 136L128 150", 9) +
            line("M236 122L206 136L236 150", 9) +
            gape(182, 190, 36, 40) +
            fill(
              "M152 172Q182 160 212 172L208 182Q182 172 156 182Z",
              "#ffffff"
            ),
        },
        {
          sw: 8,
          parts: [
            limb("M214 280L338 150", "#3a2a20", 17),
            part(P("M322 124L372 106L362 160L338 166Z"), red, 5),
            part(
              P(
                "M84 262L176 250L212 228L246 276L288 332L208 322L152 366L156 306Z"
              ),
              red,
              6
            ),
          ],
          top:
            fill("M150 280L206 266L236 300L190 312Z", "#ffffff") +
            line("M166 296L340 148", 3, "#fff2c2") +
            line("M178 304L346 156", 3, "#fff2c2") +
            [0, 1, 2, 3, 4]
              .map((i) =>
                line(`M${238 + i * 20} ${244 - i * 21}l12 12`, 4, "#c9b79c")
              )
              .join("") +
            dot(338, 128, 5, "#ffe45c") +
            dot(356, 124, 5, "#ffe45c") +
            dot(352, 146, 5, "#ffe45c") +
            dot(112, 276, 6, "#ffe45c") +
            dot(180, 340, 6, "#ffe45c"),
        },
        {
          sw: 7,
          lit: false,
          parts: [
            limb("M270 196Q300 196 308 178", SHEET, 22),
            limb("M118 226Q110 262 178 292", SHEET, 22),
          ],
        },
      ],
      { glow: "#ffd9d0" }
    );
  };

  const boxer = () => {
    const red = "#e8112d";
    const d = sheet(200, 70, 322, { head: 98, hem: 72 });
    const glove = (x, y, flip) => [
      part(R(x - 26, y + 26, 52, 36, 8), "#ffffff"),
      part(E(x + flip * 34, y + 6, 20, 24), red),
      part(E(x, y, 46, 44), red),
    ];
    return scene(
      sky("#ffc928", "#7a2a08") +
        beam(0, -20, -38, 70, "#ffffff", 0.3) +
        beam(400, -20, 38, 70, "#ffffff", 0.3) +
        line("M-10 236H410", 9, "#e8112d") +
        line("M-10 284H410", 9, "#ffffff") +
        line("M-10 332H410", 9, "#1d4ed8"),
      [
        {
          parts: [
            limb("M112 262Q84 270 82 262", SHEET, 24),
            limb("M288 250Q310 240 312 226", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            blob(160, 172, 30, 28, "#8b5cf6", 0.55) +
            line("M142 174Q160 186 178 174", 9) +
            peep(238, 172, 14, 18) +
            line("M266 142L220 152", 11) +
            line("M134 146L180 154", 11) +
            mouth(200, 208, 34, 26, { teeth: true }) +
            shape("M186 100h34v14h-34z", "#f2c79b", 4) +
            line("M196 107h14", 4, "#c98f5a") +
            fill(
              "M124 282Q200 306 276 282L274 312Q200 336 126 312Z",
              "#ffc928"
            ) +
            line("M124 282Q200 306 276 282", 6) +
            line("M126 312Q200 336 274 312", 6) +
            `<circle cx="200" cy="310" r="24" fill="#ffe45c" stroke="${INK}" stroke-width="6"/>` +
            fill(star(200, 310, 13, 5.5, 5), "#e8112d"),
        },
        {
          sw: 8,
          parts: [...glove(84, 226, 1), ...glove(316, 186, -1)],
          top:
            line("M58 268H110", 5, FOLD) +
            line("M290 228H342", 5, FOLD) +
            line("M56 212Q62 192 80 186", 7, "#ffffff", 0.8) +
            line("M330 152Q346 158 352 174", 7, "#ffffff", 0.8) +
            line("M106 250Q116 240 118 226", 5, shade(red, -0.35)) +
            line("M294 210Q284 200 282 186", 5, shade(red, -0.35)),
        },
      ],
      {
        glow: "#fff6d0",
        strength: 0.5,
        front: tear(292, 96, 9) + tear(316, 124, 7),
      }
    );
  };

  const juggler = () => {
    const d = sheet(200, 160, 330, { head: 76, hem: 94 });
    const ribbon = (y, height, color, phase, opacity) => {
      const name = id();
      let path = "";
      let back = "";
      for (let x = -10; x <= 410; x += 14) {
        const top = y + Math.sin((x + phase) / 58) * 24;
        path += `${x === -10 ? "M" : "L"}${x} ${top.toFixed(1)}`;
        back = `L${x} ${(top + height + Math.sin((x + phase) / 21) * 22).toFixed(1)}${back}`;
      }
      return (
        `<linearGradient id="${name}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>` +
        `<path d="${path}${back}Z" fill="url(#${name})"/>`
      );
    };
    const balls = [
      [52, 200, 23, "#ff2e4d"],
      [108, 104, 25, "#ffd23f"],
      [200, 58, 27, "#22d3ee"],
      [292, 104, 25, "#ff5fa2"],
      [348, 200, 23, "#a3e635"],
    ];
    return scene(
      sky("#06314a", "#020814") +
        stars(31, 16, { bottom: 380 }) +
        ribbon(30, 150, "#3dffb0", 0, 0.75) +
        ribbon(120, 130, "#c084fc", 120, 0.6) +
        ribbon(230, 120, "#3dffb0", 260, 0.4),
      [
        {
          parts: [
            limb("M132 262Q94 252 78 222", SHEET, 24),
            limb("M268 262Q306 252 322 222", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(174, 224, 14, 18) +
            peep(226, 224, 14, 18) +
            dot(171, 213, 5.5, "#ffffff") +
            dot(223, 213, 5.5, "#ffffff") +
            line("M176 266Q200 280 224 264", 8) +
            shape("M206 271Q206 292 219 290Q230 286 223 267Z", TONGUE, 5) +
            fill(
              "M110 296L134 328L158 302L180 334L200 306L220 334L242 302L266 328L290 296Q200 278 110 296Z",
              "#ff2e4d"
            ) +
            fill(
              "M158 302L180 334L200 306L188 290ZM242 302L266 328L290 296L268 290Z",
              "#ffd23f"
            ) +
            line(
              "M110 296L134 328L158 302L180 334L200 306L220 334L242 302L266 328L290 296",
              6
            ) +
            line("M110 296Q200 278 290 296", 6) +
            [134, 180, 220, 266]
              .map((x, i) => ball(x, i % 3 ? 340 : 334, 7, "#ffd23f", 4))
              .join(""),
        },
      ],
      {
        glow: "#d6fff0",
        front:
          line("M66 170Q74 142 90 124", 6, "#ffffff", 0.6) +
          line("M134 80Q154 66 174 60", 6, "#ffffff", 0.6) +
          line("M226 60Q248 66 266 80", 6, "#ffffff", 0.6) +
          line("M310 124Q326 142 334 170", 6, "#ffffff", 0.6) +
          balls.map(([x, y, r, color]) => ball(x, y, r, color, 7)).join(""),
      }
    );
  };

  const dogwalk = () => {
    const red = "#ff3b4e";
    const d =
      "M172 66A64 64 0 0 1 172 194C138 198 112 176 80 186C62 192 48 204 30 202Q6 190 24 172Q0 158 22 144Q-2 130 22 116Q2 100 30 84C60 70 96 94 128 82C144 76 156 66 172 66Z";
    const fence = Array.from({ length: 11 }, (_, i) => {
      const x = i * 40 - 6;
      return `M${x} 340V272L${x + 12} 258L${x + 24} 272V340Z`;
    }).join("");
    return scene(
      sky("#2748b8", "#0a0d2c") +
        stars(17, 16, { bottom: 240 }) +
        moon(322, 72, 42) +
        fill(fence, "#1b2a7a") +
        fill("M0 296H400V310H0Z", "#1b2a7a") +
        swell(346, 6, 180, "#0a0f3a", 60),
      [
        {
          t: "rotate(14 172 130) translate(6 4)",
          parts: [
            limb("M222 176Q248 180 262 200", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d, -6, -12) +
            peep(160, 118, 15, 20) +
            peep(206, 118, 15, 20) +
            line("M136 98L170 84", 8) +
            line("M230 98L196 84", 8) +
            gape(184, 160, 20, 19) +
            tear(120, 92, 8) +
            tear(98, 120, 6),
        },
        {
          sw: 8,
          parts: [
            limb("M232 282Q206 272 204 246", SHEET, 13),
            limb("M246 318L222 350", SHEET, 22),
            limb("M266 324L254 358", SHEET, 22),
            limb("M312 324L330 358", SHEET, 22),
            limb("M330 316L360 344", SHEET, 22),
            part(R(226, 264, 118, 66, 32), SHEET),
            part(E(326, 250, 40, 36), SHEET),
            part(E(362, 266, 24, 18), SHEET),
          ],
          top:
            fill("M230 302Q284 328 340 302V316Q284 340 236 322Z", FOLD) +
            shape("M304 222Q278 228 282 272Q306 268 316 240Z", FOLD, 6) +
            blob(380, 260, 10, 8, INK) +
            peep(336, 244, 8, 11) +
            line("M352 280Q364 286 376 278", 6) +
            shape("M356 282Q354 302 366 302Q376 300 372 282Z", TONGUE, 5) +
            line("M292 264Q298 284 318 292", 13, red) +
            dot(304, 284, 6, "#ffd23f"),
        },
      ],
      {
        glow: "#d5e0ff",
        front:
          line("M256 214Q276 240 296 268", 11, INK) +
          line("M256 214Q276 240 296 268", 5, red) +
          line("M150 318H206M130 346H190M182 290H216", 6, "#ffffff", 0.55) +
          dot(210, 362, 9, "#ffffff", 0.5) +
          dot(190, 372, 6, "#ffffff", 0.5),
      }
    );
  };

  const bath = () => {
    const tub = "#2dd4bf";
    const d = sheet(186, 66, 262, { head: 76, hem: 82, lobes: 2 });
    const suds = [
      [84, 214, 24],
      [120, 202, 20],
      [258, 206, 22],
      [226, 216, 16],
      [150, 218, 16],
      [60, 232, 16],
      [330, 228, 18],
    ].map(([x, y, r]) => part(E(x, y, r), "#ffffff"));
    const tiles = Array.from({ length: 7 }, (_, i) =>
      line(`M${i * 66 + 2} 0V400M0 ${i * 66 + 2}H400`, 4, "#ffffff", 0.14)
    ).join("");
    return scene(
      sky("#ff5fa2", "#8a1158") +
        tiles +
        haze(200, 180, 220, "#ffd0e6", 0.4) +
        hoop(52, 70, 20, "#ffffff", 5, 0.7) +
        hoop(96, 122, 11, "#ffffff", 4, 0.7) +
        hoop(346, 60, 15, "#ffffff", 5, 0.7) +
        hoop(318, 118, 9, "#ffffff", 4, 0.7) +
        hoop(366, 150, 7, "#ffffff", 4, 0.7),
      [
        {
          parts: [limb("M118 196Q76 176 66 136", SHEET, 24), part(P(d), SHEET)],
          top:
            shadow(d) +
            line("M144 156Q159 172 174 156", 9) +
            line("M202 156Q217 172 232 156", 9) +
            blush(134, 180, 13) +
            blush(242, 180, 13) +
            line("M170 184Q188 200 206 184", 8),
        },
        {
          sw: 7,
          parts: [
            part(
              P("M108 132Q92 60 186 50Q280 60 266 132Q186 98 108 132Z"),
              "#ffd23f",
              6
            ),
          ],
          top:
            line(
              "M108 132Q128 112 148 119Q168 102 188 110Q208 100 228 114Q248 110 266 132",
              6
            ) +
            dot(148, 84, 6, "#ffffff") +
            dot(196, 72, 6, "#ffffff") +
            dot(238, 90, 6, "#ffffff"),
        },
        {
          sw: 7,
          t: "rotate(-24 66 110)",
          parts: [
            limb("M66 140V96", "#9c5a25", 10),
            part(R(48, 56, 36, 42, 12), "#9c5a25"),
          ],
          top: line("M56 62V50M66 62V48M76 62V50", 5, "#ffffff"),
        },
        {
          sw: 9,
          parts: [
            part(E(108, 350, 22, 18), "#ffc930"),
            part(E(292, 350, 22, 18), "#ffc930"),
            part(P("M58 244H342Q342 326 282 340H118Q58 326 58 244Z"), tub),
            part(R(40, 226, 320, 32, 16), shade(tub, 0.45)),
          ],
          top:
            fill(
              "M250 262H336Q332 316 280 334H240Q292 316 250 262Z",
              shade(tub, -0.18)
            ) + line("M84 276Q88 304 110 320", 8, "#ffffff", 0.7),
        },
        {
          sw: 6,
          parts: suds,
          top:
            line("M72 208Q76 198 86 196", 4, "#b6e6ff") +
            line("M248 200Q252 190 262 188", 4, "#b6e6ff") +
            line("M322 224Q326 216 334 214", 4, "#b6e6ff"),
        },
        {
          sw: 6,
          parts: [
            part(P("M318 180L340 174L334 194Z"), "#ff7b00", 3),
            part(E(300, 176, 17), "#ffd23f"),
            part(E(288, 204, 26, 18), "#ffd23f"),
          ],
          top: dot(304, 172, 4, INK),
        },
      ],
      { glow: "#ffe3f1" }
    );
  };

  const jar = () => {
    const glass = "#c9f3ff";
    const cork = "#c08a4d";
    const ghost =
      "M118 196Q116 132 170 132Q200 114 230 132Q284 132 282 196V296Q282 326 262 326Q250 312 238 326Q226 340 214 326Q202 312 188 326Q176 340 162 326Q150 312 138 326Q118 326 118 296Z";
    const fly = (x, y, size) =>
      haze(x, y, size * 5, "#f6ff7a", 0.8) + dot(x, y, size, "#fbffb8");
    return scene(
      sky("#1f9d55", "#03200f") +
        fill(
          "M0 400V352L14 320L26 356L44 308L58 352L76 326L90 360L112 330L120 400ZM280 400L292 340L306 362L322 316L338 356L352 328L366 360L382 322L400 352V400Z",
          "#02160a"
        ) +
        fly(46, 96, 6) +
        fly(352, 150, 7) +
        fly(60, 250, 5) +
        fly(344, 60, 5) +
        fly(366, 262, 5),
      [
        {
          sw: 9,
          parts: [
            part(P("M136 30H264L254 76H146Z"), cork, 4),
            part(R(118, 70, 164, 40, 10), glass),
            part(R(92, 100, 216, 264, 46), glass),
          ],
          top:
            line("M158 44H244", 5, shade(cork, -0.25)) +
            line("M166 60H238", 5, shade(cork, -0.25)) +
            line("M118 110H282", 7, shade(glass, -0.25)),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(P(ghost), SHEET)],
          top:
            shadow(ghost, -10, -8) +
            peep(166, 206, 19, 22) +
            peep(236, 206, 19, 22) +
            line("M140 180L184 166", 9) +
            line("M262 180L218 166", 9) +
            blush(146, 240, 16) +
            blush(256, 240, 16) +
            line("M174 262Q188 246 201 258Q214 270 228 254", 8) +
            blob(201, 290, 34, 12, "#ffffff", 0.9),
        },
        {
          sw: 6,
          lit: false,
          parts: [
            part(E(126, 262, 15, 22), SHEET),
            part(E(276, 262, 15, 22), SHEET),
          ],
          top:
            line("M120 252V270M130 250V272", 4, FOLD) +
            line("M270 250V272M280 252V270", 4, FOLD),
        },
      ],
      {
        glow: "#eaffc2",
        front:
          `<rect x="97" y="105" width="206" height="254" rx="41" fill="#7fe3ff" opacity="0.1"/>` +
          line("M116 150V300", 10, "#ffffff", 0.75) +
          line("M116 320V332", 10, "#ffffff", 0.75) +
          line("M284 140V180", 7, "#ffffff", 0.5) +
          tear(262, 176, 8),
      }
    );
  };

  const trenchcoat = () => {
    const coat = "#d9a45f";
    const dark = shade(coat, -0.28);
    const hat = "#5b3a26";
    const windows = random(9);
    const city = [
      [0, 250, 54],
      [54, 200, 46],
      [100, 270, 40],
      [264, 230, 44],
      [308, 180, 50],
      [358, 260, 42],
    ]
      .map(([x, y, w]) => {
        let lights = "";
        for (let row = y + 14; row < 390; row += 26) {
          for (let column = x + 8; column < x + w - 12; column += 16) {
            if (windows() > 0.45) lights += `M${column} ${row}h8v12h-8Z`;
          }
        }
        return (
          fill(`M${x} 400V${y}h${w}V400Z`, "#33100a") + fill(lights, "#ffe08a")
        );
      })
      .join("");
    const feet =
      "M126 300H274V354Q262 382 250 354Q238 382 226 354Q214 382 200 354Q186 382 174 354Q162 382 150 354Q138 382 126 354Z";
    return scene(
      sky("#ffa51f", "#5a1a06") + dot(84, 96, 56, "#ffe9a8", 0.9) + city,
      [
        {
          sw: 8,
          parts: [part(P(feet), SHEET)],
          top: peep(176, 344, 9, 11) + peep(224, 344, 9, 11),
        },
        {
          sw: 8,
          parts: [part(E(200, 104, 52, 54), SHEET)],
          top:
            peep(184, 100, 10, 14) +
            peep(226, 100, 10, 14) +
            line("M190 128Q200 122 208 128Q216 134 226 128", 6) +
            blush(170, 122, 9),
        },
        {
          sw: 9,
          parts: [
            limb("M148 170Q112 200 110 262", coat, 34),
            limb("M252 170Q288 200 290 262", coat, 34),
            part(P("M146 146Q200 176 254 146L280 318H120Z"), coat, 6),
          ],
          top:
            fill("M190 164L166 238H234L210 164Q200 170 190 164Z", "#1c1010") +
            line("M190 164L166 238M210 164L234 238", 6) +
            dot(186, 210, 11, "#ffffff") +
            dot(214, 210, 11, "#ffffff") +
            dot(188, 212, 5, INK) +
            dot(216, 212, 5, INK) +
            shape("M146 146L196 168L168 206L138 176Z", dark, 6) +
            shape("M254 146L204 168L232 206L262 176Z", dark, 6) +
            fill("M126 240H274L276 262H124Z", dark) +
            line("M126 240H274M124 262H276", 6) +
            `<rect x="186" y="236" width="28" height="30" rx="5" fill="#ffc930" stroke="${INK}" stroke-width="6"/>` +
            dot(160, 288, 6, INK) +
            dot(240, 288, 6, INK) +
            line("M200 270V316", 5, dark),
        },
        {
          sw: 7,
          lit: false,
          parts: [
            part(E(110, 276, 16, 15), SHEET),
            part(E(290, 276, 16, 15), SHEET),
          ],
        },
        {
          sw: 8,
          parts: [
            part(
              P("M156 66Q152 18 184 24Q200 34 216 24Q248 18 244 66Z"),
              hat,
              4
            ),
            part(E(200, 68, 80, 14), hat),
          ],
          top: line("M158 52Q200 62 242 52", 9, "#e63946"),
        },
      ],
      { glow: "#fff0c9", front: tear(258, 106, 8) }
    );
  };

  const spaghetti = () => {
    const noodle = "#ffd866";
    const d = sheet(190, 46, 290, { head: 100, hem: 116, lobes: 5 });
    return scene(
      sky("#a21caf", "#22062b") +
        stars(41, 12, { color: "#ffc6f7", bottom: 300 }) +
        haze(190, 160, 220, "#f0a6ff", 0.35) +
        fill("M0 330H400V400H0Z", "#fff1f1") +
        fill(
          Array.from(
            { length: 8 },
            (_, i) => `M${i * 56 - 20} 330h28v70h-28Z`
          ).join(""),
          "#e63946",
          0.55
        ) +
        fill("M0 344H400V366H0Z", "#e63946", 0.55) +
        fill("M0 330H400V338H0Z", "#22062b", 0.35),
      [
        {
          parts: [
            limb("M280 220Q312 210 320 180", SHEET, 24),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            glee(148, 140, 20, 14, 9) +
            glee(232, 140, 20, 14, 9) +
            blush(118, 176, 17) +
            blush(262, 176, 17) +
            dot(96, 220, 7, "#e63946") +
            dot(112, 240, 4, "#e63946") +
            dot(270, 240, 6, "#e63946") +
            dot(226, 96, 5, "#e63946") +
            gape(190, 200, 20, 17, false),
        },
        {
          sw: 6,
          lit: false,
          parts: [
            limb("M178 204Q160 222 172 242Q184 262 168 300", noodle, 7),
            limb("M186 206Q176 228 188 248Q198 268 188 300", noodle, 7),
            limb("M194 206Q206 226 196 246Q188 268 204 300", noodle, 7),
            limb("M202 204Q224 220 212 244Q202 266 224 300", noodle, 7),
          ],
        },
        {
          sw: 8,
          parts: [
            part(E(132, 296, 30, 20), noodle),
            part(E(190, 286, 44, 24), noodle),
            part(E(250, 296, 30, 20), noodle),
            part(
              P("M78 300H302Q296 372 240 378H140Q84 372 78 300Z"),
              "#e63946"
            ),
            part(E(190, 302, 118, 16), "#ff6b6b"),
          ],
          top:
            blob(190, 300, 100, 12, noodle) +
            line(
              "M108 298Q130 284 150 298Q170 310 190 296Q212 282 234 298Q254 310 274 296",
              5,
              "#d9a21b"
            ) +
            line(
              "M124 306Q150 296 176 306M204 306Q232 314 258 304",
              5,
              "#d9a21b"
            ) +
            `<circle cx="150" cy="290" r="15" fill="#8d4a22" stroke="${INK}" stroke-width="6"/>` +
            `<circle cx="238" cy="288" r="15" fill="#8d4a22" stroke="${INK}" stroke-width="6"/>` +
            fill(
              "M136 282Q150 268 166 282Q152 276 136 282ZM224 280Q238 266 254 280Q240 274 224 280Z",
              "#e63946"
            ) +
            line("M104 334Q108 352 126 360", 8, "#ffffff", 0.6),
        },
        {
          sw: 6,
          parts: [
            limb("M320 196V110", "#d5dbea", 8),
            limb("M306 110V84M320 110V80M334 110V84", "#d5dbea", 6),
            part(E(320, 96, 28, 24), noodle),
            limb("M338 110Q352 130 342 152", noodle, 8),
          ],
          top:
            line("M300 92Q320 76 340 92", 5, "#d9a21b") +
            line("M298 104Q320 90 342 104", 5, "#d9a21b"),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(E(320, 186, 17, 15), SHEET)],
        },
      ],
      { glow: "#ffd9fb" }
    );
  };

  const umbrella = () => {
    const yellow = "#ffd23f";
    const d = sheet(158, 180, 320, { head: 68, hem: 84, drop: 13 });
    const rain = (() => {
      const next = random(77);
      let path = "";
      for (let i = 0; i < 46; i++) {
        const x = Math.round(next() * 440);
        const y = Math.round(next() * 400);
        path += `M${x} ${y}l-9 28`;
      }
      return `<path d="${path}" fill="none" stroke="#bcd7ff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>`;
    })();
    const canopy =
      "M-150 114Q-140 8 0 0Q140 8 150 114Q126 92 100 114Q76 92 50 114Q26 92 0 114Q-26 92 -50 114Q-76 92 -100 114Q-126 92 -150 114Z";
    const held = "rotate(-9 246 268) translate(246 36)";
    return scene(
      sky("#7187a8", "#161f33") +
        fill(
          "M-20 0H420V34Q380 64 340 38Q300 70 250 40Q200 72 150 40Q100 70 60 38Q20 64 -20 34Z",
          "#2a3550"
        ) +
        rain +
        blob(190, 374, 150, 15, "#0d1424", 0.7) +
        `<ellipse cx="190" cy="374" rx="112" ry="8" fill="none" stroke="#bcd7ff" stroke-width="4" opacity="0.5"/>`,
      [
        {
          sw: 7,
          parts: [
            part(
              P("M120 330H150V352H164Q172 352 172 362V370H120Z"),
              "#e63946",
              4
            ),
            part(
              P("M176 330H206V352H220Q228 352 228 362V370H176Z"),
              "#e63946",
              4
            ),
          ],
          top: line("M124 342H148M180 342H204", 5, "#ff9aa2"),
        },
        {
          parts: [
            limb("M222 280Q242 282 250 266", SHEET, 22),
            part(P(d), SHEET),
          ],
          top:
            shadow(d) +
            peep(134, 246, 13, 18) +
            peep(180, 246, 13, 18) +
            blush(112, 272, 12) +
            blush(204, 272, 12) +
            line("M142 278Q158 292 174 278", 8),
        },
        {
          sw: 8,
          t: held,
          parts: [
            limb("M0 8V264Q0 284 -18 284Q-32 284 -32 270", "#8d5524", 9),
            part(E(0, -4, 8, 12), "#8d5524"),
          ],
        },
        {
          sw: 9,
          t: held,
          parts: [part(P(canopy), yellow, 4)],
          top:
            fill(
              "M-100 114Q-76 92 -50 114Q-46 40 0 0Q-76 14 -100 114Z",
              shade(yellow, -0.16)
            ) +
            fill(
              "M50 114Q76 92 100 114Q76 14 0 0Q46 40 50 114Z",
              shade(yellow, -0.16)
            ) +
            line(
              "M0 0Q-46 40 -50 114M0 0Q46 40 50 114M0 0Q-76 14 -100 114M0 0Q76 14 100 114M0 0V114",
              5
            ) +
            line("M-112 62Q-88 30 -48 18", 7, "#ffffff", 0.7),
        },
        {
          sw: 7,
          lit: false,
          parts: [part(E(250, 258, 16, 14), SHEET)],
        },
      ],
      {
        glow: "#e1ecff",
        front: bolt(352, 236, 0.62, -8, "#fff7ae"),
      }
    );
  };

  const candle = () => {
    const brass = "#f0b429";
    const d =
      "M140 156A60 60 0 0 1 260 156V262Q260 292 298 300Q332 310 322 330Q308 344 200 344Q92 344 78 330Q68 310 102 300Q140 292 140 262Z";
    return scene(
      sky("#5a2a0c", "#0c0502") +
        haze(200, 90, 250, "#ffb42e", 0.75) +
        stars(13, 8, { color: "#ffd98a" }),
      [
        {
          sw: 8,
          parts: [
            limb("M352 318A20 20 0 1 0 352 358", brass, 10),
            part(E(200, 348, 150, 24), brass),
          ],
          top: line("M80 344Q200 368 320 344", 6, shade(brass, -0.3)),
        },
        {
          parts: [
            limb("M144 176V232", SHEET, 20),
            limb("M258 190V214", SHEET, 18),
            limb("M248 250V282", SHEET, 16),
            part(E(144, 240, 14, 18), SHEET),
            part(E(258, 220, 12, 16), SHEET),
            part(P(d), SHEET),
          ],
          top:
            shadow(d, -12, -8) +
            blob(176, 168, 13, 17, INK) +
            blob(226, 172, 13, 17, INK) +
            line("M176 178V206", 11) +
            line("M226 182V222", 11) +
            dot(172, 162, 4.5, "#ffffff") +
            dot(222, 166, 4.5, "#ffffff") +
            line("M158 146L192 142", 8) +
            line("M244 148L212 142", 8) +
            shape(
              "M182 240Q200 226 218 240Q224 276 200 280Q176 276 182 240Z",
              MOUTH,
              6
            ) +
            line("M112 316Q150 326 188 322", 6, FOLD),
        },
        {
          sw: 7,
          parts: [
            limb("M200 98V84", INK, 4),
            part(
              P(
                "M200 16C224 50 236 66 236 86A36 36 0 0 1 164 86C164 66 178 50 200 16Z"
              ),
              "#ff7b00"
            ),
          ],
          top: fill(
            "M200 56C212 72 218 82 218 92A18 18 0 0 1 182 92C182 82 190 72 200 56Z",
            "#ffe45c"
          ),
        },
      ],
      { glow: "#ffe6a8", strength: 0.6 }
    );
  };

  const cards = {
    pirate: pirate(),
    dj: dj(),
    chef: chef(),
    wizard: wizard(),
    cowboy: cowboy(),
    diver: diver(),
    punk: punk(),
    king: king(),
    ninja: ninja(),
    detective: detective(),
    surfer: surfer(),
    rocker: rocker(),
    boxer: boxer(),
    juggler: juggler(),
    dogwalk: dogwalk(),
    bath: bath(),
    jar: jar(),
    trenchcoat: trenchcoat(),
    spaghetti: spaghetti(),
    umbrella: umbrella(),
    candle: candle(),
  };

  return { name: "ghosts", cards };
};
