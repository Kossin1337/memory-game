/* The "arcana" deck: the cards of a fortune teller's deck that never existed,
   as art-deco engravings. Every card has a jewel-coloured ground of its own,
   a thin double frame and one emblem in flat gold: an ochre body, a pale edge
   where the light falls, fine hatching where it does not, a dark line and a
   single accent colour. */
module.exports = (kit) => {
  const { shade, star } = kit;

  const OCHRE = "#cf9c2d";
  const PALE = "#f8e59c";
  const DARK = "#190f07";
  const BRONZE = "#5a3a0a";

  /* ---------- paths: all absolute, so they can be turned and mirrored ---------- */

  const f = (n) => +n.toFixed(1);
  const SIZE = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 };

  /* a path as a list of segments that know where they start */
  const parse = (d) => {
    const out = [];
    let x = 0;
    let y = 0;
    let sx = 0;
    let sy = 0;
    d.replace(/([MLHVCQAZ])([^MLHVCQAZ]*)/g, (_, c, rest) => {
      const n = rest.trim()
        ? rest
            .trim()
            .split(/[\s,]+/)
            .map(Number)
        : [];
      if (c === "Z") {
        out.push({ c, a: [], from: [x, y] });
        x = sx;
        y = sy;
        return "";
      }
      for (let i = 0; i < n.length; i += SIZE[c]) {
        let a = n.slice(i, i + SIZE[c]);
        let cmd = c === "M" && i > 0 ? "L" : c;
        if (cmd === "H") {
          a = [a[0], y];
          cmd = "L";
        } else if (cmd === "V") {
          a = [x, a[0]];
          cmd = "L";
        }
        out.push({ c: cmd, a, from: [x, y] });
        x = a[a.length - 2];
        y = a[a.length - 1];
        if (cmd === "M") {
          sx = x;
          sy = y;
        }
      }
      return "";
    });
    return out;
  };

  const write = (segments) =>
    segments.map(({ c, a }) => c + a.map(f).join(" ")).join("");

  /* every point of a path through a function; arcs keep their radii */
  const through = (d, point, turnBy = 0, mirrored = false) =>
    write(
      parse(d).map(({ c, a }) => {
        if (c === "Z") return { c, a };
        if (c === "A") {
          const [x, y] = point(a[5], a[6]);
          return {
            c,
            a: [
              a[0],
              a[1],
              (mirrored ? -a[2] : a[2]) + turnBy,
              a[3],
              mirrored ? 1 - a[4] : a[4],
              x,
              y,
            ],
          };
        }
        const b = [];
        for (let i = 0; i < a.length; i += 2) b.push(...point(a[i], a[i + 1]));
        return { c, a: b };
      })
    );

  const flip = (d, axis = 200) =>
    through(d, (x, y) => [2 * axis - x, y], 0, true);
  const move = (d, dx, dy) => through(d, (x, y) => [x + dx, y + dy]);
  const turn = (d, degrees, cx = 200, cy = 200) => {
    const a = (degrees * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return through(
      d,
      (x, y) => [
        cx + (x - cx) * cos - (y - cy) * sin,
        cy + (x - cx) * sin + (y - cy) * cos,
      ],
      degrees
    );
  };
  const grow = (d, factor, cx = 200, cy = 200) =>
    write(
      parse(d).map(({ c, a }) => {
        if (c === "Z") return { c, a };
        if (c === "A")
          return {
            c,
            a: [
              a[0] * factor,
              a[1] * factor,
              a[2],
              a[3],
              a[4],
              cx + (a[5] - cx) * factor,
              cy + (a[6] - cy) * factor,
            ],
          };
        return {
          c,
          a: a.map(
            (v, i) => (i % 2 ? cy : cx) + (v - (i % 2 ? cy : cx)) * factor
          ),
        };
      })
    );

  /* a shape and its mirror image as one path */
  const pair = (d, axis = 200) => d + flip(d, axis);

  /* the same path walked backwards, without its first move */
  const back = (d) => {
    const segments = parse(d).filter(({ c }) => c !== "Z");
    const out = [];
    for (let i = segments.length - 1; i > 0; i--) {
      const { c, a, from } = segments[i];
      if (c === "L") out.push({ c, a: from });
      else if (c === "Q") out.push({ c, a: [a[0], a[1], ...from] });
      else if (c === "C") out.push({ c, a: [a[2], a[3], a[0], a[1], ...from] });
      else if (c === "A")
        out.push({ c, a: [a[0], a[1], a[2], a[3], 1 - a[4], ...from] });
    }
    return write(out);
  };

  /* the right half of an outline, from the axis back to the axis, closed
     with its own mirror image */
  const sym = (half, axis = 200) => `${half}${back(flip(half, axis))}Z`;

  const circ = (cx, cy, r) =>
    `M${f(cx - r)} ${f(cy)}A${r} ${r} 0 1 1 ${f(cx + r)} ${f(cy)}A${r} ${r} 0 1 1 ${f(cx - r)} ${f(cy)}Z`;
  const oval = (cx, cy, rx, ry) =>
    `M${f(cx - rx)} ${f(cy)}A${rx} ${ry} 0 1 1 ${f(cx + rx)} ${f(cy)}A${rx} ${ry} 0 1 1 ${f(cx - rx)} ${f(cy)}Z`;
  const box = (x, y, w, h, r = 0) =>
    r
      ? `M${x + r} ${y}L${x + w - r} ${y}A${r} ${r} 0 0 1 ${x + w} ${y + r}L${x + w} ${y + h - r}` +
        `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}L${x + r} ${y + h}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
        `L${x} ${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
      : `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;
  const poly = (points) =>
    "M" + points.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";
  /* a pointed lens between two points; the bulges are fractions of its length */
  const lens = (x1, y1, x2, y2, left = 0.25, right = left) => {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const nx = y2 - y1;
    const ny = x1 - x2;
    return (
      `M${f(x1)} ${f(y1)}Q${f(mx + nx * left * 2)} ${f(my + ny * left * 2)} ${f(x2)} ${f(y2)}` +
      `Q${f(mx - nx * right * 2)} ${f(my - ny * right * 2)} ${f(x1)} ${f(y1)}Z`
    );
  };
  const at = (cx, cy, radius, degrees) => [
    cx + Math.cos((degrees * Math.PI) / 180) * radius,
    cy + Math.sin((degrees * Math.PI) / 180) * radius,
  ];
  const around = (count, make, start = 0) =>
    Array.from({ length: count }, (_, i) => make(start + (i * 360) / count, i));
  const spark = (x, y, r, thin = 0.26) => star(x, y, r, r * thin, 4);

  /* ---------- paint ---------- */

  let uid = 0;
  let accent = "#ffffff";
  let ground = "#000000";
  const id = () => `a${++uid}`;

  /* a part is a closed path, or { d, w } for a line of that width */
  const draw = (parts, paint, more = 0, extra = "") =>
    []
      .concat(parts)
      .map((p) =>
        typeof p === "string"
          ? `<path d="${p}" fill="${paint}"${
              more
                ? ` stroke="${paint}" stroke-width="${more * 2}" stroke-linejoin="round"`
                : ""
            }${extra}/>`
          : `<path d="${p.d}" fill="none" stroke="${paint}" stroke-width="${
              p.w + more * 2
            }" stroke-linecap="${p.cap || "round"}" stroke-linejoin="round"${extra}/>`
      )
      .join("");

  const veil = (name, base, content) =>
    `<mask id="${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">` +
    `<rect width="400" height="400" fill="${base}"/>${content}</mask>`;
  const FULL = `width="400" height="400"`;

  /*
   * Gold: the parts are one piece of metal under one dark outline. Its upper
   * left edge is pale, its lower right edge is hatched.
   */
  const gold = (parts, { o = 3.5, hi = 5, sh = 9, body = OCHRE } = {}) => {
    const whole = id();
    const lit = id();
    const dim = id();
    const shift = (x, y) => ` transform="translate(${x} ${y})"`;
    return (
      draw(parts, DARK, o) +
      draw(parts, body) +
      veil(whole, "#000", draw(parts, "#fff")) +
      (hi ? veil(lit, "#fff", draw(parts, "#000", 0, shift(hi, hi))) : "") +
      (sh ? veil(dim, "#fff", draw(parts, "#000", 0, shift(-sh, -sh))) : "") +
      `<g mask="url(#${whole})">` +
      (sh ? `<rect ${FULL} fill="url(#hatch)" mask="url(#${dim})"/>` : "") +
      (hi ? `<rect ${FULL} fill="${PALE}" mask="url(#${lit})"/>` : "") +
      `</g>`
    );
  };

  /* the accent colour, flat, under the same dark outline */
  const flat = (parts, paint = accent, o = 3.5) =>
    draw(parts, DARK, o) + draw(parts, paint);

  const stroke = (d, w, paint, cap = "round", extra = "") =>
    `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"${extra}/>`;
  const ink = (d, w = 2.6) => stroke(d, w, DARK);
  const fill = (d, paint) => `<path d="${d}" fill="${paint}"/>`;
  /* engraving: a region filled with the hatching */
  const engrave = (d) => `<path d="${d}" fill="url(#hatch)"/>`;
  /* a thin gold wire with its outline */
  const wire = (d, w = 4, paint = OCHRE) =>
    stroke(d, w + 5, DARK) + stroke(d, w, paint);

  /* ---------- the card: ground, frame and the quiet things behind ---------- */

  const frame = () => {
    const edge = (inset, r) => {
      const c = 12;
      const k = f(c + Math.sqrt(r * r - (inset - c) * (inset - c)));
      const far = 400 - inset;
      const kk = f(400 - k);
      return (
        `M${k} ${inset}L${kk} ${inset}A${r} ${r} 0 0 0 ${far} ${k}L${far} ${kk}` +
        `A${r} ${r} 0 0 0 ${kk} ${far}L${k} ${far}A${r} ${r} 0 0 0 ${inset} ${kk}` +
        `L${inset} ${k}A${r} ${r} 0 0 0 ${k} ${inset}Z`
      );
    };
    const corner = spark(41, 41, 8) + circ(57, 31, 1.8) + circ(31, 57, 1.8);
    const side =
      poly([
        [200, 9],
        [207, 16],
        [200, 23],
        [193, 16],
      ]) +
      circ(182, 16, 1.8) +
      circ(218, 16, 1.8);
    return (
      stroke(edge(12.5, 22), 3, OCHRE) +
      stroke(edge(20, 28.5), 2, OCHRE) +
      fill([0, 90, 180, 270].map((a) => turn(corner, a)).join(""), PALE) +
      fill([0, 90, 180, 270].map((a) => turn(side, a)).join(""), OCHRE)
    );
  };

  /* what lies behind the emblem is cut to the inside of the frame */
  const behind = (content) => `<g clip-path="url(#inside)">${content}</g>`;

  const tint = (amount) => shade(ground, amount);

  /* fine rays, every other one short */
  const rays = (
    cx,
    cy,
    from,
    to,
    count,
    { short = 0.78, start = 0, w = 1, paint } = {}
  ) =>
    stroke(
      around(
        count,
        (a, i) => {
          const [x1, y1] = at(cx, cy, from, a);
          const [x2, y2] = at(
            cx,
            cy,
            i % 2 ? from + (to - from) * short : to,
            a
          );
          return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
        },
        start
      ).join(""),
      w,
      paint || tint(0.24),
      "butt",
      ` shape-rendering="crispEdges"`
    );

  /* a disc a shade away from the ground, with a thin gold ring */
  const halo = (cx, cy, r, amount = 0.09) =>
    fill(circ(cx, cy, r), tint(amount)) + stroke(circ(cx, cy, r), 1.6, OCHRE);

  /* a deco arch: a door with a round top */
  const archPath = (cx, top, w, bottom) =>
    `M${cx - w} ${bottom}L${cx - w} ${top + w}A${w} ${w} 0 0 1 ${cx + w} ${top + w}L${cx + w} ${bottom}Z`;
  const arch = (cx, top, w, bottom = 372, amount = 0.09) =>
    fill(archPath(cx, top, w, bottom), tint(amount)) +
    stroke(archPath(cx, top, w, bottom), 1.6, OCHRE);

  /* small stars and dots: [x, y, size], a size under 3 is a dot */
  const sky = (points, paint = PALE) =>
    fill(
      points
        .map(([x, y, r]) => (r < 3.1 ? circ(x, y, r) : spark(x, y, r)))
        .join(""),
      paint
    );
  const skyBoth = (points, paint) =>
    sky([...points, ...points.map(([x, y, r]) => [400 - x, y, r])], paint);

  /* ---------- the cards ---------- */

  const moth = () => {
    const fore =
      "M206 170C232 128 300 84 368 90C374 130 352 184 312 214C284 232 240 232 208 216Z";
    const hind =
      "M208 208C250 222 308 232 318 268C326 304 292 330 262 314C254 334 226 334 216 300C210 280 208 240 208 208Z";
    const feeler = lens(196, 140, 142, 72, 0.16, 0.02);
    return (
      behind(
        halo(200, 200, 150) +
          rays(200, 200, 158, 260, 48) +
          skyBoth([
            [70, 62, 9],
            [100, 344, 7],
            [48, 250, 2.6],
            [128, 44, 2.4],
            [60, 318, 2.4],
          ])
      ) +
      flat(circ(200, 58, 15)) +
      gold(pair(feeler), { hi: 3, sh: 0 }) +
      ink(
        pair(
          around(6, (_, i) => {
            const t = 0.2 + i * 0.14;
            const x = 196 - 54 * t;
            const y = 140 - 68 * t;
            return `M${f(x)} ${f(y)}L${f(x - 12 + i)} ${f(y + 2 + i * 0.5)}`;
          }).join("")
        ),
        1.8
      ) +
      gold(pair(hind)) +
      ink(
        pair(
          "M214 222C250 236 292 252 300 286M214 232C236 252 250 280 250 308M300 240C306 252 310 262 310 274"
        ),
        2.2
      ) +
      gold(pair(fore)) +
      engrave(
        pair("M334 92C344 132 324 180 290 208L312 214C352 184 374 130 368 90Z")
      ) +
      ink(
        pair(
          "M334 92C344 132 324 180 290 208M214 176C250 150 290 122 322 108M214 190C250 186 280 180 306 168M216 204C240 208 262 208 282 202"
        ),
        2.2
      ) +
      flat(pair(circ(288, 150, 17) + circ(268, 276, 13))) +
      fill(pair(circ(288, 150, 7.5) + circ(268, 276, 5.5)), DARK) +
      gold([
        "M200 196C219 208 216 272 200 304C184 272 181 208 200 196Z",
        oval(200, 180, 23, 27),
        circ(200, 146, 14),
      ]) +
      ink(
        "M185 226Q200 234 215 226M186 244Q200 252 214 244M188 262Q200 270 212 262M192 280Q200 286 208 280M183 172Q200 186 217 172M190 158Q200 164 210 158",
        2.2
      ) +
      fill(circ(192, 143, 4) + circ(208, 143, 4), DARK)
    );
  };

  const sun = () => {
    const face =
      "M148 180Q168 164 192 178Q198 204 190 224Q200 234 212 222" +
      "M252 180Q232 166 212 176" +
      "M154 196Q170 208 186 196M214 196Q230 208 246 196" +
      "M176 250Q200 262 224 250M190 264Q200 268 210 264";
    return (
      behind(
        rays(200, 200, 170, 280, 64) +
          skyBoth([
            [58, 58, 8],
            [62, 342, 8],
            [38, 200, 2.6],
            [96, 34, 2.2],
            [96, 366, 2.2],
          ])
      ) +
      flat(star(200, 200, 142, 84, 8, (-Math.PI * 3) / 8)) +
      gold(star(200, 200, 162, 90, 8)) +
      engrave(
        around(8, (a) =>
          poly([
            at(200, 200, 162, a),
            at(200, 200, 80, a),
            at(200, 200, 90, a + 22.5),
          ])
        ).join("")
      ) +
      ink(
        around(8, (a) => {
          const [x, y] = at(200, 200, 158, a);
          const [u, v] = at(200, 200, 84, a);
          return `M${f(x)} ${f(y)}L${f(u)} ${f(v)}`;
        }).join(""),
        2
      ) +
      gold(circ(200, 200, 86), { hi: 6, sh: 12 }) +
      stroke(circ(200, 200, 76), 1.6, DARK) +
      ink(face, 3.2) +
      flat(circ(156, 226, 9) + circ(244, 226, 9), accent, 0)
    );
  };

  const hand = () => {
    const eye = "M164 252Q200 222 236 252Q200 282 164 252Z";
    return (
      behind(
        arch(200, 34, 132) +
          rays(200, 250, 60, 300, 40, { start: 4.5 }) +
          skyBoth([
            [46, 96, 8],
            [42, 300, 6],
            [40, 190, 2.6],
            [46, 244, 2.2],
          ])
      ) +
      gold(
        [
          "M130 214C130 184 270 184 272 214C278 262 262 300 246 334L154 334C138 300 124 260 130 214Z",
          { d: "M150 214L140 104", w: 34 },
          { d: "M186 204L184 70", w: 35 },
          { d: "M222 204L230 88", w: 34 },
          { d: "M256 220L276 136", w: 29 },
          { d: "M150 280C120 262 96 236 84 208", w: 36 },
        ],
        { hi: 5, sh: 10 }
      ) +
      ink(
        "M128 150Q142 156 156 150M130 122Q142 127 154 122M170 136Q186 142 202 136M170 104Q186 110 202 104" +
          "M209 142Q224 149 240 144M211 114Q226 120 242 116M251 180Q264 187 276 184M258 158Q270 164 282 160" +
          "",
        2.4
      ) +
      ink(
        "M142 302C134 266 150 222 190 208M150 212C190 218 236 214 262 200M168 300C196 306 232 300 256 276",
        2.2
      ) +
      flat(eye, PALE) +
      flat(circ(200, 252, 14.5), accent, 0) +
      fill(circ(200, 252, 7), DARK) +
      ink(
        "M176 236L171 227M188 230L185 220M200 228L200 217M212 230L215 220M224 236L229 227",
        2.2
      ) +
      gold(box(144, 326, 112, 40, 8)) +
      flat(box(144, 340, 112, 12), accent, 0) +
      ink("M144 340L256 340M144 352L256 352", 2.4)
    );
  };

  /* a band along a circle whose width changes on the way */
  const band = (cx, cy, r, from, to, width, steps = 72) => {
    const outer = [];
    const inner = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = from + (to - from) * t;
      const half = width(t) / 2;
      outer.push(at(cx, cy, r + half, a));
      inner.unshift(at(cx, cy, r - half, a));
    }
    return poly([...outer, ...inner]);
  };

  /* content cut to a shape */
  const cut = (d, content) => {
    const name = id();
    return `<clipPath id="${name}"><path d="${d}"/></clipPath><g clip-path="url(#${name})">${content}</g>`;
  };

  /* rivets: dots along a path */
  const dotted = (d, w = 5, gap = 14, paint = DARK) =>
    `<path d="${d}" fill="none" stroke="${paint}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0 ${gap}"/>`;

  const key = () => {
    const bit =
      "M214 250L282 250L282 276L262 276L262 290L282 290L282 328L254 328L254 310L214 310Z";
    const cx = 200;
    const cy = 112;
    return (
      behind(
        halo(cx, cy, 104) +
          rays(cx, cy, 112, 330, 48) +
          skyBoth([
            [70, 250, 8],
            [112, 336, 6],
            [56, 316, 2.4],
            [92, 210, 2.4],
            [132, 282, 2.2],
          ])
      ) +
      gold([
        { d: circ(cx, cy, 58), w: 24 },
        {
          d: around(8, (a) => {
            const [x, y] = at(cx, cy, 32, a + 22.5);
            const [u, v] = at(cx, cy, 52, a + 22.5);
            return `M${f(x)} ${f(y)}L${f(u)} ${f(v)}`;
          }).join(""),
          w: 7,
        },
        box(184, 176, 32, 164),
        poly([
          [184, 338],
          [216, 338],
          [200, 362],
        ]),
        bit,
      ]) +
      gold([
        box(172, 176, 56, 16, 6),
        box(177, 204, 46, 10, 4),
        box(177, 236, 46, 10, 4),
      ]) +
      ink("M200 258L200 336M232 250L232 310", 2.2) +
      engrave("M254 310L282 310L282 328L254 328Z") +
      flat(circ(cx, cy, 34)) +
      stroke(
        `M${cx - 18} ${cy - 10}Q${cx - 12} ${cy - 22} ${cx + 2} ${cy - 24}`,
        4.5,
        "#ffffff"
      ) +
      dotted(circ(cx, cy, 58), 4.6, 15.18)
    );
  };

  const hourglass = () => {
    const Z = (d) => grow(d, 1.1, 200, 200);
    const glass = Z(
      sym(
        "M200 98L252 98C258 154 216 176 208 200C216 224 258 246 252 302L200 302"
      )
    );
    return (
      behind(
        halo(200, 200, 152) +
          rays(200, 200, 160, 270, 48) +
          skyBoth([
            [62, 62, 8],
            [58, 338, 8],
            [36, 200, 2.6],
          ])
      ) +
      gold([
        { d: Z("M126 92L126 308"), w: 12 },
        { d: Z("M274 92L274 308"), w: 12 },
        Z(pair(circ(274, 200, 11) + circ(274, 136, 8) + circ(274, 264, 8))),
      ]) +
      fill(glass, shade(ground, -0.45)) +
      cut(
        glass,
        fill(box(120, 148, 160, 60), accent) +
          fill("M130 316Q200 222 270 316Z", accent) +
          stroke("M200 196L200 300", 4.5, accent) +
          ink("M120 148L280 148", 3)
      ) +
      stroke(Z("M228 112C230 136 222 152 214 164"), 3, PALE) +
      wire(glass, 5) +
      gold([Z(box(104, 58, 192, 26, 7)), Z(box(120, 84, 160, 13, 3))]) +
      gold([Z(box(120, 303, 160, 13, 3)), Z(box(104, 316, 192, 26, 7))]) +
      ink(Z("M122 71L278 71M122 329L278 329"), 2.2) +
      fill(Z(pair(circ(116, 71, 3) + circ(116, 329, 3))), DARK)
    );
  };

  const serpent = () => {
    const cx = 200;
    const cy = 204;
    const r = 116;
    const body = band(cx, cy, r, 250, -84, (t) =>
      t < 0.72 ? 38 : 38 - ((t - 0.72) / 0.28) * 33
    );
    const [hx, hy] = at(cx, cy, r, -106);
    const local = (d) => move(turn(d, -16, 0, 0), hx, hy);
    const head = local(
      "M-36 -19C-14 -32 18 -26 34 -11L42 0L34 11C18 26 -14 32 -36 19Z"
    );
    const [ex, ey] = at(cx, cy, r + 10, -102);
    return (
      behind(
        rays(cx, cy, 148, 270, 56) +
          skyBoth([
            [60, 60, 8],
            [60, 344, 8],
            [36, 204, 2.6],
          ])
      ) +
      gold(body, { sh: 11 }) +
      ink(
        Array.from({ length: 12 }, (_, i) => {
          const a = 226.25 - i * 19.5;
          const half = i < 8 ? 17 : 17 - (i - 7) * 2.6;
          const [x, y] = at(cx, cy, r - half, a);
          const [u, v] = at(cx, cy, r + half, a);
          return `M${f(x)} ${f(y)}L${f(u)} ${f(v)}`;
        }).join(""),
        2
      ) +
      flat(
        Array.from({ length: 13 }, (_, i) => {
          const a = 236 - i * 19.5;
          return circ(...at(cx, cy, r, a), i < 9 ? 7.5 : 7.5 - (i - 8) * 1.1);
        }).join(""),
        accent,
        2.2
      ) +
      gold(head) +
      ink(local("M42 0L8 7"), 2.6) +
      flat(circ(ex, ey, 6.5), accent, 2.4) +
      fill(circ(ex, ey, 2.6), DARK) +
      gold(turn(spark(cx, cy, 44, 0.34), 45, cx, cy), { sh: 6 }) +
      gold(spark(cx, cy, 72, 0.3), { sh: 7 }) +
      ink(
        `M${cx} ${cy - 66}L${cx} ${cy + 66}M${cx - 66} ${cy}L${cx + 66} ${cy}`,
        1.8
      ) +
      flat(circ(cx, cy, 10), accent, 2.6)
    );
  };

  const comet = () => {
    const hx = 286;
    const hy = 114;
    return (
      behind(
        rays(hx, hy, 76, 420, 56, { start: 3 }) +
          sky([
            [70, 70, 9],
            [330, 320, 9],
            [120, 110, 5],
            [300, 250, 5],
            [56, 150, 2.4],
            [160, 56, 2.4],
            [344, 220, 2.4],
            [250, 340, 2.6],
            [96, 346, 6],
          ])
      ) +
      gold(
        "M262 84C196 94 104 150 52 228C104 204 150 198 180 200C122 244 72 302 40 364C100 318 160 292 200 284C188 308 182 332 182 358C222 292 282 204 322 142Z",
        { sh: 10 }
      ) +
      ink(
        "M250 110C190 130 120 176 70 220M262 130C190 190 110 280 52 352M286 150C250 220 214 290 188 346" +
          "M212 196C200 204 190 208 180 200M224 256C214 270 206 278 200 284",
        2.2
      ) +
      gold(turn(star(hx, hy, 46, 20, 4), 45, hx, hy), { sh: 6 }) +
      gold(star(hx, hy, 70, 24, 4), { sh: 7 }) +
      flat(circ(hx, hy, 26)) +
      stroke(
        `M${hx - 13} ${hy - 6}Q${hx - 10} ${hy - 15} ${hx - 1} ${hy - 17}`,
        3.4,
        "#ffffff"
      ) +
      flat(
        circ(330, 214, 7) + circ(300, 276, 5) + circ(150, 84, 6),
        accent,
        2.4
      )
    );
  };

  const dagger = () => {
    const T = (d) => turn(d, -40);
    const spot = (x, y) => {
      const a = (-40 * Math.PI) / 180;
      return [
        200 + (x - 200) * Math.cos(a) - (y - 200) * Math.sin(a),
        200 + (x - 200) * Math.sin(a) + (y - 200) * Math.cos(a),
      ];
    };
    const [rx, ry] = spot(200, 218);
    const centres = around(5, (a) => at(rx, ry, 28, a + 14));
    const leaf = (a) => {
      const [x1, y1] = at(rx, ry, 26, a);
      const [x2, y2] = at(rx, ry, 98, a);
      return lens(x1, y1, x2, y2, 0.24, 0.24);
    };
    return (
      behind(
        halo(200, 200, 150, -0.28) +
          rays(200, 200, 158, 300, 48) +
          sky([
            [330, 70, 9],
            [70, 330, 9],
            [352, 150, 2.6],
            [250, 46, 2.4],
            [46, 250, 2.4],
            [150, 356, 2.6],
          ])
      ) +
      gold(
        T(
          poly([
            [176, 140],
            [224, 140],
            [217, 300],
            [200, 382],
            [183, 300],
          ])
        ),
        { sh: 0 }
      ) +
      engrave(
        T(
          poly([
            [200, 140],
            [224, 140],
            [217, 300],
            [200, 382],
          ])
        )
      ) +
      ink(T("M200 140L200 378"), 2.2) +
      gold([
        T(
          "M122 106C160 130 240 130 278 106C286 134 254 154 200 154C146 154 114 134 122 106Z"
        ),
        T(circ(122, 110, 13)),
        T(circ(278, 110, 13)),
        T(box(185, 44, 30, 82, 7)),
        T(circ(200, 30, 19)),
      ]) +
      ink(
        T(
          "M185 64L215 54M185 82L215 72M185 100L215 90M185 118L215 108M160 132Q200 144 240 132"
        ),
        2.2
      ) +
      gold([leaf(-40), leaf(140)], { sh: 6 }) +
      ink(
        [-40, 140]
          .map((a) => {
            const [x1, y1] = at(rx, ry, 30, a);
            const [x2, y2] = at(rx, ry, 90, a);
            return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
          })
          .join(""),
        2
      ) +
      flat([circ(rx, ry, 30), ...centres.map(([x, y]) => circ(x, y, 23))]) +
      ink(
        centres
          .map(([x, y], i) => {
            const a = 14 + i * 72;
            const [x1, y1] = at(x, y, 13, a - 105);
            const [x2, y2] = at(x, y, 13, a + 105);
            return `M${f(x1)} ${f(y1)}A13 13 0 0 1 ${f(x2)} ${f(y2)}`;
          })
          .join("") +
          `M${f(rx - 11)} ${f(ry + 3)}A11.5 11.5 0 1 1 ${f(rx + 8)} ${f(ry + 8)}A7 7 0 0 1 ${f(rx - 2)} ${f(ry - 2)}`,
        2.6
      )
    );
  };

  const chalice = () => {
    const bowl = sym("M200 100L284 100C284 168 254 214 214 222L200 222");
    const foot = sym(
      "M200 218L211 218C212 232 214 240 216 250C214 276 232 300 276 316L276 334L200 334"
    );
    return (
      behind(
        arch(200, 30, 136, 372, -0.25) +
          rays(200, 100, 96, 300, 40, { start: 4.5 }) +
          skyBoth([
            [46, 110, 8],
            [44, 310, 6],
            [42, 210, 2.6],
            [136, 62, 5],
          ])
      ) +
      gold(spark(200, 50, 24, 0.3), { sh: 0, hi: 3 }) +
      gold([foot, oval(200, 252, 27, 15)]) +
      gold(bowl, { sh: 12 }) +
      flat(oval(200, 102, 84, 17), DARK, 0) +
      flat(oval(200, 106, 72, 11), accent, 0) +
      stroke(oval(200, 102, 84, 17), 6, DARK) +
      stroke(oval(200, 102, 84, 17), 3.4, PALE) +
      ink(
        "M126 142Q200 166 274 142M150 190Q200 208 250 190" +
          "M172 198Q178 212 190 220M200 204L200 222M228 198Q222 212 210 220" +
          "M176 252Q200 262 224 252M150 318Q200 304 250 318M184 300Q200 294 216 300",
        2.4
      ) +
      flat(circ(200, 172, 11) + pair(circ(244, 162, 8)) + circ(200, 252, 6))
    );
  };

  const crow = () => {
    const bird =
      "M42 144C60 114 98 100 130 100C148 78 188 76 206 104C250 126 294 184 308 244L372 318L350 336L336 322L324 346L270 292C228 306 172 294 148 248C132 216 126 190 128 164C100 162 70 154 42 144Z";
    const wing =
      "M168 150C222 152 290 214 330 306C262 298 196 264 174 208C166 188 164 166 168 150Z";
    return (
      behind(
        halo(214, 190, 140) +
          rays(214, 190, 148, 300, 48) +
          sky([
            [60, 60, 8],
            [346, 66, 7],
            [48, 226, 2.6],
            [358, 250, 2.6],
            [300, 42, 2.4],
            [70, 368, 2.2],
          ])
      ) +
      wire("M198 286L192 326M230 290L226 324", 6) +
      gold([
        { d: "M48 338C120 320 226 340 352 318", w: 15 },
        { d: "M128 328C112 308 100 302 88 298", w: 8 },
      ]) +
      ink("M70 336C130 324 220 340 330 324", 2) +
      wire("M178 332L192 324L206 334M212 332L226 322L240 330", 5) +
      gold(bird) +
      ink(
        "M48 144C76 142 100 138 122 130M324 346L286 296M336 322L300 284" +
          "M132 176L142 186M136 196L148 204M144 216L156 222M152 238C172 264 202 282 238 288",
        2.4
      ) +
      gold(wing, { sh: 12 }) +
      ink(
        "M190 168C238 182 284 230 316 296M180 190C214 216 254 254 300 290M178 212C204 240 236 266 270 282" +
          "M176 164Q188 172 186 186M196 160Q210 170 208 184M218 166Q230 178 226 192",
        2.2
      ) +
      ink("M134 104Q150 98 164 106", 2.6) +
      flat(circ(150, 116, 7.5), accent, 2.6) +
      fill(circ(150, 116, 3), DARK) +
      flat(
        circ(84, 286, 12) +
          circ(62, 302, 10) +
          circ(104, 300, 9) +
          circ(40, 150, 10)
      )
    );
  };

  const crescent = () => {
    const moon =
      "M237 73A134 134 0 1 0 242 326C222 320 202 300 196 280C206 278 214 270 213 262C212 256 206 254 203 252C209 249 213 245 211 239C218 236 232 228 232 220C224 208 210 198 204 184C200 150 212 106 237 73Z";
    return (
      behind(
        halo(200, 200, 152) +
          rays(200, 200, 160, 270, 48) +
          sky([
            [330, 70, 2.6],
            [300, 160, 2.6],
            [340, 230, 2.4],
            [286, 110, 2.2],
            [60, 60, 2.6],
            [352, 140, 2.2],
          ])
      ) +
      gold(move(moon, 6, 0), { hi: 6, sh: 13 }) +
      ink(
        move(
          "M162 196Q178 208 194 194M158 176Q178 162 200 176M222 224Q215 229 211 222M203 252L188 249M178 262Q186 268 196 264" +
            "M160 200L156 207M170 204L168 212M181 205L181 213",
          6,
          0
        ),
        3
      ) +
      stroke(move("M96 250A112 112 0 0 0 170 310", 6, 0), 2, DARK) +
      stroke(move("M112 236A92 92 0 0 0 160 290", 6, 0), 2, DARK) +
      flat([
        circ(262, 340, 24),
        circ(298, 328, 30),
        circ(338, 342, 22),
        circ(226, 350, 17),
        box(214, 344, 142, 22, 10),
      ]) +
      ink("M244 344Q262 326 280 342M284 338Q300 318 318 336", 2.2)
    );
  };

  const mask = () => {
    const face = sym(
      "M200 142C240 126 300 132 352 112C362 178 334 240 282 252C248 258 222 242 212 218Q206 208 200 208"
    );
    const plume = lens(200, 156, 200, 34, 0.2, 0.2);
    const side = lens(204, 156, 268, 60, 0.2, 0.14);
    return (
      behind(
        halo(200, 190, 150) +
          rays(200, 190, 158, 270, 48) +
          skyBoth([
            [60, 62, 8],
            [70, 330, 8],
            [40, 250, 2.4],
            [120, 350, 2.4],
            [150, 300, 5],
          ])
      ) +
      wire(
        pair("M348 120C380 160 348 214 362 264C368 292 350 308 338 294"),
        4
      ) +
      flat([pair(side), plume]) +
      ink(
        "M200 150L200 44M206 152L262 68" +
          flip("M206 152L262 68") +
          "M200 70L190 60M200 70L210 60M200 90L188 78M200 90L212 78M200 110L188 98M200 110L212 98",
        2.2
      ) +
      gold(face, { sh: 11 }) +
      flat(pair(lens(228, 192, 314, 170, 0.2, 0.17)), ground, 3) +
      ink(
        pair(
          "M222 170C250 150 300 150 338 134M296 228C316 218 330 200 338 178"
        ),
        2.2
      ) +
      fill(
        pair(circ(236, 232, 3) + circ(256, 238, 3) + circ(276, 238, 3)),
        DARK
      ) +
      gold(circ(200, 152, 15), { sh: 5 }) +
      flat(circ(200, 152, 7), accent, 2.4)
    );
  };

  const bell = () => {
    const dome = sym(
      "M200 84C230 84 248 106 252 150C258 216 274 250 306 274L306 296L200 296"
    );
    return (
      behind(
        arch(200, 30, 136) +
          rays(200, 200, 150, 300, 40, { start: 4.5 }) +
          skyBoth([
            [46, 110, 8],
            [44, 318, 6],
            [100, 60, 2.4],
            [48, 160, 2.4],
          ])
      ) +
      wire(pair("M330 190Q346 222 334 256M352 176Q376 222 356 268"), 4, PALE) +
      gold([{ d: "M200 290L200 312", w: 9 }, circ(200, 322, 17)]) +
      gold([{ d: circ(200, 68, 13), w: 9 }]) +
      gold(dome, { hi: 6, sh: 13 }) +
      engrave("M112 262Q200 284 288 262L297 272Q200 296 103 272Z") +
      ink(
        "M148 156Q200 168 252 156M146 168Q200 180 254 168M112 262Q200 284 288 262M103 272Q200 296 297 272",
        2.4
      ) +
      flat([
        pair("M200 62C176 26 126 32 130 62C134 88 176 80 200 62Z"),
        pair(
          "M206 74C184 100 166 128 148 156L146 132L122 136C150 110 172 96 192 68Z"
        ),
      ]) +
      flat(circ(200, 64, 10)) +
      ink(pair("M190 62C174 50 156 46 142 54"), 2.2)
    );
  };

  const lantern = () => {
    const Z = (d) => grow(d, 1.18, 200, 47);
    const roof = Z(sym("M200 66L212 66L220 86L264 104L274 124L200 124"));
    const flame = Z(
      "M200 158C228 194 234 226 219 250C210 263 190 263 181 250C166 226 180 198 200 158Z"
    );
    return (
      behind(
        halo(200, 214, 146) +
          rays(200, 214, 154, 300, 48) +
          skyBoth([
            [58, 62, 8],
            [56, 346, 7],
            [38, 214, 2.6],
            [100, 56, 2.4],
          ])
      ) +
      gold([{ d: Z(circ(200, 50, 12)), w: 8 }]) +
      gold(
        Z(
          poly([
            [138, 124],
            [262, 124],
            [250, 294],
            [150, 294],
          ])
        )
      ) +
      fill(
        Z(
          poly([
            [150, 135],
            [250, 135],
            [240, 285],
            [160, 285],
          ])
        ),
        shade(ground, -0.55)
      ) +
      fill(Z(box(191, 256, 18, 30)), PALE) +
      flat(flame, accent, 2.8) +
      fill(
        Z(
          "M200 202C212 220 214 234 208 246C204 252 196 252 192 246C186 234 190 222 200 202Z"
        ),
        PALE
      ) +
      gold([
        { d: Z("M172 132L176 288"), w: 8, cap: "butt" },
        { d: Z("M228 132L224 288"), w: 8, cap: "butt" },
      ]) +
      gold(roof) +
      ink(Z("M144 112L256 112M172 100L228 100"), 2.2) +
      gold([Z(box(134, 290, 132, 16, 5)), Z(box(146, 306, 108, 13, 4))])
    );
  };

  const spider = () => {
    const legs = pair(
      "M220 152L262 92L290 44M226 160L304 126L350 168M226 172L308 200L344 268M220 182L286 252L304 340"
    );
    const web = (r) =>
      around(12, (a) => {
        const [x1, y1] = at(200, 196, r, a);
        const [x2, y2] = at(200, 196, r, a + 30);
        const [qx, qy] = at(200, 196, r * 0.84, a + 15);
        return `M${f(x1)} ${f(y1)}Q${f(qx)} ${f(qy)} ${f(x2)} ${f(y2)}`;
      }).join("");
    return (
      behind(
        stroke(
          around(12, (a) => {
            const [x, y] = at(200, 196, 290, a);
            return `M200 196L${f(x)} ${f(y)}`;
          }).join("") + [56, 104, 152, 204, 262].map(web).join(""),
          1.5,
          tint(0.3)
        ) +
          sky([
            [60, 60, 2.6],
            [340, 344, 2.6],
            [52, 330, 6],
            [346, 60, 6],
          ])
      ) +
      wire("M200 22L200 140", 2.5) +
      gold(
        [{ d: legs, w: 10 }, oval(200, 162, 31, 29), oval(200, 240, 52, 62)],
        {
          sh: 10,
        }
      ) +
      ink(
        "M176 150Q200 166 224 150M162 214Q200 196 238 214M156 256Q200 276 244 256",
        2.2
      ) +
      flat(spark(200, 240, 30, 0.34), accent, 2.6) +
      fill(circ(190, 142, 3.4) + circ(210, 142, 3.4), DARK)
    );
  };

  const owl = () => {
    const bodyShape = sym(
      "M200 84C226 84 256 74 274 46C284 84 282 114 290 152C306 224 278 312 200 320"
    );
    const wing = "M264 152C304 192 302 272 256 312C264 258 264 204 264 152Z";
    const row = (y, from, count) =>
      Array.from({ length: count }, (_, i) => {
        const x = from + i * 26;
        return `M${x - 13} ${y}Q${x} ${y + 18} ${x + 13} ${y}`;
      }).join("");
    return (
      behind(
        halo(200, 190, 150) +
          rays(200, 190, 158, 270, 48) +
          skyBoth([
            [58, 70, 8],
            [62, 300, 6],
            [40, 190, 2.6],
            [96, 44, 2.4],
          ])
      ) +
      gold([{ d: "M92 330L308 330", w: 13 }]) +
      gold(bodyShape, { sh: 12 }) +
      ink(
        row(206, 174, 3) +
          row(228, 161, 4) +
          row(250, 174, 3) +
          row(272, 161, 4) +
          row(294, 174, 3),
        2.2
      ) +
      gold(pair(wing), { sh: 8 }) +
      ink(pair("M272 190C284 220 282 258 266 290"), 2) +
      gold(pair(circ(238, 136, 40)), { sh: 6 }) +
      flat(pair(circ(238, 136, 25)), accent, 2.6) +
      fill(pair(circ(238, 136, 13)), DARK) +
      fill(circ(157, 130, 4.5) + circ(233, 130, 4.5), "#ffffff") +
      flat(
        pair(
          `M${at(238, 136, 40, 196).map(f).join(" ")}A40 40 0 0 1 ${at(238, 136, 40, -24).map(f).join(" ")}Z`
        ),
        OCHRE,
        2.6
      ) +
      gold(pair(lens(202, 152, 272, 52, 0.16, -0.06)), { sh: 0, hi: 3 }) +
      flat(
        poly([
          [189, 156],
          [211, 156],
          [200, 186],
        ]),
        PALE,
        3
      ) +
      wire(pair("M222 318L214 338M222 318L224 340M222 318L234 338"), 5)
    );
  };

  const crown = () => {
    const shape = sym(
      "M200 86L232 198L268 120L288 206L338 148L318 250L318 300Q260 318 200 320"
    );
    return (
      behind(
        halo(200, 200, 150) +
          rays(200, 200, 158, 270, 48) +
          skyBoth([
            [62, 66, 8],
            [70, 340, 7],
            [130, 60, 2.6],
            [44, 220, 2.4],
            [140, 352, 2.4],
          ])
      ) +
      gold(
        [
          shape,
          circ(200, 76, 14),
          pair(circ(268, 110, 12) + circ(340, 138, 12)),
        ],
        { hi: 6, sh: 12 }
      ) +
      engrave(
        "M82 284Q200 306 318 284L318 300Q260 318 200 320Q140 318 82 300Z"
      ) +
      ink(
        "M82 250Q200 272 318 250M82 284Q200 306 318 284" +
          "M200 118L222 214M200 118L178 214" +
          pair("M268 146L280 220M268 146L246 222M328 176L308 236"),
        2.4
      ) +
      flat(
        oval(200, 280, 18, 13) +
          pair(
            poly([
              [262, 262],
              [274, 275],
              [262, 288],
              [250, 275],
            ])
          )
      ) +
      fill(pair(circ(232, 272, 4) + circ(298, 266, 4)), PALE) +
      flat(circ(200, 168, 9) + pair(circ(266, 188, 6.5)), accent, 2.4)
    );
  };

  const heart = () => {
    const shape = sym(
      "M200 126C216 88 264 70 302 96C346 126 344 194 310 240C282 278 232 310 200 344"
    );
    return (
      behind(
        halo(200, 204, 152) +
          rays(200, 204, 160, 270, 48) +
          skyBoth([
            [60, 60, 8],
            [56, 340, 7],
            [200, 46, 2.6],
            [110, 344, 2.4],
          ])
      ) +
      gold(shape, { hi: 6, sh: 13 }) +
      dotted(grow(shape, 0.875, 200, 212), 4.4, 15.4) +
      flat(grow(shape, 0.74, 200, 214)) +
      gold(sym("M200 158C224 158 240 172 240 196C240 232 222 258 200 272"), {
        sh: 6,
      }) +
      fill(
        circ(200, 198, 13) +
          poly([
            [193, 202],
            [207, 202],
            [215, 244],
            [185, 244],
          ]),
        DARK
      )
    );
  };

  const bottle = () => {
    const glass =
      "M96 122L232 122C270 122 280 174 306 174L336 174L336 226L306 226C280 226 270 278 232 278L96 278C68 278 52 248 52 200C52 152 68 122 96 122Z";
    const waves = [0, 1, 2]
      .map((row) =>
        Array.from({ length: 9 }, (_, i) => {
          const x = 44 + i * 28 + row * 14;
          const y = 254 + row * 11;
          return `M${x} ${y}Q${x + 14} ${y - 12} ${x + 28} ${y}`;
        }).join("")
      )
      .join("");
    return (
      behind(
        halo(196, 200, 150) +
          rays(196, 200, 158, 270, 48) +
          sky([
            [60, 62, 8],
            [338, 76, 7],
            [200, 50, 2.6],
            [346, 300, 2.4],
            [50, 344, 2.4],
            [120, 74, 2.2],
          ])
      ) +
      gold([
        poly([
          [92, 284],
          [132, 284],
          [124, 316],
          [100, 316],
        ]),
        poly([
          [208, 284],
          [248, 284],
          [240, 316],
          [216, 316],
        ]),
        box(74, 312, 192, 15, 5),
      ]) +
      fill(glass, accent) +
      cut(
        glass,
        gold(
          [
            "M104 226L232 226C226 246 214 256 204 256L128 256C116 250 108 240 104 226Z",
            poly([
              [150, 150],
              [150, 218],
              [106, 218],
            ]),
            poly([
              [160, 140],
              [160, 218],
              [214, 218],
            ]),
          ],
          { sh: 6 }
        ) +
          ink("M155 134L155 228M104 236L228 236", 2.4) +
          flat("M155 134L176 140L155 148Z", OCHRE, 2.4) +
          ink(waves, 2.2) +
          stroke("M84 146Q70 160 68 186", 5, "#ffffff")
      ) +
      gold([{ d: glass, w: 9 }], { hi: 3, sh: 0 }) +
      gold([box(330, 164, 16, 72, 5), box(346, 180, 26, 40, 6)], { sh: 6 })
    );
  };

  const scales = () => {
    const pan =
      "M262 246L366 246C362 284 340 302 314 302C288 302 266 284 262 246Z";
    const chains = pair("M326 124L270 246M326 124L314 246M326 124L358 246");
    return (
      behind(
        arch(200, 34, 132, 372, -0.2) +
          rays(200, 110, 60, 300, 40, { start: 4.5 }) +
          skyBoth([
            [46, 70, 7],
            [42, 344, 6],
            [150, 170, 5],
            [46, 190, 2.4],
          ])
      ) +
      stroke(chains, 6.5, DARK) +
      stroke(chains, 3, OCHRE) +
      flat(flip(circ(292, 236, 13) + circ(320, 230, 14) + circ(342, 238, 11))) +
      flat(spark(314, 222, 30, 0.34)) +
      gold(pair(pan), { sh: 9 }) +
      ink(pair("M274 262Q314 274 354 262"), 2.2) +
      gold([
        box(189, 92, 22, 222),
        sym("M200 300L228 300L238 318L266 318L276 342L200 342"),
        sym(
          "M200 90L296 90C318 90 336 102 344 124L324 132C320 116 310 112 296 112L200 112"
        ),
        circ(200, 70, 18),
        oval(200, 206, 20, 12),
      ]) +
      ink("M189 130L211 130M189 286L211 286M140 319L260 319", 2.2) +
      flat(circ(200, 70, 7), accent, 2.4)
    );
  };

  const snail = () => {
    const sx = 228;
    const sy = 176;
    const spiral =
      "M" +
      Array.from({ length: 150 }, (_, i) => {
        const t = i / 149;
        return at(sx, sy, 26 * Math.pow(100 / 26, t), 130 + (1 - t) * 760)
          .map(f)
          .join(" ");
      }).join("L");
    const slug =
      "M62 306C48 262 64 204 98 196C116 192 128 208 126 228C122 260 138 286 168 288L326 288C350 288 368 300 374 320L80 320C70 318 64 312 62 306Z";
    return (
      behind(
        halo(sx, sy, 138) +
          rays(sx, sy, 146, 300, 48) +
          sky([
            [56, 60, 8],
            [352, 66, 6],
            [44, 120, 2.4],
            [356, 250, 2.6],
            [120, 44, 2.4],
            [44, 356, 2.2],
            [330, 352, 5],
          ])
      ) +
      wire("M88 200L62 150M108 198L106 146", 5.5) +
      gold([circ(60, 144, 10), circ(106, 138, 10)], { sh: 0, hi: 3 }) +
      gold(slug, { sh: 8 }) +
      ink("M88 312L360 312M84 230Q94 238 104 230", 2.2) +
      fill(
        circ(150, 302, 2.6) +
          circ(190, 303, 2.6) +
          circ(104, 272, 2.6) +
          circ(92, 292, 2.6) +
          circ(122, 296, 2.6),
        DARK
      ) +
      gold(circ(sx, sy, 100), { hi: 6, sh: 14 }) +
      ink(spiral, 3.2) +
      ink(
        around(14, (a) => {
          const [x, y] = at(sx, sy, 86, a);
          const [u, v] = at(sx, sy, 99, a + 4);
          return `M${f(x)} ${f(y)}L${f(u)} ${f(v)}`;
        }).join(""),
        2
      ) +
      flat(star(sx, sy, 34, 13, 8), accent, 2.6) +
      fill(circ(sx, sy, 5), DARK)
    );
  };

  const cards = {
    moth,
    sun,
    hand,
    key,
    crescent,
    serpent,
    bottle,
    crown,
    spider,
    hourglass,
    snail,
    dagger,
    comet,
    bell,
    heart,
    crow,
    mask,
    lantern,
    chalice,
    owl,
    scales,
  };
  /* ground and accent */
  const grounds = {
    moth: ["#15205c", "#f3ecd9"],
    sun: ["#0c4a5e", "#e8492c"],
    hand: ["#6f1322", "#41cbbf"],
    key: ["#0c6a45", "#e23246"],
    hourglass: ["#33122f", "#f39ab0"],
    serpent: ["#121016", "#35c476"],
    comet: ["#32198a", "#7fe6f7"],
    dagger: ["#4c423b", "#e2334c"],
    chalice: ["#7d3110", "#a6b6ff"],
    crow: ["#394112", "#ea4a30"],
    crescent: ["#8a2f9a", "#f6f2e8"],
    mask: ["#7d1450", "#2cc2a6"],
    bell: ["#4d2713", "#74bcff"],
    lantern: ["#0f3324", "#ff8c2c"],
    spider: ["#4d7a26", "#e83a3a"],
    owl: ["#6a4a86", "#cfee50"],
    crown: ["#b01a30", "#4f8dff"],
    heart: ["#4a5cc4", "#e2334c"],
    bottle: ["#2f5f93", "#8fe3d6"],
    scales: ["#ad6480", "#c6f5e3"],
    snail: ["#0e7c80", "#ff8370"],
  };

  const page = (name) => {
    uid = 0;
    [ground, accent] = grounds[name];
    return (
      `<defs>` +
      `<pattern id="hatch" width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">` +
      `<rect width="4.4" height="1.5" fill="${BRONZE}"/></pattern>` +
      `<clipPath id="inside"><rect x="24" y="24" width="352" height="352"/></clipPath>` +
      `</defs>` +
      `<rect width="400" height="400" fill="${ground}"/>` +
      cards[name]() +
      frame()
    );
  };

  return {
    name: "arcana",
    cards: Object.fromEntries(
      Object.keys(cards).map((name) => [name, page(name)])
    ),
  };
};
