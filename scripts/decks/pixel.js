/* The "pixel" deck: sprites of a dungeon crawler that never existed. Every
   card is a 25 x 25 grid of square cells: one sprite with a dark outline one
   cell thick, three to five colours from one small palette, on a flat room
   whose colour belongs to that card alone. */
module.exports = (kit) => {
  const { shade } = kit;

  const CELL = 16;
  const SIDE = 25;
  /* the row where the floor begins; a sprite stands one row into it */
  const FLOOR = 20;

  /* the whole deck is painted with these; "k" is the outline */
  const PALETTE = {
    k: "#1b1326",
    w: "#fff6e0",
    g: "#b8c2d0",
    s: "#6a748f",
    u: "#2c3a8c",
    b: "#3a78d8",
    c: "#62d8ea",
    d: "#1e7848",
    G: "#45b84f",
    l: "#b5e24c",
    y: "#ffd541",
    o: "#f58a25",
    r: "#e23b44",
    m: "#8e1f45",
    P: "#ff7fae",
    p: "#8a4fd0",
    n: "#8b4f2c",
    t: "#dba36a",
  };

  /* the same card always gets the same scatter */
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

  /* ---------- authoring sprites ---------- */

  /* the left half and the middle column of a sprite, mirrored to the right */
  const sym = (rows) =>
    rows.map((row) => row + [...row].slice(0, -1).reverse().join(""));

  /* ---------- rooms: what is behind the sprite ---------- */

  /* each returns the cells [x, y] painted in the room's second tone */
  const walls = {
    none: () => [],
    /* a few loose bricks: a course line with one joint below it */
    bricks: (next) => {
      const cells = [];
      for (let y = 2; y < FLOOR - 2; y += 4) {
        for (let x = (y % 8 === 2 ? 0 : 3) - 2; x < SIDE; x += 6) {
          if (next() < 0.45) continue;
          for (let i = 0; i < 5; i++) cells.push([x + i, y]);
          cells.push([x + 2, y + 1], [x + 2, y + 2]);
        }
      }
      return cells;
    },
    stars: (next) => {
      const cells = [];
      for (let i = 0; i < 16; i++) {
        const x = Math.floor(next() * SIDE);
        const y = Math.floor(next() * (FLOOR - 2));
        cells.push([x, y]);
        if (i % 4 === 0)
          cells.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
      }
      return cells;
    },
    dots: () => {
      const cells = [];
      for (let y = 1; y < FLOOR - 1; y += 3)
        for (let x = y % 2 ? 1 : 4; x < SIDE; x += 6) cells.push([x, y]);
      return cells;
    },
    rain: (next) => {
      const cells = [];
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(next() * SIDE);
        const y = Math.floor(next() * (FLOOR - 4));
        cells.push([x, y], [x, y + 1], [x, y + 2]);
      }
      return cells;
    },
    clouds: () => {
      const cells = [];
      for (const [x, y, w] of [
        [0, 3, 6],
        [18, 6, 7],
        [1, 12, 4],
        [20, 14, 5],
      ]) {
        for (let i = 0; i < w; i++) cells.push([x + i, y]);
        for (let i = 1; i < w - 2; i++) cells.push([x + i, y - 1]);
      }
      return cells;
    },
    bubbles: (next) => {
      const cells = [];
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(next() * SIDE);
        const y = Math.floor(next() * (FLOOR + 2));
        if (i % 3) cells.push([x, y]);
        else
          cells.push(
            [x, y - 1],
            [x + 1, y - 1],
            [x - 1, y],
            [x + 2, y],
            [x - 1, y + 1],
            [x + 2, y + 1],
            [x, y + 2],
            [x + 1, y + 2]
          );
      }
      return cells;
    },
    sparkles: (next) => {
      const cells = [];
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(next() * SIDE);
        const y = Math.floor(next() * (FLOOR - 1));
        cells.push([x, y], [x - 1, y - 1], [x + 1, y - 1]);
        cells.push([x - 1, y + 1], [x + 1, y + 1]);
      }
      return cells;
    },
  };

  const floors = {
    none: () => [],
    /* a solid floor that frays upwards in a checker */
    dither: () => {
      const cells = [];
      for (let x = 0; x < SIDE; x++) {
        if (x % 2) cells.push([x, FLOOR - 1]);
        for (let y = FLOOR; y < SIDE; y++) cells.push([x, y]);
      }
      return cells;
    },
    tiles: () => {
      const cells = [];
      for (let x = 0; x < SIDE; x++) {
        cells.push([x, FLOOR]);
        for (let y = FLOOR + 1; y < SIDE; y++)
          if ((Math.floor((x + 1) / 2) + Math.floor((y - FLOOR - 1) / 2)) % 2)
            cells.push([x, y]);
      }
      return cells;
    },
    /* one floor line, and the boards below it */
    line: () => {
      const cells = [];
      for (let x = 0; x < SIDE; x++) {
        cells.push([x, FLOOR]);
        if (x % 4 === 1) cells.push([x, FLOOR + 2], [x + 2, FLOOR + 4]);
      }
      return cells;
    },
    grass: () => {
      const cells = [];
      for (let x = 0; x < SIDE; x++) {
        if ("x..xx.x."[x % 8] === "x") cells.push([x, FLOOR - 1]);
        if (x % 8 === 3) cells.push([x, FLOOR - 2]);
        for (let y = FLOOR; y < SIDE; y++) cells.push([x, y]);
      }
      return cells;
    },
    waves: () => {
      const cells = [];
      for (const y of [2, 21, 23])
        for (let x = 0; x < SIDE; x++)
          if ((x + y) % 6 < 3)
            cells.push([x, y + ((x + y) % 6 === 1 ? -1 : 0)]);
      return cells;
    },
    dunes: () => {
      const cells = [];
      for (let x = 0; x < SIDE; x++) {
        const top = FLOOR + Math.round(Math.sin(x / 3.2) * 1.2);
        for (let y = top; y < SIDE; y++) cells.push([x, y]);
        if (x % 2) cells.push([x, top - 1]);
      }
      return cells;
    },
  };

  /* ---------- from cells to a picture ---------- */

  /* rows of cells of one colour become one path of merged runs */
  const paint = (grid) => {
    const runs = {};
    for (let y = 0; y < SIDE; y++) {
      let x = 0;
      while (x < SIDE) {
        const colour = grid[y][x];
        let end = x + 1;
        while (end < SIDE && grid[y][end] === colour) end++;
        if (colour)
          runs[colour] =
            (runs[colour] || "") +
            `M${x * CELL} ${y * CELL}h${(end - x) * CELL}v${CELL}h${(x - end) * CELL}z`;
        x = end;
      }
    }
    return Object.entries(runs)
      .map(([colour, d]) => `<path d="${d}" fill="${colour}"/>`)
      .join("");
  };

  /*
   * One card. room: [colour, wall, floor, tone], where tone is how far the
   * second tone is from the colour (negative is darker). The sprite stands on
   * the floor unless lift raises it; then it gets a shadow.
   */
  const card = (name, [colour, wall, floor, tone = -0.14], rows, pose = {}) => {
    const { dx = 0, lift = 0, shadow = lift > 0 } = pose;
    const grid = Array.from({ length: SIDE }, () => Array(SIDE).fill(null));
    const set = (x, y, value) => {
      if (x >= 0 && x < SIDE && y >= 0 && y < SIDE) grid[y][x] = value;
    };

    const second = shade(colour, tone);
    const next = random(name);
    for (const [x, y] of walls[wall](next)) set(x, y, second);
    for (const [x, y] of floors[floor](next)) set(x, y, second);

    const width = Math.max(...rows.map((row) => row.length));
    const left = Math.floor((SIDE - width) / 2) + dx;
    const top = FLOOR + 2 - rows.length - lift;
    const at = (x, y) =>
      rows[y] && rows[y][x] && rows[y][x] !== "." ? rows[y][x] : "";

    if (shadow) {
      const dark = shade(colour, tone < 0 ? tone * 2.4 : -0.3);
      const reach = Math.max(
        3,
        Math.round(width / 2) - 2 - Math.floor(lift / 2)
      );
      const middle = left + Math.floor(width / 2);
      for (let x = middle - reach; x <= middle + reach; x++)
        set(x, FLOOR + 2, dark);
      for (let x = middle - reach + 2; x <= middle + reach - 2; x++)
        set(x, FLOOR + 3, dark);
    }

    /* the outline: every empty cell that touches a painted one */
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < width; x++) {
        if (!at(x, y) || at(x, y) === "k") continue;
        for (const [ox, oy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (!at(x + ox, y + oy)) set(left + x + ox, top + y + oy, PALETTE.k);
      }
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < width; x++)
        if (at(x, y)) set(left + x, top + y, PALETTE[at(x, y)]);

    return (
      `<rect width="400" height="400" fill="${colour}"/>` +
      `<g shape-rendering="crispEdges">${paint(grid)}</g>`
    );
  };

  /* ---------- the sprites ---------- */

  const sprites = {
    chest: [
      ["#2f5fb8", "bricks", "dither"],
      [
        ...sym([
          "...nnnnnnn",
          ".nnttttnny",
          "nntnnnnnny",
          "nnnnwwnnny",
          "nnnnwknnny",
          "yyyyyyyyyy",
          "wmwmwmwmwm",
          "mmmmmmmmmm",
        ]),
        "mmmmmmmPPPPPmmmmmmm",
        "mwmwmwmPPPPPwmwmwmm",
        "yyyyyyyPPwPPyyyyyyy",
        "nnnnnnnPPPPPnnnnnnn",
        "ntnnnnnmPPPPPnnnnnn",
        "ntnnnnnnmPPPPPnnnnn",
        "nnnnnnnnnmPPPPnnnnn",
        "nnnnnnnnnnmmmmnnnnn",
        "yyyyyyyyyyyyyyyyyyy",
        "nnnnnnnnnnnnnnnnnnn",
      ],
    ],

    frog: [
      ["#ff8fb5", "stars", "dither"],
      [
        "......p............",
        ".....ppp...........",
        "......ppp.......c..",
        "......pppp.....cwc.",
        ".....ppypp......c..",
        ".....pppppp.....n..",
        "..yyyyyyyyyyyy..n..",
        "..GwwGGGGGGwwG..n..",
        ".GGwkGGGGGGwkGG.n..",
        ".GGGGGGGGGGGGGG.n..",
        ".GGkkkkkkkkkkGGGn..",
        "..GGGGGGGGGGGGGGn..",
        "...GGlllllllGG..n..",
        "..GGGlllllllGGG.n..",
        "..GGllllllllGGG.n..",
        ".GGGGlllllllGGGGn..",
        ".GGdGGlllllGGdGGn..",
        "GGGdGGG...GGGdGGG..",
        "GGGGGG.....GGGGGG..",
      ],
    ],

    candle: [
      ["#6e1f3a", "bricks", "dither", 0.1],
      sym([
        ".........o",
        "........oy",
        ".......oyy",
        ".......oyw",
        "........oy",
        ".........k",
        ".......rrP",
        ".......rrP",
        ".....wwrrr",
        "...wwwwrwr",
        "..wwwwwrww",
        ".wwwwwwwww",
        ".wwkkkwwww",
        ".wwkrkwwww",
        ".wwkkkwwwk",
        ".gwwwwwwwk",
        "..ggwwwwww",
        "....wkwkwk",
        "....gwwwww",
      ]),
    ],

    slime: [
      ["#3d2670", "rain", "dither", 0.12],
      [
        ".......y.y.y.......",
        ".......yyyyy.......",
        ".......yryry.......",
        ".....GGGGGGGGG.....",
        "...GGGwlGGGGGGGG...",
        "..GGwlGGGGGGGGGGG..",
        ".GGGlGGGGGGGGGGGGG.",
        ".GGGGGGGGGGGGGGlGG.",
        "GGGwwwGGGGGGGwwwGGG",
        "GGGwwkGGGGGGGwwkGGG",
        "GGGwwkGGGGGGGwwkGGG",
        "GGGGGGGGGGGGGGGGGGG",
        "GGlGGkGGGGGGGkGGGGG",
        "GGGGGGkkkkkkkGGGGGd",
        "dGGGGGGGwGGGGGGGGdd",
        "ddGGGGGGGGGGGGGGddd",
        ".dddddGGGGGGGddddd.",
      ],
    ],

    potion: [
      ["#1d2452", "stars", "line", 0.14],
      [
        "..........PP.......",
        "......P...PP.......",
        ".............P.....",
        "........P..........",
        "......ggggggg......",
        ".......cwccc.......",
        ".......cwccc.......",
        "......ccwcccc......",
        "....cccwccccccc....",
        "...cwwcccccccccc...",
        "..cwwPPPPPwPPPPcc..",
        "..cwPPPPPPPPPPPPc..",
        ".ccPPwPPPPPPPPPPcc.",
        ".cPPPPPPPPPwPPPPmc.",
        ".cPPPPPPPPPPPPPmmc.",
        ".ccPPPPPPPPPPPmmcc.",
        "..cPPPPPPPPPPmmmc..",
        "..ccPPPPPPPmmmmcc..",
        "...ccccccccccccc...",
      ],
    ],

    sword: [
      ["#86c8f2", "clouds", "grass", 0.3],
      [
        "........yyy........",
        "........yoy........",
        "........ntn........",
        "..y.....ntn.....y..",
        "..yyyyyyyyyyyyyyy..",
        "...ooooooooooooo...",
        ".......wgggs.......",
        ".......wgggs.......",
        ".......wgggs.......",
        ".......wgggs.......",
        ".......wgggs.......",
        ".......wgggs.......",
        "....gggkkkkksss....",
        "..ggggggsssssssss..",
        ".ggggssssssssssssu.",
        ".gggssssssssssssuu.",
        "gggsssssssssssuuuuu",
        "ggssssssssssuuuuuuu",
        "gsssssssssuuuuuuuuu",
      ],
    ],

    bat: [
      ["#f07a1f", "stars", "none", 0.2],
      sym([
        "....p......",
        "....pp.....",
        "....pPp....",
        ".p..pPppppp",
        "ppp.ppppppp",
        "pppppyyyppp",
        "puuppyykppp",
        "puuuppppppp",
        "puuuuppkkkk",
        "puuuuuppwmm",
        "puuuuuupppp",
        "puupuuu.ppp",
        "pu.puu..ppp",
        "p..pu...p.p",
        "...p.......",
      ]),
      { lift: 3, shadow: false },
    ],

    key: [
      ["#1f5c3d", "dots", "tiles", 0.1],
      [
        "...yyyyyyy.......",
        "..yywwyyyyy......",
        ".yywyyyyyyyo.....",
        ".yykkyyykkyo.....",
        ".yykkyyykkyo.....",
        ".yyyyyyyyyyo.....",
        ".yyyyyyyyyoo.....",
        "..yyyyyyyoo......",
        "...yyyyooo.......",
        ".....yyyo........",
        ".....yyyo........",
        ".....yyyoyyyyyyy.",
        ".....yyyowmwmwmw.",
        ".....yyyommmmmmm.",
        ".....yyyomwmwmwm.",
        ".....yyyoyyyyyoo.",
        ".....yyyo........",
        ".....yyyo........",
        "......yy.........",
      ],
    ],

    shield: [
      ["#c23b3b", "bricks", "dither"],
      sym([
        ".gggggggg",
        "gbbbbbbbb",
        "gbcbbbbbb",
        "gbcbbbbbb",
        "gbbbbkkkk",
        "gbbbkwwrr",
        "gbbkwwwrk",
        "gbbkwwwrk",
        "gbbbkwwrr",
        "gbbbbkkkk",
        "gbbbbbbbb",
        "gubbbbbbb",
        ".gubbbbbb",
        ".guubbbbb",
        "..guubbbb",
        "...guubbb",
        "....gguub",
        "......ggu",
        "........g",
      ]),
    ],

    bomb: [
      ["#ffd541", "dots", "dither"],
      [
        "..............o....",
        ".............oyo...",
        "...........nn.o....",
        "..........n........",
        "......sssgsss......",
        "....sssssssssss....",
        "...ssggsssssssss...",
        "...sggsssssssssu...",
        "..ssgsswwwwwsssuu..",
        "..ssssswwrrwsssuu..",
        "..ssssswwrkwsssuu..",
        "..sssssswwwssssuu..",
        "..sssssssssssssuu..",
        "...sskwkwkwkssuu...",
        "...ssssssssssuuu...",
        "....sssssssuuuu....",
        "..k...suuuuuu...k..",
        ".k...k.......k...k.",
        "kk..kk.......kk..kk",
      ],
    ],

    torch: [
      ["#2a2740", "bricks", "line", 0.12],
      [
        "......r......",
        ".....rr......",
        ".....ror...r.",
        "....rroor.rr.",
        "...rrooyorrr.",
        "..rrooyyoorr.",
        ".rrooyyyyoor.",
        ".rooyywwyyor.",
        ".rooywwwwyor.",
        ".rrooywwyoor.",
        "..rroooooor..",
        "ssggggggggsss",
        ".sgwggggggss.",
        "..sssssssss..",
        "....ntnnn....",
        "....nntnn....",
        "....nnntn....",
        ".....nnn.....",
        ".....nmn.....",
      ],
    ],

    robot: [
      ["#a8d94a", "none", "tiles"],
      sym([
        ".........r",
        ".........s",
        "...ggggggg",
        "..gwwggggg",
        "..gkkkkkkk",
        "..gkcckkkk",
        "..gkkkkkkk",
        "..gggggggg",
        ".....sssss",
        ".ooggggggg",
        ".s.ggrgygg",
        ".s.gggsssg",
        "ss.ggggggg",
        "....o..uuu",
        "....ouusss",
        "....oussyy",
        ".....ussyy",
        ".....uusss",
        ".......uuu",
      ]),
    ],

    hut: [
      ["#f7a877", "dots", "grass"],
      [
        "................ww.",
        "...................",
        ".............w.....",
        "......bbbbbbb......",
        "....bbbbbbbbbtnn...",
        "...bbccbbbbbbtnnb..",
        "..bbcbbbbbuubbbbbb.",
        ".bbbbbuubbbbbbbbbb.",
        ".bbbbbbbbbbbuubbbb.",
        "bbuubbbbuubbbbbbuub",
        "bbbbbbbbbbbbbbbbbbb",
        ...sym([
          "uuuuuuuuuu",
          "....twwwww",
          "....twwwnn",
          "....tyywnn",
          "....tyywnn",
          "....twwwnn",
          "....twwwny",
          "...ttwwwnn",
          "...ttwwwnn",
        ]),
      ],
    ],

    cactus: [
      ["#f3ead2", "none", "dunes"],
      [
        ".........rr......g.",
        "........rrr.....ggg",
        "......ggggggg...ggg",
        ".....gwggggggs...n.",
        ".....gkkkkkkks...n.",
        ".....gkwkkkwks...n.",
        ".....gggggggss...n.",
        "......GGGGGGd....n.",
        ".GG...GlGGGGd....n.",
        ".GG...GGGGlGd..GGn.",
        ".GG...GGGGGGd..GGn.",
        ".GGGGGGlGGGGdGGGdn.",
        "..GGGGGGGGGGdddd.n.",
        "......GGGlGGd....n.",
        "......GGGGGGd....n.",
        "......GlGGGGd....n.",
        "......GGGGGGd....n.",
        "......GGGGlGd....n.",
        ".....GGGGGGGdd...n.",
      ],
    ],

    snail: [
      ["#b9a4f0", "clouds", "grass", 0.2],
      [
        "......nrr...........",
        "......nrrr..........",
        "......n.............",
        "..g.g.g.g.g..ww..ww.",
        "..ggggggggs..wk..wk.",
        "..gwggggsss...y..y..",
        "..gggkkgsss...y..y..",
        "..gggkygsss...y..y..",
        "..ggggggsss..yyyyyy.",
        "..ggggggsss.yyyyyyyy",
        "..gggkkkgss.yyyyykky",
        "..ggkkkkkss.yyyyyyyo",
        "..ggkkkkkssyyyyyyyo.",
        ".yygkkkkkssyyyyyoo..",
        "yyyyyyyyyyyyyyyoo...",
        ".oooooooooooooo.....",
      ],
    ],

    lantern: [
      ["#12474f", "stars", "none", 0.12],
      sym([
        "......yyy",
        "......y..",
        "......yyy",
        "....ooooo",
        "..yyyyyyy",
        "yywyyyyyy",
        ".yuuuuuuc",
        ".yuuuubcc",
        ".yuuubccc",
        ".yuubccww",
        ".yuubckcw",
        ".yuubckcc",
        ".yuubcccc",
        ".yuubccck",
        ".yuuubccc",
        ".yuuuubbb",
        "yyyyyyyyy",
        ".oooooooo",
        "...oooooo",
      ]),
      { lift: 1 },
    ],

    crystal: [
      ["#b8297a", "sparkles", "dither"],
      [
        ".........w.........",
        "........wcb........",
        "........wcb........",
        ".......wwcbb.......",
        ".......wccbb...w...",
        ".......wccbb..wcb..",
        "...w...wccbb..wcb..",
        "..wcb..wccbb.wccbb.",
        "..wcb..wccbb.wccbb.",
        ".wwcbb.wccbb.wccbb.",
        ".wccbb.wccbb.wccbb.",
        ".wccbb.wccbbuwccbb.",
        ".wccbbuwccbbuwccbb.",
        ".wccbbuwccbbuwccbb.",
        ".wccbbuwccbbuwccbu.",
        "..ccbbuucbbuuucbu..",
        "...suuuuuuuuuuus...",
        "..sssssssssssssss..",
      ],
    ],

    boot: [
      ["#5d6b8c", "clouds", "none", 0.12],
      [
        "w...................",
        "ww..w...............",
        "www.ww...tttttt.....",
        ".wwwwww..tttttt.....",
        ".gwwwwwwwrrrrrr.....",
        "..gwwwwwwrPrrrr.....",
        "...ggwwwwrPrrrr.....",
        ".....gggwrrrrrr.....",
        ".........rrrrrr.....",
        ".........yyyyyy.....",
        ".........rrrrrrrr...",
        ".........rPrrrrrrrr.",
        ".........rrrrrrrrrrr",
        ".........rrrrrrrrrrr",
        ".........nnnnnnnnnnn",
        ".........nnn..nnnnnn",
      ],
      { lift: 3 },
    ],

    fish: [
      ["#3cc0d8", "bubbles", "waves", 0.25],
      [
        "..............rr.....",
        ".......rrr...rrgg....",
        "rr....rrrrr.ggggggg..",
        "rrr..ooooooggwwggggs.",
        ".rrmooyoooogwggggggs.",
        ".rrmooooyooggggggggss",
        "..rmooyoooogkkkkkkkks",
        "..rmooooyyogkwkkkkkks",
        ".rrmooooyyyggggggggss",
        ".rrmoooyyyyygggggsss.",
        "rrr..oyyyyyyyggsss...",
        "rr....yyyyyyyyy......",
        "........rr...........",
      ],
      { lift: 4, shadow: false },
    ],

    plant: [
      ["#9fe8c0", "dots", "dither"],
      [
        "......l..l..l......",
        ".....ppppppppp.....",
        "...pwwpppppppppp...",
        "..ppwkppppppppppp..",
        "..pPpppppppppppppp.",
        "..pppwmwmwmwmwmwm..",
        "..ppmmmmPPPPPPPP...",
        "..pppmwmwmwmwmwm...",
        "..uppppppppppppp...",
        "...uupppppppppp....",
        ".....uuuuuuuu......",
        ".......GGd.........",
        "......GGd..........",
        ".lG...GGd....Gl....",
        ".GGGG.GGd..GGGG....",
        "..GGGGGGdGGGGG.....",
        ".....GGGdGG........",
        "......GGd..........",
        "....nnnnnnnn.......",
        "..nnnnnnnnnnnn.....",
      ],
    ],

    coin: [
      ["#6b3f24", "bricks", "line", 0.12],
      [
        ".....ooooooo.....",
        "...ooyyyyyyyoo...",
        "..oywwyyyyyyyyo..",
        ".oywyyyyyyyyyyyo.",
        ".oyyykkyyykkyyyo.",
        "oyyyykwyyykwyyyyo",
        "oyyyyyyyyyyyyyyyo",
        "oyyyykkkkkkkyyyyo",
        "oyyyykwkwkwkyyyyo",
        "oyyyykmmmmmkyyyyo",
        "oyyyykmPPPmkyyyyo",
        "oyyyykwkwkwkyyyoo",
        ".oyyykkkkkkkyyoo.",
        ".oyyyyyyyyyyyooo.",
        "..oyyyyyyyyoooo..",
        "...ooyyyyyooo....",
        ".....ooooooo.....",
      ],
      { lift: 2 },
    ],
  };

  return {
    name: "pixel",
    cards: Object.fromEntries(
      Object.entries(sprites).map(([name, [room, rows, pose]]) => [
        name,
        card(name, room, rows, pose),
      ])
    ),
  };
};
