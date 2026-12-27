/*
 * Draws the card decks that are made here: "monsters" and "neon" in this
 * file, and one deck per file in scripts/decks.
 *
 *   node scripts/generate-cards.js            every deck
 *   node scripts/generate-cards.js freaks     only this one
 *
 * writes the vector sources to art/cards/<deck>/<name>.svg and, when
 * Playwright is available (it is not a dependency of this project), the
 * 400px WebP files the game uses to public/<deck>/<name>.webp.
 *
 * A file in scripts/decks exports (kit) => ({ name, cards }), where kit holds
 * the drawing helpers of this file and cards maps a card's name to the inside
 * of its 400x400 SVG, background included.
 *
 * After adding a card: list it in src/game/config.ts and public/sw.js.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const INK = "#161616";
const SW = 10;

/* ---------- helpers shared by both decks ---------- */

const circle = (cx, cy, r) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const shade = (hex, amount) => {
  const target = amount < 0 ? 0 : 255;
  const mix = Math.abs(amount);
  const channel = (i) =>
    Math.round(
      parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - mix) + target * mix
    )
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
};

const mirror = (content) =>
  `<g transform="translate(400 0) scale(-1 1)">${content}</g>`;
const both = (content) => content + mirror(content);

/* ---------- monsters: flat colours with one ink outline ---------- */

/* shapes carry an "@" where their paint attributes go */
const E = (cx, cy, rx, ry = rx) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" @/>`;
const R = (x, y, w, h, r) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" @/>`;
const P = (d) => `<path d="${d}" @/>`;

const part = (shape, fill, grow = 0) => ({ shape, fill, grow });
const limb = (d, fill, width) => ({ shape: P(d), fill, width });
const twin = (p) => [p, { ...p, shape: mirror(p.shape) }];

const ROUND = `stroke-linejoin="round" stroke-linecap="round"`;

/*
 * All parts are painted in ink first, grown by the outline width, and then in
 * their own colour: together they get a single outline around their union.
 */
const body = (parts, sw = SW) =>
  parts
    .map(({ shape, grow, width }) =>
      shape.replace(
        "@",
        width
          ? `fill="none" stroke="${INK}" stroke-width="${width + sw * 2}" ${ROUND}`
          : `fill="${INK}" stroke="${INK}" stroke-width="${grow + sw * 2}" ${ROUND}`
      )
    )
    .join("") +
  parts
    .map(({ shape, fill, grow, width }) =>
      shape.replace(
        "@",
        width
          ? `fill="none" stroke="${fill}" stroke-width="${width}" ${ROUND}`
          : `fill="${fill}" stroke="${fill}" stroke-width="${grow}" ${ROUND}`
      )
    )
    .join("");

const line = (d, width = 8, color = INK, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" ${ROUND}/>`;

const shape = (d, fill, sw = 6) =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" ${ROUND}/>`;

const dot = (cx, cy, r, fill, opacity = 1) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;

const blob = (cx, cy, rx, ry, fill, opacity = 1) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}"/>`;

const eye = (x, y, r, { px = 0, py = 0, white = "#ffffff", lid } = {}) => {
  const pr = r * 0.52;
  return (
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${white}" stroke="${INK}" stroke-width="7"/>` +
    dot(x + px, y + py, pr, INK) +
    dot(x + px - pr * 0.35, y + py - pr * 0.4, pr * 0.3, "#ffffff") +
    (lid
      ? shape(`M${x - r} ${y + 1}A${r} ${r} 0 0 1 ${x + r} ${y + 1}Z`, lid, 7)
      : "")
  );
};

const smile = (x, y, w, depth, width = 8) =>
  line(`M${x - w} ${y}Q${x} ${y + depth * 2} ${x + w} ${y}`, width);

const mouthPath = (x, y, w, h) => `M${x - w} ${y}A${w} ${h} 0 0 0 ${x + w} ${y}Z`;

/* open mouth, with a tongue or a row of teeth */
const mouth = (x, y, w, h, { teeth = false } = {}) =>
  `<path d="${mouthPath(x, y, w, h)}" fill="#4a1226"/>` +
  (teeth
    ? `<rect x="${x - w * 0.72}" y="${y}" width="${w * 1.44}" height="${h * 0.36}" fill="#ffffff" stroke="${INK}" stroke-width="5"/>` +
      [-0.24, 0.24]
        .map((f) => line(`M${x + w * f} ${y}v${h * 0.36}`, 5))
        .join("")
    : blob(x, y + h * 0.66, w * 0.42, h * 0.26, "#ff6b8b")) +
  `<path d="${mouthPath(x, y, w, h)}" fill="none" stroke="${INK}" stroke-width="7" ${ROUND}/>`;

const fang = (x, y, h = 24, w = 9) =>
  shape(`M${x - w} ${y}L${x} ${y + h}L${x + w} ${y}Z`, "#ffffff", 5);

const ring = (cx, cy, radius, count, make, start = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2;
    return make(
      Math.round(cx + Math.cos(angle) * radius),
      Math.round(cy + Math.sin(angle) * radius),
      angle,
      i
    );
  });

const star = (cx, cy, outer, inner, points, start = -Math.PI / 2) =>
  "M" +
  Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 ? inner : outer;
    const angle = start + (i / (points * 2)) * Math.PI * 2;
    return `${(cx + Math.cos(angle) * radius).toFixed(1)} ${(
      cy +
      Math.sin(angle) * radius
    ).toFixed(1)}`;
  }).join("L") +
  "Z";

const monsters = {
  cyclops: () => {
    const c = "#9be564";
    return (
      both(line("M160 125Q140 92 122 66", 10)) +
      body([
        ...twin(part(E(150, 342, 34, 18), shade(c, -0.25))),
        part(E(200, 225, 125, 115), c),
      ]) +
      body(twin(part(E(118, 58, 17), "#ff5d8f")), 8) +
      blob(200, 262, 80, 52, shade(c, 0.35)) +
      eye(200, 190, 54, { px: 7, py: 7 }) +
      smile(200, 272, 46, 16) +
      shape("M186 287h18v17h-18z", "#ffffff", 5)
    );
  },

  grump: () => {
    const c = "#9b5de5";
    return (
      body([
        ...twin(part(P("M112 112Q78 62 100 34Q124 66 152 98Z"), "#fff3d6", 6)),
        ...twin(part(R(108, 300, 62, 44, 16), shade(c, -0.25))),
        part(R(85, 95, 230, 225, 46), c),
      ]) +
      eye(155, 188, 30, { py: 5 }) +
      eye(245, 188, 30, { py: 5 }) +
      both(line("M116 148L186 166", 11)) +
      line("M138 268Q200 240 262 268", 8) +
      fang(167, 262, -26) +
      fang(233, 262, -26)
    );
  },

  triclops: () => {
    const c = "#8093f1";
    return (
      body([
        ...twin(limb("M125 200Q82 222 86 268", c, 14)),
        ...twin(part(E(165, 354, 30, 15), shade(c, -0.25))),
        part(R(120, 48, 160, 302, 80), c),
      ]) +
      blob(200, 285, 52, 42, shade(c, 0.4)) +
      eye(152, 140, 21, { py: 3 }) +
      eye(200, 132, 21, { py: 3 }) +
      eye(248, 140, 21, { py: 3 }) +
      line("M150 232L170 212L190 232L210 212L230 232L250 212", 8)
    );
  },

  drip: () => {
    const c = "#3a86ff";
    return (
      body([
        part(
          P(
            "M200 45C235 120 325 185 325 255A125 105 0 0 1 75 255C75 185 165 120 200 45Z"
          ),
          c
        ),
      ]) +
      dot(118, 285, 12, shade(c, 0.4)) +
      dot(288, 272, 9, shade(c, 0.4)) +
      dot(262, 312, 6, shade(c, 0.4)) +
      line("M158 138Q136 170 130 204", 9, "#ffffff", 0.75) +
      eye(160, 222, 30, { px: 4, py: 4 }) +
      eye(240, 222, 30, { px: -4, py: 4 }) +
      mouth(200, 272, 38, 44)
    );
  },

  spike: () => {
    const c = "#ffb703";
    return (
      body([part(P(star(200, 205, 158, 116, 14)), c, 8)]) +
      eye(200, 178, 48, { py: 8 }) +
      mouth(200, 246, 62, 42, { teeth: true })
    );
  },

  fluff: () => {
    const c = "#ffb3d9";
    return (
      body([
        ...twin(part(E(165, 338, 28, 16), "#ff8fc2")),
        part(E(200, 205, 105), c),
        ...ring(200, 205, 100, 10, (x, y) => part(E(x, y, 40), c)),
      ]) +
      both(blob(125, 238, 20, 13, "#ff7aa8", 0.7)) +
      eye(160, 195, 27, { py: 9, lid: c }) +
      eye(240, 195, 27, { py: 9, lid: c }) +
      blob(200, 248, 10, 12, INK)
    );
  },

  wedge: () => {
    const c = "#2ec4b6";
    return (
      body([
        ...twin(limb("M112 250Q70 240 62 198", c, 14)),
        ...twin(part(E(150, 348, 28, 15), shade(c, -0.25))),
        part(P("M200 82L328 312H72Z"), c, 34),
      ]) +
      eye(200, 212, 42, { py: -6 }) +
      smile(200, 282, 36, 12)
    );
  },

  stalks: () => {
    const c = "#ff9e8a";
    return (
      body([
        ...twin(limb("M140 190Q128 128 120 96", c, 16)),
        ...twin(part(E(140, 344, 32, 15), shade(c, -0.25))),
        part(R(55, 170, 290, 170, 85), c),
      ]) +
      dot(92, 250, 10, shade(c, -0.18)) +
      dot(310, 232, 13, shade(c, -0.18)) +
      dot(296, 282, 7, shade(c, -0.18)) +
      eye(118, 82, 30, { px: 5, py: 3 }) +
      eye(282, 82, 30, { px: -5, py: 3 }) +
      mouth(200, 232, 84, 62, { teeth: true })
    );
  },

  yeti: () => {
    const c = "#a47148";
    return (
      body([
        ...twin(
          part(P("M128 132C72 122 50 72 76 40C86 80 112 96 152 106Z"), "#fff3d6", 6)
        ),
        part(E(200, 225, 104, 114), c),
        ...ring(200, 225, 1, 14, (x, y, a) =>
          part(E(200 + Math.cos(a) * 106, 225 + Math.sin(a) * 116, 27), c)
        ),
      ]) +
      blob(200, 222, 72, 58, "#e0b184") +
      eye(172, 205, 20, { py: 3 }) +
      eye(228, 205, 20, { py: 3 }) +
      both(line("M148 176L190 184", 10)) +
      smile(200, 248, 34, 8) +
      fang(182, 254, 22, 8) +
      fang(218, 254, 22, 8)
    );
  },

  slime: () => {
    const c = "#67e8f9";
    return (
      body([
        part(
          P(
            "M70 260C70 120 330 120 330 260C330 300 302 300 302 330C302 352 270 352 270 326C270 300 240 300 240 346C240 372 205 372 205 340C205 300 170 300 170 326C170 352 135 352 135 322C135 300 70 300 70 260Z"
          ),
          c
        ),
      ]) +
      line("M118 200Q128 168 160 152", 9, "#ffffff", 0.8) +
      eye(162, 218, 34, { px: 5, py: 5 }) +
      eye(246, 226, 22, { px: -3, py: 3 }) +
      line("M160 272Q175 288 190 272Q205 256 220 272Q235 288 250 272", 8)
    );
  },

  bat: () => {
    const c = "#6a2fb0";
    return (
      body([
        ...twin(
          part(P("M128 212L40 148L56 214L30 250L72 250L62 286L128 262Z"), "#9d5cf0", 6)
        ),
        ...twin(part(P("M138 158L122 84L182 134Z"), c, 10)),
        ...twin(part(E(175, 318, 20, 12), shade(c, -0.3))),
        part(E(200, 220, 86, 92), c),
      ]) +
      both(shape("M140 138L134 106L160 128Z", "#ff9ecf", 4)) +
      eye(170, 205, 24, { px: 3, py: 3, white: "#fff6a8" }) +
      eye(230, 205, 24, { px: -3, py: 3, white: "#fff6a8" }) +
      smile(200, 250, 30, 9) +
      fang(184, 256, 22, 8) +
      fang(216, 256, 22, 8)
    );
  },

  octo: () => {
    const c = "#f72585";
    return (
      body([
        ...twin(limb("M128 225Q112 300 66 318", c, 30)),
        ...twin(limb("M172 245Q168 318 138 350", c, 30)),
        part(E(200, 168, 112, 102), c),
      ]) +
      dot(140, 108, 11, shade(c, 0.45)) +
      dot(250, 92, 8, shade(c, 0.45)) +
      dot(276, 128, 6, shade(c, 0.45)) +
      eye(164, 172, 27, { px: 4, py: 5 }) +
      eye(236, 172, 27, { px: -4, py: 5 }) +
      smile(200, 220, 22, 9)
    );
  },

  golem: () => {
    const c = "#9aa5b8";
    return (
      body([
        part(E(84, 204, 30), shade(c, -0.22)),
        part(E(318, 198, 30), shade(c, -0.22)),
        ...twin(part(R(120, 305, 60, 46, 10), shade(c, -0.22))),
        part(P("M112 112L290 98L318 300L88 314Z"), c, 18),
      ]) +
      line("M252 96L236 138L258 164", 5) +
      line("M100 268L130 282L122 310", 5) +
      body([part(E(140, 104, 34, 15), "#74c69d")], 6) +
      eye(200, 184, 40, { white: "#aef4ff", py: 2 }) +
      `<rect x="160" y="252" width="80" height="26" rx="3" fill="#ffffff" stroke="${INK}" stroke-width="6"/>` +
      line("M187 252v26M213 252v26", 5)
    );
  },

  flame: () => {
    const c = "#ff6b35";
    return (
      body([
        part(
          P(
            "M200 40C215 100 300 130 305 230C308 300 260 350 200 350C140 350 92 300 95 230C97 180 130 160 140 120C160 150 165 160 175 165C170 110 180 80 200 40Z"
          ),
          c
        ),
      ]) +
      blob(200, 272, 66, 66, "#ffd166") +
      eye(174, 250, 20, { py: 3 }) +
      eye(226, 250, 20, { py: 3 }) +
      mouth(200, 288, 22, 26)
    );
  },

  cactus: () => {
    const c = "#40916c";
    return (
      body([
        limb("M150 232H102V168", c, 40),
        limb("M250 204H304V134", c, 40),
        part(R(150, 72, 100, 270, 50), c),
      ]) +
      [
        "M165 250l-10 -8",
        "M238 262l10 -8",
        "M170 300l-10 8",
        "M232 112l10 -8",
        "M96 200l-10 -6",
        "M310 170l10 -6",
        "M200 276v-12",
      ]
        .map((d) => line(d, 5))
        .join("") +
      body([part(P("M132 322H268L254 370H146Z"), "#c8553d", 8)], 8) +
      body(
        [
          part(E(184, 62, 16), "#ff8fc2"),
          part(E(216, 62, 16), "#ff8fc2"),
          part(E(200, 46, 16), "#ff8fc2"),
        ],
        7
      ) +
      dot(200, 58, 8, "#ffd60a") +
      eye(180, 150, 18, { py: 3 }) +
      eye(222, 150, 18, { py: 3 }) +
      smile(201, 186, 22, 8)
    );
  },

  egg: () => {
    const c = "#fff1c1";
    return (
      body([
        ...twin(limb("M168 350V372", "#ff9f1c", 10)),
        ...twin(part(E(160, 378, 24, 9), "#ff9f1c")),
        part(
          P(
            "M200 58C270 58 315 170 315 240C315 310 265 352 200 352C135 352 85 310 85 240C85 170 130 58 200 58Z"
          ),
          c
        ),
      ]) +
      dot(150, 130, 9, "#a9def9") +
      dot(238, 108, 6, "#a9def9") +
      dot(262, 150, 11, "#a9def9") +
      dot(138, 300, 10, "#a9def9") +
      dot(250, 312, 7, "#a9def9") +
      shape(
        "M88 216L120 190L150 220L180 190L210 222L240 192L270 220L300 195L313 216L313 256L290 240L262 262L232 238L205 264L175 240L148 262L120 240L88 258Z",
        "#2b2b2b"
      ) +
      dot(170, 227, 15, "#ffe14d") +
      dot(232, 227, 15, "#ffe14d") +
      dot(172, 228, 7, INK) +
      dot(234, 228, 7, INK)
    );
  },

  spider: () => {
    const c = "#3d5a80";
    return (
      body([
        ...twin(limb("M112 190Q62 148 40 192", c, 12)),
        ...twin(limb("M102 226Q52 224 36 266", c, 12)),
        ...twin(limb("M116 262Q76 300 62 342", c, 12)),
        part(E(200, 215, 106, 92), c),
      ]) +
      eye(200, 196, 30, { py: 5 }) +
      eye(138, 204, 16, { py: 2 }) +
      eye(262, 204, 16, { py: 2 }) +
      eye(164, 152, 13, { py: 2 }) +
      eye(236, 152, 13, { py: 2 }) +
      smile(200, 256, 30, 9) +
      fang(186, 262, 20, 7) +
      fang(214, 262, 20, 7)
    );
  },

  puffer: () => {
    const c = "#00b4d8";
    return (
      body([
        ...ring(200, 205, 1, 14, (x, y, a) =>
          part(
            P(
              `M${200 + Math.cos(a - 0.14) * 108} ${205 + Math.sin(a - 0.14) * 108}L${
                200 + Math.cos(a) * 148
              } ${205 + Math.sin(a) * 148}L${200 + Math.cos(a + 0.14) * 108} ${
                205 + Math.sin(a + 0.14) * 108
              }Z`
            ),
            shade(c, -0.3),
            4
          )
        ),
        part(E(200, 205, 112), c),
      ]) +
      blob(200, 258, 74, 46, shade(c, 0.55)) +
      eye(160, 184, 30, { px: 5, py: 3 }) +
      eye(240, 184, 30, { px: -5, py: 3 }) +
      `<ellipse cx="200" cy="246" rx="17" ry="13" fill="#ff8fa3" stroke="${INK}" stroke-width="6"/>` +
      blob(200, 246, 7, 4, INK)
    );
  },

  snowball: () => {
    const c = "#d6f1ff";
    return (
      body([
        ...twin(limb("M104 240Q54 250 48 300", c, 28)),
        ...twin(part(E(150, 356, 36, 15), shade(c, -0.2))),
        part(E(200, 262, 110, 94), c),
        part(E(200, 135, 80), c),
      ]) +
      body(
        [part(R(238, 204, 28, 72, 10), "#ef476f"), part(R(124, 190, 152, 30, 14), "#ef476f")],
        7
      ) +
      eye(172, 122, 18, { py: 3 }) +
      eye(228, 122, 18, { py: 3 }) +
      mouth(200, 152, 26, 20, { teeth: true }) +
      dot(200, 262, 7, INK) +
      dot(200, 300, 7, INK)
    );
  },

  imp: () => {
    const c = "#d62839";
    return (
      body([
        limb("M300 285Q362 292 350 236", c, 10),
        part(P("M334 238L352 200L370 240Z"), c, 6),
        ...twin(part(P("M98 215L54 184L102 252Z"), c, 8)),
        ...twin(
          part(P("M122 152C86 122 86 72 110 44C116 86 136 106 166 124Z"), "#2b2d42", 6)
        ),
        part(E(200, 218, 110, 104), c),
      ]) +
      eye(160, 200, 26, { px: 5, py: 5, white: "#ffe14d" }) +
      eye(240, 200, 26, { px: -5, py: 5, white: "#ffe14d" }) +
      both(line("M124 170L186 176", 10)) +
      mouth(200, 250, 54, 40, { teeth: true })
    );
  },

  mop: () => {
    const colors = ["#ef476f", "#ffd166", "#06d6a0", "#4cc9f0", "#9b5de5"];
    const lengths = [205, 232, 214, 240, 222, 236, 210, 238, 218, 228];
    return (
      body([
        ...twin(part(E(160, 356, 36, 17), "#ef233c")),
        part(E(200, 150, 112, 84), colors[2]),
        ...lengths.map((length, i) =>
          part(R(86 + i * 23, 110, 24, length, 12), colors[i % colors.length])
        ),
        part(E(200, 122, 96, 52), colors[3]),
        part(E(152, 108, 44, 34), colors[0]),
        part(E(248, 108, 44, 34), colors[4]),
        part(E(200, 94, 46, 34), colors[1]),
      ]) +
      eye(170, 205, 24, { px: 4, py: 4 }) +
      eye(230, 205, 24, { px: -4, py: 4 })
    );
  },
};

/* ---------- neon: glowing tubes on a dark card ---------- */

const PINK = "#ff2bd6";
const YELLOW = "#ffe600";
const CYAN = "#00f0ff";
const VIOLET = "#b56bff";
const GREEN = "#39ff14";
const BLUE = "#4d9fff";
const GOLD = "#ffb300";
const WHITE = "#e8f7ff";
const RED = "#ff3355";
const TEAL = "#00ffc8";
const ORANGE = "#ff7a00";
const LIME = "#b6ff00";

const tube = ([d, color, transform]) => {
  const common = `d="${d}" fill="none" ${ROUND}${
    transform ? ` transform="${transform}"` : ""
  }`;
  return (
    `<path ${common} stroke="${color}" stroke-width="30" opacity="0.28" filter="url(#far)"/>` +
    `<path ${common} stroke="${color}" stroke-width="15" opacity="0.8" filter="url(#near)"/>` +
    `<path ${common} stroke="${color}" stroke-width="9"/>` +
    `<path ${common} stroke="#ffffff" stroke-width="3.2" opacity="0.92"/>`
  );
};

const neonCard = (tubes) =>
  `<defs>` +
  `<radialGradient id="wall" cx="50%" cy="50%" r="75%"><stop offset="0" stop-color="#1a1830"/><stop offset="1" stop-color="#06060c"/></radialGradient>` +
  `<filter id="far" filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400"><feGaussianBlur stdDeviation="16"/></filter>` +
  `<filter id="near" filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400"><feGaussianBlur stdDeviation="5"/></filter>` +
  `</defs>` +
  `<rect width="400" height="400" fill="url(#wall)"/>` +
  tubes.map(tube).join("");

const neon = {
  heart: [
    [
      "M200 322C80 240 60 150 110 105C150 70 190 95 200 132C210 95 250 70 290 105C340 150 320 240 200 322Z",
      PINK,
    ],
  ],
  bolt: [["M232 50L112 222H192L162 352L296 166H212Z", YELLOW]],
  star: [[star(200, 210, 142, 58, 5), CYAN]],
  cocktail: [
    ["M90 100H310L200 222Z", VIOLET],
    ["M200 222V322M140 330H260", VIOLET],
    ["M170 160L128 52", LIME],
    [circle(238, 136, 15), RED],
  ],
  cactus: [
    ["M165 338V112A35 35 0 0 1 235 112V338", GREEN],
    ["M165 252H132A26 26 0 0 1 106 226V182", GREEN],
    ["M235 216H268A26 26 0 0 0 294 190V150", GREEN],
    ["M96 340H304", ORANGE],
  ],
  moon: [
    ["M236 66A138 138 0 1 0 334 254A112 112 0 0 1 236 66Z", VIOLET],
    ["M292 96L300 122L326 130L300 138L292 164L284 138L258 130L284 122Z", YELLOW],
  ],
  diamond: [
    ["M122 108H278L340 182L200 342L60 182Z", BLUE],
    ["M60 182H340M160 108L130 182L200 342L270 182L240 108", BLUE],
  ],
  crown: [
    ["M82 300L62 132L140 204L200 100L260 204L338 132L318 300Z", GOLD],
    ["M108 262H292", GOLD],
    [circle(200, 74, 12), PINK],
    [circle(54, 108, 10), CYAN],
    [circle(346, 108, 10), CYAN],
  ],
  skull: [
    ["M124 252C70 222 70 92 200 82C330 92 330 222 276 252V304H124Z", WHITE],
    [circle(156, 186, 26), PINK],
    [circle(244, 186, 26), PINK],
    ["M200 226L188 250H212Z", WHITE],
    ["M162 278V304M200 278V304M238 278V304", WHITE],
  ],
  cherries: [
    [circle(138, 272, 48), RED],
    [circle(262, 258, 48), RED],
    ["M146 224Q168 124 250 82Q258 150 258 210", GREEN],
    ["M250 82Q302 70 322 112Q276 124 250 82Z", GREEN],
  ],
  anchor: [
    [circle(200, 84, 24), TEAL],
    ["M200 108V322M150 162H250", TEAL],
    ["M92 240Q102 332 200 322Q298 332 308 240", TEAL],
    ["M70 266L92 240L120 258M330 266L308 240L280 258", TEAL],
  ],
  eye: [
    ["M52 200Q200 72 348 200Q200 328 52 200Z", ORANGE],
    [circle(200, 200, 48), CYAN],
    [circle(200, 200, 12), WHITE],
  ],
  key: [
    [circle(128, 200, 58), LIME],
    ["M186 200H342M292 200V246M332 200V236", LIME],
    [circle(128, 200, 16), YELLOW],
  ],
  note: [
    ["M156 292V112L300 84V264", PINK],
    ["M156 160L300 132", PINK],
    [circle(124, 296, 32), CYAN],
    [circle(268, 268, 32), CYAN],
  ],
  cat: [
    [
      "M92 152L82 62L152 106Q200 92 248 106L318 62L308 152Q338 232 288 290Q200 348 112 290Q62 232 92 152Z",
      VIOLET,
    ],
    ["M134 194Q154 176 176 196M224 196Q246 176 266 194", GREEN],
    ["M188 236H212L200 250Z", PINK],
    ["M112 242L58 230M112 258L62 270M288 242L342 230M288 258L338 270", WHITE],
  ],
  cloud: [
    ["M112 226A52 52 0 0 1 132 126A72 72 0 0 1 262 108A56 56 0 0 1 300 226Z", BLUE],
    ["M144 268L128 308M204 268L188 308M264 268L248 308", CYAN],
    ["M172 316L160 346M232 316L220 346", CYAN],
  ],
  rocket: [
    ["M200 48C262 110 262 212 240 272H160C138 212 138 110 200 48Z", WHITE],
    [circle(200, 150, 24), CYAN],
    ["M158 222L108 292L162 272M242 222L292 292L238 272", RED],
    ["M178 290Q200 356 222 290", ORANGE],
  ],
  planet: [
    [circle(200, 200, 78), ORANGE],
    ["M60 200A140 42 0 1 0 340 200A140 42 0 1 0 60 200Z", VIOLET, "rotate(-22 200 200)"],
    [circle(318, 86, 7), WHITE],
    [circle(82, 302, 5), WHITE],
  ],
  flame: [
    [
      "M200 50C220 120 300 160 300 242A100 100 0 0 1 100 242C100 192 130 172 150 132C165 162 175 166 186 166C180 122 186 86 200 50Z",
      ORANGE,
    ],
    ["M200 206C214 236 246 250 246 284A46 46 0 0 1 154 284C154 254 186 240 200 206Z", YELLOW],
  ],
  pizza: [
    ["M68 116Q200 52 332 116", GOLD],
    ["M82 132L200 352L318 132", YELLOW],
    [circle(168, 176, 20), RED],
    [circle(236, 204, 20), RED],
    [circle(200, 268, 15), RED],
  ],
  icecream: [
    ["M130 196L200 354L270 196", ORANGE],
    ["M158 262L246 206M180 310L262 254", ORANGE],
    ["M118 196A82 82 0 0 1 282 196Z", PINK],
    [circle(200, 92, 16), RED],
  ],
};

/* ---------- output ---------- */

const document = (inner, background) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">` +
  (background ? `<rect width="400" height="400" fill="${background}"/>` : "") +
  inner +
  `</svg>\n`;

const decks = {
  monsters: Object.fromEntries(
    Object.entries(monsters).map(([name, draw]) => [name, document(draw(), "#ffffff")])
  ),
  neon: Object.fromEntries(
    Object.entries(neon).map(([name, tubes]) => [name, document(neonCard(tubes))])
  ),
};

const kit = {
  INK,
  ROUND,
  circle,
  shade,
  mirror,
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
  tube,
};

const extra = path.join(__dirname, "decks");
for (const file of fs.existsSync(extra) ? fs.readdirSync(extra).sort() : []) {
  if (!file.endsWith(".js")) continue;
  const { name, cards } = require(path.join(extra, file))(kit);
  decks[name] = Object.fromEntries(
    Object.entries(cards).map(([card, inner]) => [card, document(inner)])
  );
}

/* node scripts/generate-cards.js <deck> draws that deck only */
const only = process.argv.slice(2);
for (const deck of Object.keys(decks)) {
  if (only.length && !only.includes(deck)) delete decks[deck];
}

const main = async () => {
  for (const [deck, cards] of Object.entries(decks)) {
    const directory = path.join(ROOT, "art", "cards", deck);
    fs.mkdirSync(directory, { recursive: true });
    for (const [name, svg] of Object.entries(cards)) {
      fs.writeFileSync(path.join(directory, `${name}.svg`), svg);
    }
    console.log(`${deck}: ${Object.keys(cards).length} svg`);
  }

  let playwright;
  try {
    playwright = require("playwright");
  } catch {
    console.log("Playwright not found: the WebP files were not rebuilt.");
    return;
  }

  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  for (const [deck, cards] of Object.entries(decks)) {
    const directory = path.join(ROOT, "public", deck);
    fs.mkdirSync(directory, { recursive: true });
    for (const [name, svg] of Object.entries(cards)) {
      /* the browser draws the card and encodes it, nothing else is needed */
      const data = await page.evaluate(async (source) => {
        const image = new Image();
        image.src = `data:image/svg+xml;base64,${btoa(source)}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 400;
        canvas.getContext("2d").drawImage(image, 0, 0, 400, 400);
        return canvas.toDataURL("image/webp", 0.9);
      }, svg);
      fs.writeFileSync(
        path.join(directory, `${name}.webp`),
        Buffer.from(data.split(",")[1], "base64")
      );
    }
    console.log(`${deck}: ${Object.keys(cards).length} webp`);
  }
  await browser.close();
};

main();
