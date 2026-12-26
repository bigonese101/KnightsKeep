// Knight's Keep simulation: all game rules, no drawing. Runs in the page and in Node tests.
const Sim = (() => {
  const N = 34, GRASS = 0, WATER = 1, ROCK = 2, TREE = 3, BRIDGE = 4;
  const DT = 0.05, LAST_NIGHT = 12;

  // ---- Balance tables -------------------------------------------------------
  const B = {
    keep:     { name: 'Keep', size: 2, hp: 1400, range: 4.6, dmg: 9, rate: 1, food: 12, pop: 8 },
    road:     { name: 'Road', cost: { gold: 1 }, size: 1, desc: 'Links buildings to the Keep. Raiders like roads too, and will follow them in.' },
    house:    { name: 'Cottage', cost: { gold: 20, wood: 15 }, size: 1, hp: 130, pops: [4, 8, 14], desc: 'Citizens pay tax and fill jobs. Grows with a well nearby, then a market.' },
    farm:     { name: 'Farm', cost: { gold: 20, wood: 20 }, size: 2, hp: 140, jobs: 2, food: 12, desc: 'Feeds 12 people. Your town stops growing when food runs out.' },
    lumber:   { name: 'Lumber camp', cost: { gold: 25, wood: 10 }, size: 1, hp: 150, jobs: 2, reach: 2, desc: 'Cuts wood. Place it beside trees: more trees in reach, more wood.' },
    quarry:   { name: 'Quarry', cost: { gold: 35, wood: 15 }, size: 1, hp: 180, jobs: 3, reach: 2, desc: 'Cuts stone. Place it beside rocks: more rock in reach, more stone.' },
    well:     { name: 'Well', cost: { gold: 25, wood: 10 }, size: 1, hp: 120, reach: 4, desc: 'Lets cottages in reach grow into townhouses.' },
    market:   { name: 'Market', cost: { gold: 60, wood: 40 }, size: 1, hp: 160, jobs: 2, reach: 5, desc: 'Homes in reach pay 40% more tax, and townhouses can grow into manors. Also trades wood and stone.' },
    barracks: { name: 'Barracks', cost: { gold: 70, wood: 50 }, size: 2, hp: 320, jobs: 1, desc: 'Turns citizens into soldiers you command.' },
    arrow:    { name: 'Arrow tower', cost: { gold: 45, wood: 30 }, size: 1, hp: 260, jobs: 1, range: 4.6, dmg: 10, rate: 0.8, desc: 'Quick shots at one raider. Weak against armour.' },
    cannon:   { name: 'Cannon tower', cost: { gold: 85, wood: 20, stone: 40 }, size: 1, hp: 320, jobs: 2, range: 4.4, dmg: 30, rate: 2.1, splash: 1.25, desc: 'Slow blast that hits a whole group and cracks armour.' },
    frost:    { name: 'Frost spire', cost: { gold: 90, stone: 35 }, size: 1, hp: 240, jobs: 1, range: 4, dmg: 7, rate: 1.1, slow: 2.2, splash: 0.9, desc: 'Slows raiders to half speed so other towers get more shots.' },
    wall:     { name: 'Wall', cost: { stone: 4 }, size: 1, hp: 380, desc: 'Bends the raiders’ route. Nobody walks through it, so add a gateway for your own people.' },
    gate:     { name: 'Gateway', cost: { wood: 10, stone: 6 }, size: 1, hp: 460, desc: 'Lets townsfolk and soldiers through and keeps raiders out until they break it. Place it on a wall or a road.' },
  };
  const BUILD = ['road', 'house', 'farm', 'lumber', 'quarry', 'well', 'market', 'barracks', 'arrow', 'cannon', 'frost', 'wall', 'gate'];
  const BARS = ['wall', 'gate'], MAX_TOWER = 4;
  const TOWERS = ['arrow', 'cannon', 'frost'];
  const U = {
    footman: { name: 'Footman', cost: { gold: 30 }, hp: 120, dmg: 10, rate: 1, range: 0.95, speed: 1.5, train: 6, desc: 'Sturdy. Holds the line.' },
    archer:  { name: 'Archer', cost: { gold: 35, wood: 10 }, hp: 65, dmg: 9, rate: 1.1, range: 3.7, speed: 1.6, train: 7, desc: 'Shoots from range. Keep behind footmen.' },
    knight:  { name: 'Knight', cost: { gold: 75, stone: 15 }, hp: 240, dmg: 22, rate: 1, range: 1.05, speed: 2.5, train: 11, level: 2, desc: 'Fast and heavy. Needs a level 2 barracks.' },
  };
  const E = {
    grunt:   { name: 'Bramblekin', plural: 'Bramblekin', hp: 42, dmg: 7, rate: 1, speed: 1.05, gold: 4, desc: 'Marches on the Keep.' },
    wolf:    { name: 'Thornwolf', plural: 'Thornwolves', hp: 28, dmg: 6, rate: 0.7, speed: 2.1, gold: 4, desc: 'Very fast.' },
    torch:   { name: 'Torcher', plural: 'Torchers', hp: 52, dmg: 6, rate: 1, speed: 1.2, gold: 6, bdmg: 16, homes: true, desc: 'Burns two homes, then turns on the Keep.' },
    brute:   { name: 'Brute', plural: 'Brutes', hp: 210, dmg: 22, rate: 1.4, speed: 0.75, gold: 12, armor: 3, desc: 'Tough and armoured.' },
    shaman:  { name: 'Hexer', plural: 'Hexers', hp: 85, dmg: 5, rate: 1.2, speed: 0.95, gold: 10, heal: 9, desc: 'Heals raiders around it.' },
    ram:     { name: 'Root ram', plural: 'Root rams', hp: 340, dmg: 10, rate: 1.8, speed: 0.62, gold: 18, armor: 6, bdmg: 60, ram: true, desc: 'Smashes buildings. Arrows barely scratch it.' },
    boss:    { name: 'The Briar King', plural: 'Briar Kings', hp: 1500, dmg: 42, rate: 1.5, speed: 0.6, gold: 120, armor: 4, bdmg: 60, desc: 'The lord of the wood himself.' },
  };
  const WAVES = [null,
    { grunt: 6 }, { grunt: 10 }, { grunt: 9, wolf: 5 }, { grunt: 12, torch: 4 },
    { grunt: 12, wolf: 9, brute: 2 }, { grunt: 14, torch: 6, brute: 3, shaman: 1 },
    { grunt: 16, wolf: 12, ram: 2, shaman: 2 }, { grunt: 14, brute: 6, torch: 8, shaman: 2 },
    { wolf: 26, brute: 5, ram: 3 }, { grunt: 24, torch: 10, brute: 7, shaman: 4 },
    { grunt: 22, wolf: 18, brute: 8, ram: 5, shaman: 4 }, { boss: 1, grunt: 26, brute: 9, torch: 10, ram: 4, shaman: 5 }];
  const DIFF = {
    easy:   { name: 'Gentle', hp: 0.64, count: 0.8, start: 1.4, income: 1.15 },
    normal: { name: 'Fair', hp: 1, count: 1, start: 1, income: 1 },
    hard:   { name: 'Brutal', hp: 1.3, count: 1.2, start: 0.9, income: 0.95 },
  };
  const dayLength = d => d === 1 ? 110 : 65;

  // ---- Helpers --------------------------------------------------------------
  const I = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const D8 = [...D4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const hyp = Math.hypot;
  function rnd(S) { // mulberry32, with its state kept in the save
    S.rng = (S.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rng ^ S.rng >>> 15, 1 | S.rng);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  class Heap {
    constructor() { this.a = []; }
    push(k, v) {
      const a = this.a; let i = a.length; a.push([k, v]);
      while (i) { const p = i - 1 >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    }
    pop() {
      const a = this.a, top = a[0], end = a.pop();
      if (a.length) {
        a[0] = end; let i = 0;
        for (;;) {
          let c = 2 * i + 1; if (c >= a.length) break;
          if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
          if (a[i][0] <= a[c][0]) break;
          [a[c], a[i]] = [a[i], a[c]]; i = c;
        }
      }
      return top;
    }
    get size() { return this.a.length; }
  }
  // Dijkstra outward from sources. cost(cell) is the price of entering a cell, Infinity if closed.
  function spread(sources, cost) {
    const dist = new Array(N * N).fill(Infinity), next = new Array(N * N).fill(-1), h = new Heap();
    for (const s of sources) { dist[s] = 0; h.push(0, s); }
    while (h.size) {
      const [d, c] = h.pop(); if (d > dist[c]) continue;
      const x = c % N, y = c / N | 0, here = cost(c);
      for (let k = 0; k < 8; k++) {
        const [dx, dy] = D8[k], nx = x + dx, ny = y + dy; if (!inside(nx, ny)) continue;
        const n = I(nx, ny); if (cost(n) === Infinity) continue;
        // Diagonals only through open ground, so nobody slips between two walls.
        if (k > 3 && (cost(I(x, ny)) > 5 || cost(I(nx, y)) > 5 || here > 5 || cost(n) > 5)) continue;
        const nd = d + (k > 3 ? 1.414 : 1) * (sources.includes(c) ? 1 : here);
        if (nd < dist[n] - 1e-9) { dist[n] = nd; next[n] = c; h.push(nd, n); }
      }
    }
    return { dist, next };
  }

  // ---- Map ------------------------------------------------------------------
  function makeMap(S) {
    const c = N / 2 - 1, r = () => rnd(S);
    const tiles = new Array(N * N).fill(GRASS), road = new Array(N * N).fill(0);
    const ph = r() * 6, amp = 1 + r() * 1.3, rx = 7 + r() * 1.5;
    const set = (x, y, t) => { x |= 0; y |= 0; if (inside(x, y)) tiles[I(x, y)] = t; };
    const far = (x, y) => hyp(x - c - .5, y - c - .5);
    const blob = (x, y, rad, t) => {
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
        const X = x + i | 0, Y = y + j | 0;
        if (inside(X, Y) && hyp(i, j) < rad + r() * .9 - .4 && far(X, Y) > 3.6 && tiles[I(X, Y)] === GRASS) set(X, Y, t);
      }
    };
    // Ridge across the second approach, with one natural gap
    const gap = 20 + r() * 5 | 0, ry = 6 + r() * 2 | 0;
    for (let x = 14; x < N; x++) if (Math.abs(x - gap) > 1) { set(x, ry + Math.round(Math.sin(x / 3 + ph)), ROCK); if (r() < .5) set(x, ry + 1 + Math.round(Math.sin(x / 3 + ph)), ROCK); }
    // River in front of the first approach
    for (let y = 0; y < N; y++) {
      const x = rx + Math.sin(y / 5 + ph) * amp, w = 1.4 + r() * .4;
      for (let i = 0; i < N; i++) if (Math.abs(i - x) < w) set(i, y, WATER);
    }
    blob(25 + r() * 4, 25 + r() * 3, 2, WATER);
    // Always one good wood and stone site near the Keep
    blob(c - 1 + r() * 3, c + 7 + r() * 1.5, 1.9, TREE);
    blob(c + 6.5 + r() * 1.5, c - 2 + r() * 3, 1.3, ROCK);
    blob(c - 4 + r() * 2, c - 6, 1.4, TREE);
    for (let i = 0; i < 4; i++) blob(12 + r() * 20, 12 + r() * 20, .8 + r() * .7, ROCK);
    for (let i = 0; i < 20; i++) blob(r() * N, r() * N, 1 + r() * 1.7, TREE);
    // Old roads from the three gates
    const gates = [[0, 11 + r() * 8 | 0], [gap + (r() * 5 | 0) - 2, 0], [N - 1, 20 + r() * 7 | 0]];
    const noise = tiles.map(() => r() * 2.5);
    for (const [gx, gy] of gates) {
      for (const [dx, dy] of D8) if (inside(gx + dx, gy + dy) && tiles[I(gx + dx, gy + dy)] !== WATER) set(gx + dx, gy + dy, GRASS);
      const g = I(gx, gy);
      const h = new Heap(), dist = {}, from = {}; dist[g] = 0; h.push(0, g);
      while (h.size) {
        const [d, p] = h.pop(); if (d > dist[p]) continue;
        const x = p % N, y = p / N | 0; if (far(x, y) < 1.7) { let q = p; while (q !== undefined) { if (tiles[q] === WATER) tiles[q] = BRIDGE; else { tiles[q] = tiles[q] === BRIDGE ? BRIDGE : GRASS; road[q] = 1; } q = from[q]; } break; }
        for (const [dx, dy] of D4) {
          const X = x + dx, Y = y + dy; if (!inside(X, Y)) continue; const q = I(X, Y), t = tiles[q];
          const nd = d + (road[q] ? .5 : 1 + noise[q]) + (t === WATER ? 9 : t === ROCK ? 14 : t === TREE ? 1 : 0);
          if (dist[q] === undefined || nd < dist[q]) { dist[q] = nd; from[q] = p; h.push(nd, q); }
        }
      }
    }
    // Clear the Keep's own footprint, then turn the land one of eight ways
    for (let y = c; y < c + 2; y++) for (let x = c; x < c + 2; x++) { tiles[I(x, y)] = GRASS; road[I(x, y)] = 0; }
    const swap = r() < .5, fx = r() < .5, fy = r() < .5;
    const turn = (x, y) => { if (fx) x = N - 1 - x; if (fy) y = N - 1 - y; return swap ? [y, x] : [x, y]; };
    S.tiles = []; S.road = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b] = turn(x, y), k = I(a, b); S.tiles[k] = tiles[I(x, y)]; S.road[k] = road[I(x, y)]; }
    S.gates = gates.map(([x, y]) => turn(x, y));
  }

  function create(seed, diff = 'normal') {
    const d = DIFF[diff];
    const S = { v: 1, seed, rng: seed | 0, diff, t: 0, gold: Math.round(170 * d.start), wood: Math.round(130 * d.start), stone: Math.round(40 * d.start),
      day: 1, phase: 'day', timer: dayLength(1), b: [], u: [], e: [], q: [], shots: [], id: 1, over: null, endless: false,
      stats: { slain: 0, lost: 0, peak: 0 }, goals: {} };
    makeMap(S); wake(S);
    const c = N / 2 - 1;
    add(S, 'keep', c, c); refresh(S);
    for (const type of ['house', 'house', 'farm']) { // a small starting village
      let best = null;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!canPlace(S, type, x, y, true) && roadside(S, x, y, B[type].size) && footprint(x, y, B[type].size).every(k => S.tiles[k] === GRASS)) {
        const s = hyp(x - c, y - c) + rnd(S) * 1.5 + (x + y < 2 * c ? 3 : 0); // in front of the Keep, where it can be seen
         if (!best || s < best[0]) best = [s, x, y];
      }
      if (best) { const b = add(S, type, best[1], best[2]); if (type === 'house') b.pop = 3; refresh(S); }
    }
    for (let i = 0; i < 2; i++) S.u.push(soldier(S, 'footman', c + 2.6, c + .6 + i * .8));
    stepAside(S); economy(S, 0);
    return S;
  }
  // Rebuild the parts that are not saved
  function wake(S) {
    Object.defineProperty(S, 'x', { value: { events: [], occ: [], linked: [], field: null, homes: null, eco: null }, enumerable: false, writable: true, configurable: true });
    refresh(S); return S;
  }
  const save = S => JSON.stringify(S);
  const load = s => { const S = typeof s === 'string' ? JSON.parse(s) : s; if (S.v !== 1) throw Error('old save'); wake(S); stepAside(S); economy(S, 0); return S; };
  const emit = (S, type, o = {}) => { if (S.x.events.length < 400) S.x.events.push({ type, ...o }); };

  // ---- Buildings ------------------------------------------------------------
  const footprint = (x, y, s) => { const out = []; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (inside(x + i, y + j)) out.push(I(x + i, y + j)); return out; };
  function ring(x, y, s) { const out = []; for (let i = 0; i < s; i++) for (const [a, b] of [[x + i, y - 1], [x + i, y + s], [x - 1, y + i], [x + s, y + i]]) if (inside(a, b)) out.push(I(a, b)); return out; }
  const mid = b => { const s = B[b.type].size / 2; return [b.x + s, b.y + s]; };
  const byId = (S, id) => S.x.map.get(id);
  function add(S, type, x, y) {
    const b = { id: S.id++, type, x, y, hp: B[type].hp, level: 1, cd: 0, born: S.t };
    if (type === 'house') { b.pop = 0; b.grow = 0; }
    if (type === 'barracks') { b.queue = []; b.prog = 0; b.rally = null; }
    S.b.push(b); return b;
  }
  const maxHp = b => B[b.type].hp * (TOWERS.includes(b.type) || b.type === 'barracks' ? 1 + (b.level - 1) * .4 : 1);
  function refresh(S) {
    const X = S.x; X.occ = new Array(N * N).fill(0); X.map = new Map();
    for (const b of S.b) { X.map.set(b.id, b); for (const k of footprint(b.x, b.y, B[b.type].size)) X.occ[k] = b.id; }
    const isRoad = k => S.road[k] || S.tiles[k] === BRIDGE || X.occ[k] && X.map.get(X.occ[k]).type === 'gate', keep = S.b.find(b => b.type === 'keep');
    X.linked = new Array(N * N).fill(false);
    if (!keep) return;
    const open = ring(keep.x, keep.y, 2).filter(isRoad); open.forEach(k => X.linked[k] = true);
    while (open.length) { const k = open.pop(), x = k % N, y = k / N | 0; for (const [dx, dy] of D4) if (inside(x + dx, y + dy)) { const n = I(x + dx, y + dy); if (!X.linked[n] && isRoad(n)) { X.linked[n] = true; open.push(n); } } }
    for (const b of S.b) X.map.get(b.id).linked = b.type === 'keep' || TOWERS.includes(b.type) || BARS.includes(b.type) || roadside(S, b.x, b.y, B[b.type].size);
    // Raider routes: roads are cheap, buildings and walls can be broken at a price
    const cost = k => { const t = S.tiles[k]; if (t === WATER || t === ROCK) return Infinity; const o = X.occ[k]; if (o) return { wall: 16, gate: 14 }[X.map.get(o).type] || 11; return isRoad(k) ? .62 : t === TREE ? 2 : 1; };
    X.field = spread(footprint(keep.x, keep.y, 2), cost);
    const homes = S.b.filter(b => b.type === 'house').flatMap(b => footprint(b.x, b.y, 1));
    X.homes = homes.length ? spread(homes, cost) : X.field;
  }
  const roadside = (S, x, y, s) => ring(x, y, s).some(k => S.x.linked[k] || (S.x.occ[k] && S.x.map.get(S.x.occ[k]).type === 'keep'));
  const canPay = (S, c) => Object.entries(c).every(([k, v]) => S[k] >= v);
  const pay = (S, c, m = 1) => { for (const k in c) S[k] -= c[k] * m; };
  // Returns '' when a spot is fine, otherwise the reason in words
  function canPlace(S, type, x, y, free) {
    const d = B[type], s = d.size;
    if (!inside(x, y) || !inside(x + s - 1, y + s - 1)) return 'Out of bounds';
    for (const k of footprint(x, y, s)) {
      const t = S.tiles[k];
      if (t === WATER) return 'Can’t build on water'; if (t === ROCK) return 'Can’t build on rock'; if (t === BRIDGE) return 'Keep the bridge clear';
      if (S.x.occ[k] && !(type === 'gate' && byId(S, S.x.occ[k]).type === 'wall')) return 'Something is already here'; // a gateway can replace a stretch of wall
      if (type === 'road' && S.road[k]) return 'Already a road';
      if (S.road[k] && !BARS.includes(type) && !TOWERS.includes(type)) return 'There’s a road here'; // walls and towers may block a road on purpose
      const cx = k % N, cy = k / N | 0;
      if (type !== 'road' && S.gates.some(g => Math.max(Math.abs(g[0] - cx), Math.abs(g[1] - cy)) < 4)) return 'Too close to where raiders arrive';
      if (type !== 'road' && S.e.some(e => hyp(e.x - cx - .5, e.y - cy - .5) < .8)) return 'Raiders in the way';
    }
    if (type === 'lumber' && !inReach(S, x, y, 2, TREE)) return 'Needs trees within 2 tiles';
    if (type === 'quarry' && !inReach(S, x, y, 2, ROCK)) return 'Needs rocks within 2 tiles';
    if (!free && !canPay(S, d.cost)) return 'Not enough ' + Object.keys(d.cost).filter(k => S[k] < d.cost[k]).join(' or ');
    return '';
  }
  function inReach(S, x, y, r, t) { let n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (inside(x + i, y + j) && S.tiles[I(x + i, y + j)] === t && !S.x.occ[I(x + i, y + j)]) n++; return n; }
  function place(S, type, x, y) {
    if (S.over) return 'The game is over';
    const why = canPlace(S, type, x, y); if (why) return why;
    pay(S, B[type].cost);
    const old = type === 'gate' && S.x.occ[I(x, y)]; if (old) S.b.splice(S.b.indexOf(byId(S, old)), 1);
    for (const k of footprint(x, y, B[type].size)) { if (S.tiles[k] === TREE) { S.tiles[k] = GRASS; S.wood += 3; emit(S, 'cleared'); } if (type === 'road') S.road[k] = 1; else if (type !== 'gate') S.road[k] = 0; }
    if (type !== 'road') add(S, type, x, y);
    refresh(S); if (type !== 'road') stepAside(S); economy(S, 0); emit(S, 'built', { what: type, x: x + B[type].size / 2, y: y + B[type].size / 2 });
    return '';
  }
  function demolish(S, x, y) {
    const k = I(x, y), id = S.x.occ[k];
    if (id) {
      const b = byId(S, id); if (b.type === 'keep') return 'The Keep stays';
      const c = B[b.type].cost, m = b.hp / maxHp(b) * .6; for (const r in c) S[r] += Math.floor(c[r] * m * (b.level > 1 && TOWERS.includes(b.type) ? b.level : 1));
      S.b.splice(S.b.indexOf(b), 1);
      emit(S, 'razed', { x: mid(b)[0], y: mid(b)[1] });
    } else if (S.road[k]) S.road[k] = 0; else return 'Nothing to remove';
    refresh(S); economy(S, 0); return '';
  }
  const upgradeCost = b => {
    if (TOWERS.includes(b.type) && b.level < MAX_TOWER) { const m = [1.1, 2, 3.2][b.level - 1], c = {}; for (const k in B[b.type].cost) c[k] = Math.round(B[b.type].cost[k] * m / 5) * 5; if (!c.stone) c.stone = b.level * 15; return c; }
    if (b.type === 'barracks' && b.level < 2) return { gold: 100, wood: 40, stone: 40 };
    return null;
  };
  function upgrade(S, b) {
    const c = upgradeCost(b); if (!c) return 'Already at its best'; if (!canPay(S, c)) return 'Not enough ' + Object.keys(c).filter(k => S[k] < c[k]).join(' or ');
    pay(S, c); const r = b.hp / maxHp(b); b.level++; b.hp = maxHp(b) * r; emit(S, 'built', { what: b.type, x: mid(b)[0], y: mid(b)[1] }); return '';
  }
  const towerStats = b => { const d = B[b.type], l = b.level - 1; return { range: d.range + l * .45, dmg: d.dmg * (1 + l * .65), rate: d.rate * (1 - l * .08), splash: d.splash ? d.splash + l * .15 + (l === 3 ? .35 : 0) : 0, slow: d.slow ? d.slow + (l === 3 ? 1.5 : 0) : 0, shots: b.type === 'arrow' && l === 3 ? 2 : 1 }; };

  // ---- City -----------------------------------------------------------------
  const near = (a, b, r) => { const [ax, ay] = mid(a), [bx, by] = mid(b); return Math.max(Math.abs(ax - bx), Math.abs(ay - by)) <= r + .5; };
  function serviceOf(S, h) {
    const has = (t, r) => S.b.some(b => b.type === t && b.linked && near(h, b, r));
    return { well: has('well', B.well.reach), market: has('market', B.market.reach), noisy: S.b.some(b => ['lumber', 'quarry', 'barracks', 'cannon'].includes(b.type) && near(h, b, 1.5)) };
  }
  // What a home needs before it can grow: '' when it is ready
  function homeNeeds(S, h) {
    if (!h.linked) return 'a road to the Keep'; if (h.level === 3) return '';
    const s = serviceOf(S, h);
    if (h.level === 1) return s.well ? '' : 'a well within 4 tiles';
    return !s.well ? 'a well within 4 tiles' : !s.market ? 'a market within 5 tiles' : s.noisy ? 'quiet: a camp, quarry, barracks or cannon is next door' : '';
  }
  function economy(S, dt) {
    const homes = S.b.filter(b => b.type === 'house'), inc = DIFF[S.diff].income;
    let pop = B.keep.pop, foodCap = 0;
    for (const h of homes) pop += Math.floor(h.pop);
    // Farms get hands first, then towers, then the rest
    const pri = b => b.type === 'farm' ? 0 : TOWERS.includes(b.type) ? 1 : 2;
    const work = S.b.filter(b => B[b.type].jobs).sort((a, b) => pri(a) - pri(b) || a.id - b.id);
    const troops = S.u.length + S.b.reduce((n, b) => n + (b.queue ? b.queue.length : 0), 0);
    let hands = pop - troops, jobs = 0;
    for (const b of work) { const j = B[b.type].jobs; if (!b.linked) { b.staffed = false; continue; } jobs += j; b.staffed = hands >= j; if (b.staffed) hands -= j; }
    let gold = .6, wood = .4, stone = .1;
    for (const b of S.b) if (b.type === 'keep' || b.type === 'farm' && b.staffed) foodCap += B[b.type].food;
    for (const h of homes) {
      const s = serviceOf(S, h), m = S.b.some(b => b.type === 'market' && b.staffed && near(h, b, B.market.reach));
      gold += Math.floor(h.pop) * .03 * (m ? 1.4 : 1);
      if (!dt) continue;
      const cap = B.house.pops[h.level - 1];
      if (!h.linked) h.pop = Math.max(0, h.pop - dt * .2);
      else if (pop > foodCap) { if (h.pop > 1 && pop > foodCap + 1) h.pop -= dt * .1; }
      else if (h.pop < cap && pop < foodCap) h.pop = Math.min(cap, h.pop + dt * .22);
      if (h.level < 3 && h.pop >= cap && !homeNeeds(S, h)) { h.grow += dt; if (h.grow > 7) { h.level++; h.grow = 0; emit(S, 'grew', { x: h.x + .5, y: h.y + .5, level: h.level }); } } else h.grow = Math.max(0, h.grow - dt);
    }
    for (const b of S.b) if (b.staffed) {
      if (b.type === 'lumber') wood += b.rate = Math.min(10, inReach(S, b.x, b.y, 2, TREE)) * .11;
      if (b.type === 'quarry') stone += b.rate = Math.min(8, inReach(S, b.x, b.y, 2, ROCK)) * .075;
    } else b.rate = 0;
    gold *= inc; wood *= inc; stone *= inc;
    S.gold += gold * dt; S.wood += wood * dt; S.stone += stone * dt;
    S.stats.peak = Math.max(S.stats.peak, pop);
    S.x.eco = { gold, wood, stone, pop, foodCap, jobs, troops, idle: Math.max(0, hands), short: Math.max(0, jobs + troops - pop) };
  }

  // A staffed market swaps gold for materials, at a loss each way
  const TRADES = [{ give: { gold: 40 }, get: { wood: 25 } }, { give: { gold: 50 }, get: { stone: 25 } }, { give: { wood: 25 }, get: { gold: 20 } }, { give: { stone: 25 }, get: { gold: 25 } }];
  function trade(S, b, i) {
    const t = TRADES[i]; if (!b.staffed) return 'The market needs workers and a road'; if (!canPay(S, t.give)) return 'Not enough ' + Object.keys(t.give)[0];
    pay(S, t.give); pay(S, t.get, -1); emit(S, 'bonus', { gold: 0 }); return '';
  }

  // ---- Army -----------------------------------------------------------------
  const soldier = (S, type, x, y) => ({ id: S.id++, type, x, y, hp: U[type].hp, cd: 0, px: x, py: y, path: null, tgt: 0, re: 0, dir: 1, mv: 0 });
  function train(S, b, type) {
    const d = U[type];
    if (!b.linked) return 'The barracks needs a road'; if (!b.staffed) return 'The barracks needs a worker';
    if ((d.level || 1) > b.level) return 'Upgrade the barracks first';
    if (b.queue.length >= 5) return 'The queue is full'; if (S.x.eco.idle < 1) return 'No idle citizens. Build more cottages';
    if (!canPay(S, d.cost)) return 'Not enough ' + Object.keys(d.cost).filter(k => S[k] < d.cost[k]).join(' or ');
    pay(S, d.cost); b.queue.push(type); economy(S, 0); return '';
  }
  const walkCost = S => k => { const t = S.tiles[k]; if (t === WATER || t === ROCK) return Infinity; const o = S.x.occ[k]; if (o && S.x.map.get(o)?.type !== 'gate') return Infinity; return S.road[k] || t === BRIDGE ? .75 : t === TREE ? 1.6 : 1; };
  const shut = (S, x, y) => !inside(x | 0, y | 0) || x < 0 || y < 0 || walkCost(S)(I(x | 0, y | 0)) === Infinity;
  // Soldiers standing where a building went up move to the closest open ground, so nobody gets walled into a house
  function stepAside(S) {
    for (const u of S.u) if (shut(S, u.x, u.y)) {
      let best = null; for (let k = 0; k < N * N; k++) { const x = k % N + .5, y = (k / N | 0) + .5, d = hyp(x - u.x, y - u.y); if ((!best || d < best[0]) && !shut(S, x, y)) best = [d, x, y]; }
      if (!best) continue; const waiting = !u.path || !u.path.length; [, u.x, u.y] = best; if (waiting) { u.px = u.x; u.py = u.y; } else u.path = findPath(S, u.x, u.y, u.px, u.py); u.chase = null;
    }
  }
  function clearLine(S, x0, y0, x1, y1) { const n = Math.ceil(hyp(x1 - x0, y1 - y0) * 12); for (let i = 1; i <= n; i++) if (shut(S, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true; }
  function findPath(S, x0, y0, x1, y1) {
    findPath.reached = true; if (clearLine(S, x0, y0, x1, y1)) return [[x1, y1]];
    const cost = walkCost(S), start = I(x0 | 0, y0 | 0), goal = I(Math.min(N - 1, Math.max(0, x1 | 0)), Math.min(N - 1, Math.max(0, y1 | 0)));
    const dist = new Map([[start, 0]]), from = new Map(), h = new Heap(); h.push(0, start);
    let best = start, bh = Infinity;
    while (h.size) {
      const [, k] = h.pop(), x = k % N, y = k / N | 0, left = hyp(x - goal % N, y - (goal / N | 0));
      if (left < bh) { bh = left; best = k; } if (k === goal) break;
      for (let i = 0; i < 8; i++) {
        const [dx, dy] = D8[i], X = x + dx, Y = y + dy; if (!inside(X, Y)) continue; const n = I(X, Y), c = cost(n); if (c === Infinity) continue;
        if (i > 3 && (cost(I(x, Y)) === Infinity || cost(I(X, y)) === Infinity)) continue;
        const d = dist.get(k) + c * (i > 3 ? 1.414 : 1); if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); from.set(n, k); h.push(d + hyp(X - goal % N, Y - (goal / N | 0)) * .75, n); }
      }
    }
    const cells = []; for (let k = best; k !== start && k !== undefined; k = from.get(k)) cells.unshift([k % N + .5, (k / N | 0) + .5]);
    findPath.reached = best === goal;
    if (best === goal && cells.length) cells[cells.length - 1] = [x1, y1];
    const out = []; let cx = x0, cy = y0; // straighten
    for (let i = 0; i < cells.length;) { let j = i; while (j + 1 < cells.length && clearLine(S, cx, cy, ...cells[j + 1])) j++; out.push(cells[j]); [cx, cy] = cells[j]; i = j + 1; }
    return out;
  }
  // Send soldiers to a spot (they fight what they meet) or at one raider
  function order(S, ids, x, y, target = 0) {
    const us = S.u.filter(u => ids.includes(u.id)); if (!us.length) return true; let ok = true;
    us.sort((a, b) => U[a.type].range - U[b.type].range);
    const spots = []; for (let r = 0; spots.length < us.length && r < 7; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const a = x + i * .55, b = y + j * .55; if (!shut(S, a, b) && spots.length < us.length) spots.push([a, b]); }
    us.forEach((u, i) => { const [a, b] = spots[i] || [x, y]; u.px = a; u.py = b; u.tgt = target; u.hold = target ? 0 : 1; u.path = findPath(S, u.x, u.y, a, b); ok = ok && findPath.reached; });
    return ok; // false when walls or water shut some of them out
  }
  // Which way someone looks on screen: dir for the usual view, dir2 for the view turned a quarter
  function face(u, x, y) { const a = x - u.x, b = y - u.y; if (Math.abs(a - b) > .1) u.dir = a > b ? 1 : -1; if (Math.abs(a + b) > .1) u.dir2 = a + b > 0 ? 1 : -1; }
  function walk(S, u, dt, x, y, sp) {
    const d = hyp(x - u.x, y - u.y); if (d < .04) return true;
    const k = I(u.x | 0, u.y | 0), s = Math.min(d, sp * dt * (S.road[k] ? 1.25 : S.tiles[k] === TREE ? .7 : 1)), nx = u.x + (x - u.x) / d * s, ny = u.y + (y - u.y) / d * s;
    let free = !shut(S, nx, ny) || shut(S, u.x, u.y);
    if (free) { u.x = nx; u.y = ny; }
    else { // caught on a corner: slide along it, or failing that ease back to the middle of the tile
      const dx = x - u.x, dy = y - u.y, sy = u.y + Math.sign(dy) * Math.min(Math.abs(dy), s), sx = u.x + Math.sign(dx) * Math.min(Math.abs(dx), s);
      if (Math.abs(dy) > .02 && !shut(S, u.x, sy)) { u.y = sy; free = true; } else if (Math.abs(dx) > .02 && !shut(S, sx, u.y)) { u.x = sx; free = true; }
      else { u.x += ((u.x | 0) + .5 - u.x) * .2; u.y += ((u.y | 0) + .5 - u.y) * .2; }
    }
u.mv = 1; face(u, x, y);
    return d - s < .04 || !free;
  }
  function hurt(S, e, dmg, armorPierce) {
    e.hp -= Math.max(dmg * .2, dmg - (armorPierce ? 0 : E[e.type].armor || 0)); e.flash = .12;
    if (e.hp <= 0 && !e.dead) { e.dead = true; S.gold += E[e.type].gold; S.stats.slain++; emit(S, 'slain', { x: e.x, y: e.y, what: e.type, gold: E[e.type].gold }); }
  }
  function soldiers(S, dt) {
    for (const u of S.u) {
      const d = U[u.type]; u.cd -= dt; u.re -= dt; u.mv = 0; u.flash = Math.max(0, (u.flash || 0) - dt);
      if (S.phase === 'day') u.hp = Math.min(d.hp, u.hp + d.hp * .03 * dt);
      let t = u.tgt && S.e.find(e => e.id === u.tgt); if (!t) u.tgt = 0;
      const moving = u.path && u.path.length;
      if (!t) { // on the march they only answer what is close; at their post they guard an area
        let best = moving ? Math.max(1.2, d.range) : Math.max(3.4, d.range + .6);
        for (const e of S.e) { const q = hyp(e.x - u.x, e.y - u.y); if (q < best && (moving || hyp(e.x - u.px, e.y - u.py) < 5)) { best = q; t = e; } }
        if (t && moving && u.hold && hyp(t.x - u.px, t.y - u.py) > 5 && u.path.age === undefined) u.path.age = 0;
      }
      if (t) {
        const q = hyp(t.x - u.x, t.y - u.y);
        if (q <= d.range + (E[t.type].ram || t.type === 'boss' ? .3 : 0)) {
          face(u, t.x, t.y);
          if (u.cd <= 0) { u.cd = d.rate; u.swing = S.t; if (u.type === 'archer') shoot(S, u.x, u.y, 14, t, { dmg: d.dmg, kind: 'arrow', sp: 9 }); else { hurt(S, t, d.dmg); emit(S, 'clash', { x: t.x, y: t.y }); } }
          continue;
        }
        if (u.re <= 0) { u.chase = findPath(S, u.x, u.y, t.x, t.y); u.re = .5; }
        if (u.chase && u.chase.length) { if (walk(S, u, dt, ...u.chase[0], d.speed)) u.chase.shift(); continue; }
      }
      if (moving) { if (walk(S, u, dt, ...u.path[0], d.speed)) u.path.shift(); }
      else if (hyp(u.x - u.px, u.y - u.py) > .3 && u.re <= 0) { u.path = findPath(S, u.x, u.y, u.px, u.py); u.re = 1.5; }
    }
    for (let i = 0; i < S.u.length; i++) for (let j = i + 1; j < S.u.length; j++) { // elbow room
      const a = S.u[i], b = S.u[j], dx = a.x - b.x, dy = a.y - b.y, q = hyp(dx, dy); if (q > .38 || q < 1e-4) continue;
      const p = (.38 - q) * .12 / q; if (!shut(S, a.x + dx * p, a.y + dy * p)) { a.x += dx * p; a.y += dy * p; } if (!shut(S, b.x - dx * p, b.y - dy * p)) { b.x -= dx * p; b.y -= dy * p; }
    }
    const n = S.u.length; S.u = S.u.filter(u => { if (u.hp <= 0) emit(S, 'fell', { x: u.x, y: u.y }); return u.hp > 0; }); S.stats.lost += n - S.u.length;
    for (const b of S.b) if (b.queue && b.queue.length && b.staffed) {
      b.prog += dt; const type = b.queue[0];
      if (b.prog >= U[type].train) {
        b.prog = 0; b.queue.shift(); const out = ring(b.x, b.y, 2).filter(k => walkCost(S)(k) < Infinity).sort((p, q) => (S.road[q] || 0) - (S.road[p] || 0))[0];
        const [x, y] = out === undefined ? mid(b) : [out % N + .5, (out / N | 0) + .5], u = soldier(S, type, x, y); S.u.push(u);
        order(S, [u.id], ...(b.rally || [x + rnd(S) * .6 - .3, y + rnd(S) * .6 - .3])); emit(S, 'trained', { x, y, what: type });
      }
    }
  }

  // ---- Raiders --------------------------------------------------------------
  const scale = S => (1 + (S.day - 1) * .13) * DIFF[S.diff].hp;
  function waveFor(S, n = S.day) {
    let w = WAVES[n]; if (!w) { const k = n - 12; w = { grunt: 26 + k * 4, wolf: 14 + k * 3, brute: 9 + k * 2, torch: 8 + k, ram: 4 + k, shaman: 5 + (k >> 1), boss: 1 + (k >> 1) }; }
    const out = {}; for (const k in w) out[k] = k === 'boss' ? w[k] : Math.max(1, Math.round(w[k] * DIFF[S.diff].count)); return out;
  }
  const gatesFor = n => n < 4 ? [0] : n < 8 ? [0, 1] : [0, 1, 2];
  function nightfall(S) {
    S.phase = 'night'; const w = waveFor(S), gs = gatesFor(S.day), list = [];
    for (const k of Object.keys(w)) for (let i = 0; i < w[k]; i++) list.push([k, (i + .5) / w[k] + (k === 'boss' ? .5 : 0) + rnd(S) * .08]);
    list.sort((a, b) => a[1] - b[1]); const span = Math.min(38, 8 + list.length * .7);
    S.q = list.map(([type, at], i) => ({ type, at: S.t + 1.5 + at * span, gate: gs[i % gs.length] })).sort((a, b) => a.at - b.at);
    S.total = S.q.length; emit(S, 'night', { day: S.day });
  }
  const callEarly = S => { if (S.phase !== 'day' || S.over) return; const g = Math.round(S.timer * .6); S.gold += g; S.timer = 0; emit(S, 'bonus', { gold: g }); };
  function dawn(S) {
    const bonus = 25 + S.day * 8; S.gold += bonus; emit(S, 'dawn', { day: S.day, gold: bonus });
    if (S.day === LAST_NIGHT && !S.endless) { S.over = 'won'; emit(S, 'won'); }
    S.day++; S.phase = 'day'; S.timer = dayLength(S.day);
  }
  const keepGoing = S => { S.over = null; S.endless = true; };
  function harm(S, b, dmg) {
    b.hp -= dmg; b.hit = S.t; emit(S, 'thud', { x: mid(b)[0], y: mid(b)[1] });
    if (b.hp <= 0) {
      S.b.splice(S.b.indexOf(b), 1); emit(S, 'ruined', { x: mid(b)[0], y: mid(b)[1], what: b.type, size: B[b.type].size });
      if (b.type === 'keep') { S.over = 'lost'; emit(S, 'lost'); return; }
      refresh(S); economy(S, 0);
    }
  }
  function raiders(S, dt) {
    while (S.q.length && S.q[0].at <= S.t) {
      const { type, gate } = S.q.shift(), [x, y] = S.gates[gate], hp = E[type].hp * scale(S);
      S.e.push({ id: S.id++, type, x: x + .3 + rnd(S) * .4, y: y + .3 + rnd(S) * .4, hp, max: hp, cd: .5, slow: 0, dir: 1, ox: rnd(S) * .5 - .25, oy: rnd(S) * .5 - .25 });
    }
    for (const e of S.e) {
      const d = E[e.type]; e.cd -= dt; e.slow = Math.max(0, e.slow - dt); e.flash = Math.max(0, (e.flash || 0) - dt); e.mv = 0; e.swing = Math.max(0, (e.swing || 0) - dt);
      if (e.dead) continue; const sp = d.speed * (e.slow ? .5 : 1);
      if (d.heal && e.cd <= 0) { const hurtOnes = S.e.filter(o => o !== e && !o.dead && o.hp < o.max && hyp(o.x - e.x, o.y - e.y) < 2.6).slice(0, 4); if (hurtOnes.length) { hurtOnes.forEach(o => o.hp = Math.min(o.max, o.hp + d.heal * scale(S))); e.cd = 1.6; emit(S, 'heal', { x: e.x, y: e.y }); } }
      if (!d.ram) { // turn on soldiers who come close
        let t = null, q = 1.35; for (const u of S.u) { const r = hyp(u.x - e.x, u.y - e.y); if (r < q && u.hp > 0) { q = r; t = u; } }
        if (t) {
          if (q < .95) { if (e.cd <= 0) { e.cd = d.rate; e.swing = .25; t.hp -= d.dmg * DIFF[S.diff].hp; t.flash = .12; emit(S, 'clash', { x: t.x, y: t.y }); } face(e, t.x, t.y); continue; }
          const nx = e.x + (t.x - e.x) / q * sp * dt, ny = e.y + (t.y - e.y) / q * sp * dt;
          if (!shut(S, nx, ny) && !S.x.occ[I(nx | 0, ny | 0)]) { e.x = nx; e.y = ny; e.mv = 1; continue; }
        }
      }
      const f = d.homes && (e.burnt || 0) < 2 ? S.x.homes : S.x.field, k = I(Math.min(N - 1, Math.max(0, e.x | 0)), Math.min(N - 1, Math.max(0, e.y | 0))), n = f.next[k];
      const inId = S.x.occ[k], wallId = inId || (n >= 0 && S.x.occ[n]);
      if (wallId) {
        const b = byId(S, wallId), [bx, by] = [n >= 0 && !inId ? n % N + .5 : e.x, n >= 0 && !inId ? (n / N | 0) + .5 : e.y], q = hyp(bx - e.x, by - e.y);
        face(e, bx, by);
        if (q > .88 && !inId) { e.x += (bx - e.x) / q * sp * dt; e.y += (by - e.y) / q * sp * dt; e.mv = 1; }
        else if (e.cd <= 0) { e.cd = d.rate; e.swing = .25; harm(S, b, (d.bdmg || d.dmg) * (S.diff === 'easy' ? .8 : 1)); if (b.hp <= 0) e.burnt = (e.burnt || 0) + 1; if (S.over) return; }
        continue;
      }
      if (n < 0) continue;
      const tx = n % N + .5 + e.ox, ty = (n / N | 0) + .5 + e.oy, q = hyp(tx - e.x, ty - e.y) || 1, s = Math.min(q, sp * dt * (S.road[k] ? 1.15 : S.tiles[k] === TREE ? .75 : 1));
      face(e, tx, ty);
      e.x += (tx - e.x) / q * s; e.y += (ty - e.y) / q * s; e.mv = 1;
    }
    S.e = S.e.filter(e => !e.dead);
  }
  const shoot = (S, x, y, z, t, o) => S.shots.push({ x, y, z, x0: x, y0: y, z0: z, tid: t.id, tx: t.x, ty: t.y, d0: Math.max(.3, hyp(t.x - x, t.y - y)), ...o });
  function towers(S, dt) {
    for (const b of S.b) {
      if (b.type !== 'keep' && !(TOWERS.includes(b.type) && b.staffed)) continue;
      b.cd -= dt; if (b.cd > 0) continue;
      const s = b.type === 'keep' ? B.keep : towerStats(b), [x, y] = mid(b); let t = null, best = Infinity;
      for (const e of S.e) { if (hyp(e.x - x, e.y - y) > s.range) continue; let v = S.x.field.dist[I(e.x | 0, e.y | 0)]; if (b.type === 'frost' && e.slow > .6) v += 100; if (v < best) { best = v; t = e; } }
      if (!t) { b.cd = .1; continue; }
      b.cd = s.rate; b.shot = S.t; const kind = b.type === 'keep' ? 'arrow' : b.type;
      shoot(S, x, y, b.type === 'keep' ? 74 : 46 + b.level * 5, t, { dmg: s.dmg, splash: s.splash, slow: s.slow, kind, sp: kind === 'cannon' ? 7 : 10 }); emit(S, 'shot', { kind, x, y });
      if (s.shots > 1) { const o = S.e.filter(e => e !== t && hyp(e.x - x, e.y - y) <= s.range)[0] || t; shoot(S, x, y, 60, o, { dmg: s.dmg, splash: 0, slow: 0, kind, sp: 9 }); }
    }
    for (const p of S.shots) {
      const t = S.e.find(e => e.id === p.tid); if (t) { p.tx = t.x; p.ty = t.y; }
      const q = hyp(p.tx - p.x, p.ty - p.y), s = p.sp * dt;
      if (q <= s) {
        p.done = true;
        if (p.splash) { for (const e of S.e) if (hyp(e.x - p.tx, e.y - p.ty) < p.splash) { hurt(S, e, p.dmg, p.kind === 'cannon'); if (p.slow) e.slow = Math.max(e.slow, p.slow); } emit(S, 'boom', { kind: p.kind, x: p.tx, y: p.ty }); }
        else if (t) hurt(S, t, p.dmg);
      } else { p.x += (p.tx - p.x) / q * s; p.y += (p.ty - p.y) / q * s; }
    }
    S.shots = S.shots.filter(p => !p.done); S.e = S.e.filter(e => !e.dead);
  }

  // ---- One tick -------------------------------------------------------------
  function step(S) {
    if (S.over) return; S.t += DT; economy(S, DT);
    if (S.phase === 'day') {
      S.timer -= DT; for (const b of S.b) if (b.hp < maxHp(b)) b.hp = Math.min(maxHp(b), b.hp + maxHp(b) * .025 * DT);
      if (S.timer <= 0) nightfall(S);
    }
    soldiers(S, DT); raiders(S, DT); if (S.over) return; towers(S, DT);
    if (S.phase === 'night' && !S.q.length && !S.e.length) dawn(S);
  }
  // Cells raiders will walk from a gate to the Keep, for the route preview
  function route(S, gate) { const [x, y] = S.gates[gate], out = []; let k = I(x, y), n = 0; while (k >= 0 && n++ < 300) { out.push([k % N, k / N | 0]); if (S.x.occ[k] && byId(S, S.x.occ[k]).type === 'keep') break; k = S.x.field.next[k]; } return out; }

  return { face, MAX_TOWER, BARS, N, GRASS, WATER, ROCK, TREE, BRIDGE, DT, LAST_NIGHT, B, BUILD, TOWERS, U, E, DIFF, I, inside, create, save, load, step, place, canPlace, demolish, upgrade, upgradeCost, towerStats, train, trade, TRADES, order, homeNeeds, inReach, waveFor, gatesFor, callEarly, keepGoing, route, maxHp, mid, byId, canPay, dayLength, footprint, roadside };
})();
if (typeof module !== 'undefined') module.exports = Sim;
