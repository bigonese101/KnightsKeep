// Knight's Keep art: every sprite is drawn in code. Light comes from the upper left.
const Art = (() => {
  const TW = 32, TH = 16, SS = 2; // half tile width and height; sprites are drawn at double size
  const mix = (a, b, t) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), C = p(b); return '#' + A.map((v, i) => Math.round(v + (C[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lite = (c, t = .2) => mix(c, '#fff3d6', t), dark = (c, t = .25) => mix(c, '#2a1840', t);
  let g; // current drawing context
  const P = (a, b, z = 0) => [(a - b) * TW, (a + b) * TH - z];
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = fill; g.fill(); };
  const line = (pts, c, w = 1) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const oval = (x, y, rx, ry, c) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = c; g.fill(); };
  // Box between two ground corners. Left face is lit, right face is in shade.
  function box(a0, b0, a1, b1, z0, z1, c, top) {
    poly([P(a0, b1, z0), P(a1, b1, z0), P(a1, b1, z1), P(a0, b1, z1)], c);
    poly([P(a1, b1, z0), P(a1, b0, z0), P(a1, b0, z1), P(a1, b1, z1)], dark(c, .28));
    poly([P(a0, b0, z1), P(a1, b0, z1), P(a1, b1, z1), P(a0, b1, z1)], top || lite(c, .25));
  }
  // Ridge roof running along a, with eaves o and tile courses
  function roof(a0, b0, a1, b1, z, h, c, o = .06) {
    a0 -= o; b0 -= o; a1 += o; b1 += o; const m = (b0 + b1) / 2;
    poly([P(a0, b0, z), P(a1, b0, z), P(a1, m, z + h), P(a0, m, z + h)], dark(c, .35));
    poly([P(a1, b0, z), P(a1, b1, z), P(a1, m, z + h)], '#e9d3ad');
    poly([P(a1, b0, z), P(a1, b1, z), P(a1, m, z + h)], '#6b405040');
    poly([P(a0, b1, z), P(a1, b1, z), P(a1, m, z + h), P(a0, m, z + h)], c);
    for (let i = 1; i < 4; i++) { const t = i / 4; line([P(a0, b1 + (m - b1) * t, z + h * t), P(a1, b1 + (m - b1) * t, z + h * t)], dark(c, .16), 1); }
    line([P(a0, m, z + h), P(a1, m, z + h)], lite(c, .35), 1.6); line([P(a0, b1, z), P(a1, b1, z)], dark(c, .4), 1.4); line([P(a1, m, z + h), P(a1, b0, z)], dark(c, .4), 1.4); line([P(a1, m, z + h), P(a1, b1, z)], lite(c, .1), 1.8);
  }
  function hip(a0, b0, a1, b1, z, h, c, o = .07) {
    a0 -= o; b0 -= o; a1 += o; b1 += o; const t = P((a0 + a1) / 2, (b0 + b1) / 2, z + h);
    poly([P(a0, b0, z), P(a1, b0, z), P(a1, b1, z), P(a0, b1, z)], dark(c, .5));
    poly([P(a0, b1, z), P(a1, b1, z), t], c); poly([P(a1, b1, z), P(a1, b0, z), t], dark(c, .32)); line([P(a1, b1, z), t], lite(c, .3), 1.2);
  }
  // Round tower and cone. x, y in tile units
  function drum(a, b, r, z0, z1, c, topR) {
    const [x, y] = P(a, b, 0), R = r * TW * 1.35, k = .5, T = (topR ?? r) * TW * 1.35, gr = g.createLinearGradient(x - R, 0, x + R, 0);
    gr.addColorStop(0, lite(c, .12)); gr.addColorStop(.35, lite(c, .22)); gr.addColorStop(1, dark(c, .42));
    g.beginPath(); g.moveTo(x - R, y - z0); g.ellipse(x, y - z0, R, R * k, 0, Math.PI, 0, true); g.lineTo(x + T, y - z1); g.lineTo(x - T, y - z1); g.closePath(); g.fillStyle = gr; g.fill();
    oval(x, y - z1, T, T * k, lite(c, .3));
  }
  function cone(a, b, r, z, h, c) {
    const [x, y] = P(a, b, 0), R = r * TW * 1.35, gr = g.createLinearGradient(x - R, 0, x + R, 0); gr.addColorStop(0, lite(c, .15)); gr.addColorStop(.4, c); gr.addColorStop(1, dark(c, .45));
    g.beginPath(); g.moveTo(x - R, y - z); g.ellipse(x, y - z, R, R * .5, 0, Math.PI, 0, true); g.lineTo(x, y - z - h); g.closePath(); g.fillStyle = gr; g.fill();
  }
  const onL = (a, b, z, w, h, c) => poly([P(a, b, z), P(a + w, b, z), P(a + w, b, z + h), P(a, b, z + h)], c); // panel on a lit wall
  const onR = (a, b, z, w, h, c) => poly([P(a, b, z), P(a, b - w, z), P(a, b - w, z + h), P(a, b, z + h)], c); // panel on a shaded wall
  const shadow = (a0, b0, a1, b1, l = .35) => poly([P(a0, b1), P(a1, b1), P(a1 + l, b1 - l * .3), P(a1 + l, b0 - l * .3), P(a1, b0)], '#1d143a40');
  const crenel = (a0, b0, a1, b1, z, c, n = 4) => { const w = (a1 - a0) / (n * 2 - 1); for (let i = 0; i < n; i++) box(a0 + i * 2 * w, b0, a0 + (i * 2 + 1) * w, b0 + w, z, z + 5, c); for (let i = 1; i < n; i++) { box(a0, b0 + i * 2 * w, a0 + w, b0 + (i * 2 + 1) * w, z, z + 5, c); box(a1 - w, b0 + i * 2 * w, a1, b0 + (i * 2 + 1) * w, z, z + 5, c); } for (let i = 0; i < n; i++) box(a0 + i * 2 * w, b1 - w, a0 + (i * 2 + 1) * w, b1, z, z + 5, c); };
  const RED = '#d8452e', SLATE = '#4f6f9c', PLASTER = '#f3dfb8', STONE = '#b9b0b3', WOOD = '#8a5638', WIN = '#5b3a4c', TEAL = '#2f8f98';
  const door = (a, b, w = .16, h = 11) => { onL(a, b, 0, w, h, '#6b3a2c'); line([P(a, b, h), P(a + w, b, h)], '#4a2620', 1.5); };
  const beams = (a0, b1, a1, b0, z) => { line([P(a0, b1, 0), P(a0, b1, z)], WOOD, 1.6); line([P(a1, b1, 0), P(a1, b1, z)], dark(WOOD), 1.8); line([P(a1, b0, 0), P(a1, b0, z)], dark(WOOD), 1.4); };

  const DRAW = {
    keep() {
      shadow(.15, .15, 1.85, 1.85, .7);
      box(.12, .12, 1.88, 1.88, 0, 26, STONE); crenel(.12, .12, 1.88, 1.88, 26, STONE, 6);
      for (const [a, z] of [[.35, 6], [.9, 14], [1.4, 5], [1.55, 17], [.5, 18]]) onL(a, 1.88, z, .14, 4, dark(STONE, .14));
      for (const [b, z] of [[1.6, 8], [1.1, 16], [.7, 6], [.4, 18]]) onR(1.88, b, z, .14, 4, dark(STONE, .42));
      drum(.2, .2, .17, 0, 42, STONE); cone(.2, .2, .22, 42, 24, RED);
      box(.55, .55, 1.45, 1.45, 26, 58, lite(STONE, .1)); crenel(.55, .55, 1.45, 1.45, 58, STONE, 4);
      hip(.68, .68, 1.32, 1.32, 60, 34, RED);
      onL(.75, 1.45, 40, .12, 10, WIN); onL(1.1, 1.45, 40, .12, 10, WIN); onR(1.45, 1.22, 40, .12, 10, WIN); onR(1.45, .9, 40, .12, 10, WIN);
      drum(1.8, .2, .17, 0, 40, STONE); cone(1.8, .2, .22, 40, 24, RED); drum(.2, 1.8, .17, 0, 40, STONE); cone(.2, 1.8, .22, 40, 24, RED);
      onL(.78, 1.88, 0, .44, 19, '#4a2620'); for (let i = 1; i < 4; i++) line([P(.78 + i * .11, 1.88, 0), P(.78 + i * .11, 1.88, 18)], '#7a4a34', 1.2); line([P(.78, 1.88, 0), P(.78, 1.88, 19), P(1.22, 1.88, 19), P(1.22, 1.88, 0)], lite(STONE, .4), 2);
      onL(.3, 1.88, 9, .2, 15, RED); onL(1.5, 1.88, 9, .2, 15, RED);
      drum(1.8, 1.8, .18, 0, 44, STONE); cone(1.8, 1.8, .23, 44, 26, RED); const [x, y] = P(1.8, 1.8, 26); poly([[x - 5, y - 1], [x - 1, y + 1], [x - 1, y + 9], [x - 5, y + 7]], WIN);
    },
    house1() {
      shadow(.2, .24, .84, .8); box(.18, .24, .82, .8, 0, 16, PLASTER); beams(.18, .8, .82, .24, 16); door(.3, .8); onL(.58, .8, 5, .15, 7, WIN); onR(.82, .62, 5, .16, 7, WIN);
      roof(.18, .24, .82, .8, 16, 17, '#d98a3c'); box(.3, .36, .4, .46, 26, 38, '#a55a48');
    },
    house2() {
      shadow(.12, .16, .88, .86, .45); box(.14, .18, .86, .84, 0, 12, STONE); box(.12, .16, .88, .86, 12, 28, PLASTER); line([P(.12, .86, 12), P(.88, .86, 12), P(.88, .16, 12)], WOOD, 2); line([P(.12, .86, 28), P(.12, .86, 12), P(.32, .86, 28)], WOOD, 1.4); line([P(.88, .86, 28), P(.88, .86, 12), P(.68, .86, 28)], WOOD, 1.4);
      door(.42, .84, .17, 10); for (const a of [.24, .46, .66]) onL(a, .86, 16, .12, 7, WIN); onR(.88, .7, 16, .13, 7, WIN); onR(.88, .4, 16, .13, 7, WIN);
      roof(.12, .16, .88, .86, 28, 20, RED); box(.24, .3, .36, .42, 38, 54, '#a55a48');
    },
    house3() {
      shadow(.06, .08, .94, .94, .6); box(.08, .1, .92, .92, 0, 36, '#f7e8c9'); line([P(.08, .92, 13), P(.92, .92, 13), P(.92, .1, 13)], '#cf9d6a', 2); line([P(.08, .92, 25), P(.92, .92, 25), P(.92, .1, 25)], '#cf9d6a', 1.6);
      door(.42, .92, .18, 11); for (const z of [16, 28]) { for (const a of [.18, .44, .7]) onL(a, .92, z, .12, 6, WIN); for (const b of [.8, .52, .28]) onR(.92, b, z, .12, 6, WIN); } onL(.18, .92, 4, .14, 6, WIN); onL(.7, .92, 4, .14, 6, WIN);
      roof(.08, .1, .92, .92, 36, 22, '#c23a3a'); box(.16, .28, .28, .4, 46, 66, '#a55a48');
      drum(.86, .86, .11, 0, 46, '#f7e8c9'); cone(.86, .86, .15, 46, 22, SLATE);
    },
    farm() {
      poly([P(.06, .06), P(1.94, .06), P(1.94, 1.94), P(.06, 1.94)], '#b98348');
      for (let i = 0; i < 9; i++) { const b = .16 + i * .2; line([P(.1, b), P(1.9, b)], '#9c6838', 2); for (let a = (b < 1 ? 1.05 : .15); a < 1.9; a += .13) { const [x, y] = P(a, b); line([[x, y], [x - .8, y - 6]], '#d8a72f', 1.6); oval(x - .8, y - 7, 1.7, 2.6, i % 3 ? '#f4cf55' : '#ffe07a'); } }
      shadow(.14, .16, .86, .84, .4); box(.14, .16, .86, .84, 0, 20, '#b5432f'); onL(.36, .84, 0, .28, 14, '#f3dfb8'); line([P(.36, .84, 0), P(.64, .84, 14)], '#b5432f', 1.6); line([P(.64, .84, 0), P(.36, .84, 14)], '#b5432f', 1.6); roof(.14, .16, .86, .84, 20, 20, '#8d6a5c');
      for (const [a, b] of [[.05, 1.95], [.5, 1.95], [1, 1.95], [1.5, 1.95], [1.95, 1.95], [1.95, 1.5], [1.95, 1], [1.95, .5]]) line([P(a, b), P(a, b, 8)], WOOD, 2); line([P(.05, 1.95, 6), P(1.95, 1.95, 6), P(1.95, .1, 6)], WOOD, 1.4);
    },
    lumber() {
      shadow(.2, .14, .8, .6); box(.16, .14, .78, .58, 0, 15, '#a87048'); for (const z of [4, 8, 12]) line([P(.16, .58, z), P(.78, .58, z), P(.78, .14, z)], '#7d4c30', 1); onL(.36, .58, 0, .22, 11, '#4a2620'); roof(.16, .14, .78, .58, 15, 14, '#5f7f4a');
      for (const [a, b, z] of [[.3, .84, 0], [.3, .72, 0], [.3, .78, 5]]) { line([P(a, b, z + 3), P(a + .5, b, z + 3)], '#9b6240', 6); const [x, y] = P(a + .5, b, z + 3); oval(x, y, 3, 3, '#ecc890'); oval(x, y, 1.3, 1.3, '#b98348'); }
    },
    quarry() {
      poly([P(.08, .08), P(.92, .08), P(.92, .92), P(.08, .92)], '#a79b98'); shadow(.1, .1, .5, .5); box(.12, .12, .5, .5, 0, 14, '#c9c0c0'); box(.56, .16, .82, .4, 0, 8, '#bdb3b5'); box(.16, .58, .4, .8, 0, 7, '#d3cbca'); box(.55, .6, .78, .82, 0, 6, '#c9c0c0');
      line([P(.5, .5), P(.42, .42, 40)], WOOD, 3); line([P(.42, .42, 40), P(.68, .7, 34)], WOOD, 2.4); line([P(.68, .7, 34), P(.68, .7, 14)], '#5b4a50', 1); box(.62, .64, .74, .76, 8, 14, '#e2dbd8'); line([P(.42, .42, 40), P(.2, .5, 2)], '#5b4a50', 1);
    },
    well() {
      drum(.5, .52, .24, 0, 9, STONE); const [x, y] = P(.5, .52, 9); oval(x, y, 7.6, 3.8, '#2b6f86'); oval(x - 2, y - .6, 3, 1.2, '#8fd3dc');
      line([P(.28, .52, 6), P(.28, .52, 26)], WOOD, 2.6); line([P(.74, .52, 6), P(.74, .52, 26)], dark(WOOD), 2.6); line([P(.5, .52, 24), P(.5, .52, 14)], '#5b4a50', 1); roof(.24, .32, .78, .72, 25, 11, TEAL, .04);
    },
    market() {
      poly([P(.04, .04), P(.96, .04), P(.96, .96), P(.04, .96)], '#d9bf98');
      const stall = (a, b, c) => { shadow(a, b, a + .4, b + .32, .15); box(a, b, a + .4, b + .32, 0, 8, '#a87048', '#e8cb93'); for (let i = 0; i < 4; i++) oval(...P(a + .07 + i * .09, b + .2, 10), 2.3, 2.1, ['#e2452f', '#f4cf55', '#8ccf5a', '#e88a3c'][i]); for (const [p, q] of [[a, b + .32], [a + .4, b + .32], [a + .4, b]]) line([P(p, q, 0), P(p, q, 20)], WOOD, 1.6); for (let i = 0; i < 5; i++) poly([P(a - .04 + i * .096, b - .02, 27), P(a - .04 + (i + 1) * .096, b - .02, 27), P(a - .04 + (i + 1) * .096, b + .38, 18), P(a - .04 + i * .096, b + .38, 18)], i % 2 ? '#fbefdc' : c); };
      stall(.1, .1, TEAL); stall(.5, .16, RED); stall(.16, .56, RED); stall(.56, .6, TEAL);
    },
    barracks() {
      poly([P(.05, .05), P(1.95, .05), P(1.95, 1.95), P(.05, 1.95)], '#cda878'); shadow(.15, .15, 1.8, .95, .6); box(.15, .15, 1.8, .95, 0, 24, STONE); door(.85, .95, .28, 17); for (const a of [.35, .6, 1.25, 1.5]) onL(a, .95, 10, .1, 8, WIN); onR(1.8, .66, 10, .14, 8, WIN); roof(.15, .15, 1.8, .95, 24, 24, SLATE);
      for (const a of [.4, 1.45]) { line([P(a, 1.12), P(a, 1.12, 34)], WOOD, 2); const [x, y] = P(a, 1.12, 34); poly([[x, y], [x + 13, y + 4], [x, y + 10]], RED); }
      for (const [a, b] of [[.45, 1.55], [.95, 1.65]]) { line([P(a, b), P(a, b, 18)], WOOD, 3); line([P(a - .1, b + .1, 13), P(a + .1, b - .1, 13)], WOOD, 2.4); oval(...P(a, b, 21), 3.4, 3.6, '#e8cb93'); }
      const [x, y] = P(1.5, 1.6, 0); line([[x - 9, y], [x - 9, y - 13]], WOOD, 2); line([[x + 9, y], [x + 9, y - 13]], WOOD, 2); line([[x - 10, y - 11], [x + 10, y - 11]], WOOD, 2); for (const i of [-5, 0, 5]) line([[x + i, y], [x + i, y - 18]], '#e6e2ea', 1.5);
    },
    tower(lv, c) { const h = 30 + lv * 8; if (lv > 2) { box(.12, .12, .88, .88, 0, 7, dark(STONE, .1)); } shadow(.24, .24, .76, .76, .55); drum(.5, .5, .32, 0, 8, STONE, .29); drum(.5, .5, .27, 6, h, STONE, .23); for (const [x, y] of [[-6, 12], [3, 20], [-3, 27], [5, 10]]) { const [p, q] = P(.5, .5, y); poly([[p + x, q], [p + x + 4, q], [p + x + 4, q + 2.4], [p + x, q + 2.4]], '#7f748a66'); } for (let i = 1; i < lv; i++) { const [x, y] = P(.5, .5, 8 + i * 9), R = 11.2; g.beginPath(); g.ellipse(x, y, R, R * .5, 0, Math.PI, 0, true); g.strokeStyle = '#ffd46b'; g.lineWidth = 2.4; g.stroke(); } drum(.5, .5, .31, h, h + 7, lite(STONE, .1)); if (lv > 3) { const [x, y] = P(.5, .5, h + 7); g.beginPath(); g.ellipse(x, y + 1, 13.6, 6.8, 0, Math.PI, 0, true); g.strokeStyle = '#ffd46b'; g.lineWidth = 3.4; g.stroke(); for (const a of [.24, .7]) onL(a - .02, .86, h - 22, .12, 15, '#6b2f86'); } return h + 7; },
    arrow(lv) { const h = DRAW.tower(lv); for (const [a, b] of [[.28, .5], [.5, .78], [.76, .5]]) line([P(a, b, h), P(a, b, h + 9)], WOOD, 2); cone(.5, .5, .37, h + 8, 21, lv > 3 ? '#7a3a9c' : RED); if (lv > 1) { const [a, b] = P(.5, .5, h + 28); line([[a, b + 2], [a, b - 10]], WOOD, 1.6); poly([[a, b - 10], [a + 9, b - 7], [a, b - 4]], '#ffd46b'); } const [x, y] = P(.5, .5, h - 12); poly([[x - 1.6, y - 6], [x + 1.6, y - 6], [x + 1.6, y + 4], [x - 1.6, y + 4]], WIN); },
    cannon(lv) { const h = DRAW.tower(lv), [x, y] = P(.5, .5, h); for (let i = 0; i < 8; i++) { const t = i / 8 * 6.28 + .4, X = x + Math.cos(t) * 11.5, Y = y + Math.sin(t) * 5.6; poly([[X - 2.4, Y - 5], [X + 2.4, Y - 5], [X + 2.4, Y + 1], [X - 2.4, Y + 1]], Math.cos(t) > .2 ? dark(STONE, .3) : lite(STONE, .25)); } if (lv > 2) { line([[x + 9, y - 6], [x - 1, y - 11]], '#3b3442', 7); oval(x - 2.4, y - 11.6, 2, 3, '#17121c'); } line([[x + 3, y - 4], [x - 9, y - 8]], lv > 3 ? '#8a6a2c' : '#3b3442', 7 + lv * .6); line([[x + 1, y - 6.5], [x - 8, y - 9.6]], '#7a7288', 1.8); oval(x - 10.4, y - 8.6, 2.2, 3.4, '#17121c'); },
    frost(lv) { const h = DRAW.tower(lv), [x, y] = P(.5, .5, h); for (const [d, s] of [[-7, .55], [7, .6], [0, 1]]) { const H = (20 + lv * 5) * s, W = (5 + lv * .7) * s + 1.5; poly([[x + d - W, y - H * .4], [x + d, y + 2], [x + d, y - H]], '#b9f2f5'); poly([[x + d + W, y - H * .4], [x + d, y + 2], [x + d, y - H]], '#4fb6cc'); } },
    wall() { shadow(.08, .3, .92, .7, .2); box(.06, .06, .94, .94, 0, 17, STONE); onL(.14, .94, 3, .2, 4, dark(STONE, .13)); onL(.5, .94, 8, .22, 4, dark(STONE, .13)); onR(.94, .8, 4, .2, 4, dark(STONE, .4)); onR(.94, .4, 9, .2, 4, dark(STONE, .4)); crenel(.06, .06, .94, .94, 17, STONE, 3); },
    // v 0: people pass along b (wall runs along a). v 1: the other way round
    gate(v) {
      const f = (a0, b0, a1, b1, ...r) => v ? box(b0, a0, b1, a1, ...r) : box(a0, b0, a1, b1, ...r); shadow(.08, .3, .92, .7, .3);
      poly([P(.06, .06), P(.94, .06), P(.94, .94), P(.06, .94)], '#dfc08d');
      f(.04, .08, .26, .92, 0, 24, STONE); f(.74, .08, .96, .92, 0, 24, STONE); f(.02, .06, .98, .94, 21, 31, lite(STONE, .08));
      const door = (a, w) => v ? onR(.94, a + w, 13, w, 8, '#6b3a2c') : onL(a, .94, 13, w, 8, '#6b3a2c'); door(.27, .46);
      for (let i = 0; i < 5; i++) { const a = .31 + i * .095, q = z => v ? P(.94, a, z) : P(a, .94, z); line([q(20), q(9)], '#4a2620', 1.8); }
      crenel(.02, .06, .98, .94, 31, STONE, 3);
      const q = (a, z) => v ? P(.95, a, z) : P(a, .95, z); poly([q(.42, 30), q(.58, 30), q(.58, 21), q(.5, 18), q(.42, 21)], RED);
    },
    tree(v) {
      const [x, y] = P(.5, .5), tall = [0, 5, -4, 3][v]; oval(x + 7, y + 1, 13, 5, '#1d143a38'); line([[x, y], [x, y - 9]], '#7a4a34', 4);
      if (v === 3) { for (const [dx, dy, r] of [[-6, -17, 9], [7, -16, 8.5], [0, -26, 10]]) oval(x + dx, y + dy, r, r * .92, '#3f8a45'); for (const [dx, dy, r] of [[-8, -20, 6], [5, -19, 4.5], [-2, -30, 6.5]]) oval(x + dx, y + dy, r, r * .85, '#6fb554'); return; }
      for (let i = 0; i < 3; i++) { const Y = y - 6 - i * 10 - (i ? tall * .4 : 0), W = 14.5 - i * 3.6, H = 19 + tall * .3; g.beginPath(); g.moveTo(x - W, Y); g.quadraticCurveTo(x, Y + 6, x + W, Y); g.lineTo(x, Y - H); g.closePath(); g.fillStyle = ['#2c7247', '#34804a', '#3f8f50'][i]; g.fill(); g.beginPath(); g.moveTo(x - W, Y); g.quadraticCurveTo(x - W * .4, Y + 3.5, x - W * .15, Y + 2.6); g.lineTo(x, Y - H); g.closePath(); g.fillStyle = ['#469254', '#55a35a', '#6fb861'][i]; g.fill(); }
    },
    rock(v) { const [x, y] = P(.5, .5), h = [22, 29, 17][v]; oval(x + 6, y + 2, 20, 8, '#1d143a38'); const L = [[x - 19, y + 1], [x - 13, y - h * .6], [x - 3, y - h], [x + 1, y + 8], [x - 8, y + 6]], R = [[x - 3, y - h], [x + 9, y - h * .72], [x + 18, y - 1], [x + 9, y + 6], [x + 1, y + 8]]; poly(L, '#c6bcc2'); poly(R, '#8a7f93'); poly([[x - 13, y - h * .6], [x - 3, y - h], [x - 5, y - h * .42]], '#e4dcda'); poly([[x - 3, y - h], [x + 9, y - h * .72], [x + 2, y - h * .5]], '#a99fad'); },
    road() { const p = [P(.02, .02), P(.98, .02), P(.98, .98), P(.02, .98)]; poly(p, '#dcbc8a'); for (const [a, b] of [[.25, .3], [.6, .25], [.4, .65], [.75, .7]]) oval(...P(a, b), 4.2, 2, '#c49d6b'); },
  };
  const cache = new Map();
  // Returns {c, ox, oy}: a canvas and where the tile's top corner sits in it
  function sprite(kind, v = 0) {
    const key = kind + v; if (cache.has(key)) return cache.get(key);
    const big = ['keep', 'farm', 'barracks'].includes(kind) ? 2 : 1, up = kind === 'keep' ? 110 : 104, w = big * 64 + 60, h = big * 32 + up + 14, c = document.createElement('canvas');
    c.width = w * SS; c.height = h * SS; g = c.getContext('2d'); g.scale(SS, SS); g.translate(w / 2, up);
    DRAW[kind](v); const out = { c, ox: w / 2, oy: up, w, h }; cache.set(key, out); return out;
  }
  const forBuilding = b => b.type === 'house' ? sprite('house' + b.level) : sprite(b.type, Sim.TOWERS.includes(b.type) ? b.level : 0);

  // ---- Characters, drawn live. x, y is the ground point ----------------------
  function person(ctx, u, x, y, t) {
    g = ctx; const k = u.type, walk = u.mv ? Math.sin(t * 11 + u.id) : 0, hop = u.mv ? Math.abs(Math.sin(t * 11 + u.id)) * 1.6 : Math.sin(t * 2 + u.id) * .3, hit = u.flash > 0;
    const hitArm = u.swingT > 0 ? u.swingT : 0;
    g.save(); g.translate(x, y); g.scale(u.face || u.dir || 1, 1);
    const C = c => hit ? '#fff' : c;
    if (k === 'wolf') {
      oval(0, 0, 10, 4, '#1d143a45'); g.translate(0, -hop); for (const [a, s] of [[-6, 1], [-3, -1], [4, -1], [7, 1]]) line([[a, -6], [a + walk * 3 * s, 0]], C('#3c2b50'), 2.2); oval(0, -8, 9.5, 4.8, C('#5a4274')); oval(9, -11, 4.6, 3.8, C('#6d5288')); poly([[11, -11], [16, -9], [11, -8]], C('#6d5288')); poly([[6, -14], [8, -18], [10, -13]], C('#5a4274')); line([[-9, -9], [-15, -13]], C('#5a4274'), 3); for (const a of [-5, -1, 3]) poly([[a - 2, -11], [a, -17], [a + 2, -11]], C('#5fae57')); oval(10.6, -12, 1, 1, '#ffe46b');
    } else if (k === 'ram') {
      oval(0, 1, 18, 7, '#1d143a45'); for (const a of [-10, 10]) { oval(a, -4, 5.5, 5.5, C('#4a2c26')); oval(a, -4, 2, 2, '#b98348'); } const push = hitArm * 20; line([[-15 + push, -11], [17 + push, -11]], C('#6f4a34'), 9); oval(18 + push, -11, 4, 5.4, C('#8d87a0')); poly([[-15, -15], [12, -15], [6, -27], [-9, -27]], C('#3f7a49')); poly([[-15, -15], [-2, -15], [-4, -27], [-9, -27]], C('#5c9c55')); for (const a of [-10, -3, 4]) poly([[a, -25], [a + 2, -32], [a + 4, -25]], C('#8a5a9c'));
    } else {
      const S = { grunt: 1, torch: 1, shaman: 1.05, brute: 1.6, boss: 2.5, footman: 1.05, archer: 1, knight: 1.1, villager: .82 }[k], foe = ['grunt', 'torch', 'shaman', 'brute', 'boss'].includes(k);
      oval(0, 0, 7 * S * (k === 'knight' ? 1.5 : 1), 3 * S, '#1d143a50'); g.scale(S, S);
      if (k === 'knight') { for (const [a, s] of [[-7, 1], [-4, -1], [5, -1], [8, 1]]) line([[a, -6], [a + walk * 3 * s, 0]], C('#e7ddd2'), 2.4); oval(0, -8, 10, 5, C('#f6efe4')); line([[8, -9], [12, -16]], C('#f6efe4'), 5); oval(14, -17, 4, 2.6, C('#f6efe4')); poly([[-7, -12], [5, -12], [6, -4], [-8, -4]], C(RED)); g.translate(-1, -9); }
      g.translate(0, -hop); const body = { grunt: '#7d4a92', torch: '#a0476f', shaman: '#3d8f8a', brute: '#5c3d80', boss: '#48246a', footman: RED, archer: '#3f8a55', knight: '#8f98b8', villager: ['#4f86b0', '#d08a3c', '#8a5a9c', '#c4574a', '#5f9a52'][u.id % 5] }[k], skin = foe ? '#8fbf5a' : '#f2c79a';
      if (k !== 'knight') { line([[-2.4, -5], [-2.4 + walk * 2, 0]], C(foe ? '#4a2c5a' : '#5b3a30'), 2.8); line([[2.4, -5], [2.4 - walk * 2, 0]], C(foe ? '#4a2c5a' : '#5b3a30'), 2.8); }
      g.beginPath(); g.moveTo(-4.6, -4); g.quadraticCurveTo(-5, -13, 0, -13.4); g.quadraticCurveTo(5, -13, 4.6, -4); g.closePath(); g.fillStyle = C(body); g.fill(); poly([[1.4, -13], [4.4, -10], [4.6, -4], [1.4, -4]], '#1d143a2e');
      oval(.6, -16, 4, 4, C(skin));
      if (foe) { poly([[-2.6, -17], [-8, -20], [-3, -14.6]], C(skin)); oval(2.6, -16.4, .9, 1.1, k === 'boss' ? '#ff5a3c' : '#2a1428'); for (const a of k === 'brute' || k === 'boss' ? [-3, 0, 3] : [-2, 1.6]) poly([[a - 1.4, -19], [a, k === 'boss' ? -27 : -24], [a + 1.6, -19.2]], C(k === 'boss' ? '#e2452f' : '#4b7d3d')); } else oval(2.8, -16.2, .7, .9, '#2a1428');
      const w = hitArm ? 6 : 0;
      if (k === 'footman') { g.beginPath(); g.arc(.4, -17, 4.4, Math.PI, 0); g.fillStyle = C('#dfe3ee'); g.fill(); line([[5, -9], [9 + w, -19 + w]], C('#eef1f8'), 2); oval(-3.4, -8.4, 3.6, 4.6, C('#ffd46b')); oval(-3.4, -8.4, 2.2, 3, C(RED)); }
      if (k === 'archer') { poly([[-4, -16], [.6, -22.4], [4.6, -16.4]], C('#2f6e44')); g.beginPath(); g.arc(4, -9, 6, -1.3, 1.3); g.strokeStyle = C('#8a5638'); g.lineWidth = 1.8; g.stroke(); line([[5.5, -14.8], [5.5, -3.2]], '#fbefdc', .7); }
      if (k === 'knight') { g.beginPath(); g.arc(.4, -17, 4.8, Math.PI, 0); g.lineTo(5, -14); g.lineTo(-4, -14); g.fillStyle = C('#cfd5e6'); g.fill(); line([[1, -15.4], [5, -15.4]], '#2a1428', 1.2); line([[-1, -21], [-6, -24]], C(RED), 3); line([[2, -8], [20 + w, -12]], C('#c79a62'), 2); poly([[20 + w, -14], [26 + w, -13], [20 + w, -10]], '#eef1f8'); }
      if (k === 'grunt') line([[5, -8], [8 + w, -18 + w * 1.5]], C('#6f4a34'), 3);
      if (k === 'torch') { line([[4, -8], [8 + w, -17 + w]], C('#6f4a34'), 2); const f = Math.sin(t * 20 + u.id) * 1; poly([[5 + w, -18 + w], [8.5 + w + f, -27 + w], [11 + w, -18 + w]], '#ff8a2b'); poly([[6.6 + w, -18 + w], [8.4 + w, -23 + w], [9.8 + w, -18 + w]], '#ffe46b'); }
      if (k === 'shaman') { line([[6, 0], [7, -22]], C('#6f4a34'), 1.8); oval(7, -24, 3, 3, '#a8ff8a'); }
      if (k === 'brute' || k === 'boss') { line([[4, -9], [10 + w * .8, -18 + w * 1.6]], C('#6f4a34'), 4); oval(11 + w * .8, -20 + w * 1.6, 3.6, 3.6, C('#8d87a0')); poly([[-5.4, -10], [-6.6, -14.6], [0, -13]], C('#8d87a0')); }
      if (k === 'villager' && u.id % 3 === 0) { poly([[-4, -17], [.6, -21.6], [5, -17]], '#e8cb93'); } if (k === 'villager' && u.id % 4 === 1) box(-.14, -.02, .02, .14, 7, 13, '#a87048');
    }
    g.restore();
  }
  // Painted ground, drawn once into a large canvas
  function ground(S, scale) {
    const N = Sim.N, c = document.createElement('canvas'), W = N * 64 + 80, H = N * 32 + 110; c.width = W * scale; c.height = H * scale; g = c.getContext('2d'); g.scale(scale, scale); g.translate(W / 2, 30);
    let s = S.seed * 7 + 3; const r = () => (s = (s * 16807 + 11) % 2147483647, (s < 0 ? s + 2147483647 : s) / 2147483647);
    // Cliff edge under the board
    poly([P(0, N), P(N, N), P(N, N, -34), P(0, N, -34)], '#a9714c'); poly([P(N, N), P(N, 0), P(N, 0, -34), P(N, N, -34)], '#744666'); for (let i = 0; i < N; i++) { const h = 5 + r() * 9; poly([P(i, N), P(i + 1, N), P(i + 1, N, -h), P(i, N, -h * .7)], '#6fae4c'); poly([P(N, i), P(N, i + 1), P(N, i + 1, -h), P(N, i, -h * .7)], '#4a8450'); }
    const at = (x, y) => Sim.inside(x, y) ? S.tiles[Sim.I(x, y)] : -1, wet = t => t === Sim.WATER || t === Sim.BRIDGE;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = (Math.sin(x * .6 + S.seed) + Math.sin(y * .5 + x * .25)) * .25 + .5; poly([P(x - .01, y - .01), P(x + 1.01, y - .01), P(x + 1.01, y + 1.01), P(x - .01, y + 1.01)], mix('#86c457', '#a3d467', Math.max(0, Math.min(1, n + r() * .12)))); }
    for (let i = 0; i < 700; i++) { const x = r() * N, y = r() * N; if (at(x | 0, y | 0) !== Sim.GRASS && at(x | 0, y | 0) !== Sim.TREE) continue; const [a, b] = P(x, y); if (r() < .72) { line([[a - 2, b], [a - 3, b - 4]], '#6aa945', 1.2); line([[a, b], [a, b - 5]], '#6aa945', 1.2); line([[a + 2, b], [a + 3, b - 4]], '#6aa945', 1.2); } else { oval(a, b, 1.5, 1.2, ['#fff6e0', '#ffd46b', '#f59ab0'][i % 3]); oval(a + 5, b + 2, 1.3, 1, ['#fff6e0', '#ffd46b', '#f59ab0'][i % 3]); } }
    const rim = (grow, col) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (wet(at(x, y))) { const [a, b] = P(x + .5, y + .5); g.save(); g.beginPath(); g.moveTo(...P(0, 0)); g.lineTo(...P(N, 0)); g.lineTo(...P(N, N)); g.lineTo(...P(0, N)); g.clip(); oval(a, b, 28 + grow, 14 + grow * .5, col); for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if (wet(at(x + dx, y + dy))) line([[a, b], P(x + .5 + dx, y + .5 + dy)], col, 24 + grow * 1.1); g.restore(); } };
    rim(9, '#e6cf98'); rim(3, '#57bcc4'); rim(-5, '#3a9fb3');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = at(x, y); if (t === Sim.ROCK) { oval(...P(x + .5, y + .5), 26, 12, '#a7b06a'); }
      if (t === Sim.BRIDGE) { box(x + .02, y + .02, x + .98, y + .98, -3, 4, '#9b6240', '#c99763'); const along = S.road[Sim.I(x, y)] && (at(x - 1, y) === Sim.BRIDGE || at(x + 1, y) === Sim.BRIDGE || !wet(at(x - 1, y))); for (let i = 1; i < 5; i++) along ? line([P(x + i / 5, y + .02, 4), P(x + i / 5, y + .98, 4)], '#8a5638', 1.2) : line([P(x + .02, y + i / 5, 4), P(x + .98, y + i / 5, 4)], '#8a5638', 1.2); }
    }
    return { c, ox: W / 2, oy: 30, w: W, h: H };
  }
  return { TW, TH, SS, P, sprite, forBuilding, person, ground, setCtx: c => { g = c; }, poly, line, oval, box };
})();
