// Knight's Keep page: drawing, input, sound and panels around the simulation.
{
  const { N, B, BUILD, TOWERS, U, E, I } = Sim, { TW, TH } = Art, $ = id => document.getElementById(id);
  // The map can be turned in quarter steps. Rules use map coordinates; only the drawing is turned.
  let rot = 0;
  const V = (x, y) => rot === 0 ? [x, y] : rot === 1 ? [N - y, x] : rot === 2 ? [N - x, N - y] : [y, N - x], unV = (x, y) => rot === 0 ? [x, y] : rot === 1 ? [y, N - x] : rot === 2 ? [N - x, N - y] : [N - y, x];
  const P = (x, y, z = 0) => Art.P(...V(x, y), z);
  const corner = (x, y, s = 1) => rot === 0 ? [x, y] : rot === 1 ? [N - y - s, x] : rot === 2 ? [N - x - s, N - y - s] : [y, N - x - s]; // the tile corner that is furthest back
  const depth = b => { const s = B[b.type].size, [x, y] = corner(b.x, b.y, s); return x + y + s; };
  const facing = u => rot === 0 ? u.dir : rot === 2 ? -u.dir : (rot === 1 ? -1 : 1) * (u.dir2 || 1);
  const KEYS = '1234567890-=g';
  const cv = $('world'), ctx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let S = null, playing = false, speed = 1, lastSpeed = 1, tool = null, sel = null, picked = new Set(), hover = null, drag = null, acc = 0, clock = 0, last = 0;
  let cam = { x: 0, y: N * TH, z: 1.35 }, ground, objs = [], parts = [], folk = [], rings = [], dusk = 0, shake = 0, wasNight = false, diff = 'normal', routes = [], dirty = true, ghostly = false;
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---- Icons ----------------------------------------------------------------
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    gold: svg('<ellipse cx="12" cy="15.5" rx="9" ry="5.5" fill="#b8791f"/><ellipse cx="12" cy="12" rx="9" ry="5.5" fill="#ffd46b"/><ellipse cx="12" cy="12" rx="5" ry="2.8" fill="#e5a836"/>'),
    wood: svg('<path d="M4 15 16 7l4 4-12 9z" fill="#a8663f"/><ellipse cx="6" cy="17.5" rx="3.4" ry="3.4" fill="#ecc890"/><ellipse cx="6" cy="17.5" rx="1.5" ry="1.5" fill="#b98348"/>'),
    stone: svg('<path d="M3 17 7 8l7-3 7 7-2 7-9 1z" fill="#d3cbca"/><path d="m14 5 7 7-2 7-9 1 2-9z" fill="#998fa0"/>'),
    pop: svg('<circle cx="12" cy="7.5" r="4.5" fill="#f2c79a"/><path d="M4 21c0-6 3-9 8-9s8 3 8 9z" fill="#5fa5cf"/>'),
    food: svg('<path d="M12 22V9" stroke="#d8a72f" stroke-width="2"/><g fill="#ffd46b"><ellipse cx="12" cy="5" rx="2.4" ry="4"/><ellipse cx="8" cy="10" rx="2" ry="3.6" transform="rotate(-30 8 10)"/><ellipse cx="16" cy="10" rx="2" ry="3.6" transform="rotate(30 16 10)"/><ellipse cx="8" cy="16" rx="2" ry="3.6" transform="rotate(-30 8 16)"/><ellipse cx="16" cy="16" rx="2" ry="3.6" transform="rotate(30 16 16)"/></g>'),
    axe: svg('<path d="m5 5 14 14M19 5 5 19" stroke="#ff9c86" stroke-width="4" stroke-linecap="round"/>'),
  };
  const costText = c => Object.entries(c).map(([k, v]) => `${v} ${k}`).join(', ');

  // ---- Sound: small synthesized effects --------------------------------------
  let ac = null, noise = null, muted = store.get('bramblekeep.mute') === '1'; const quiet = {};
  function audio() { if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => { }); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch { ac = null; } }
  function tone(f, len, { type = 'triangle', vol = .12, to = f, at = 0 } = {}) { if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .012); a.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len + .02); }
  function hiss(len, freq, vol = .12, q = 1) { if (!ac || muted) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(a).connect(ac.destination); s.start(t, Math.random() * .5, len); }
  const SFX = {
    built() { tone(180, .09, { to: 120, vol: .16 }); tone(240, .09, { at: .08, to: 160, vol: .14 }); }, razed() { hiss(.3, 400, .14); }, grew() { [523, 659, 784].forEach((f, i) => tone(f, .16, { at: i * .07, vol: .06 })); },
    arrow() { hiss(.09, 2600, .05, 3); }, cannon() { tone(120, .3, { to: 38, vol: .22 }); hiss(.2, 500, .12); }, frost() { tone(1300, .18, { type: 'sine', to: 2100, vol: .035 }); }, boom() { tone(90, .3, { to: 34, vol: .16 }); }, clash() { tone(900 + Math.random() * 500, .05, { type: 'square', vol: .018 }); },
    thud() { tone(130, .12, { to: 60, vol: .12 }); }, slain() { tone(300, .14, { to: 90, vol: .05 }); }, ruined() { hiss(.6, 260, .3); tone(80, .5, { to: 30, vol: .2 }); }, trained() { tone(392, .12, { vol: .08 }); tone(523, .2, { at: .11, vol: .08 }); },
    night() { [[196, 0], [196, .34], [294, .5]].forEach(([f, at]) => { tone(f, .55, { type: 'sawtooth', at, vol: .06 }); tone(f * 1.5, .5, { at, vol: .04 }); }); }, dawn() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .4, { at: i * .13, vol: .08 })); },
    won() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .7, { at: i * .16, vol: .09 })); }, lost() { [330, 294, 247, 165].forEach((f, i) => tone(f, .8, { at: i * .3, vol: .1 })); }, no() { tone(160, .12, { type: 'square', vol: .04, to: 120 }); }, order() { tone(620, .07, { vol: .06, to: 760 }); }, bonus() { tone(988, .08, { vol: .06 }); tone(1319, .2, { at: .07, vol: .06 }); },
  };
  function sfx(k) { const n = performance.now(); if (quiet[k] > n) return; quiet[k] = n + (k === 'arrow' || k === 'clash' ? 70 : 45); SFX[k]?.(); }

  // ---- Game start, saving ----------------------------------------------------
  function paintGround() { const o = { seed: S.seed, tiles: [], road: [] }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b] = corner(x, y), k = I(a, b); o.tiles[k] = S.tiles[I(x, y)]; o.road[k] = S.road[I(x, y)]; } ground = Art.ground(o, 1.5); }
  function turn(d) { const [x, y] = toWorld(innerWidth / 2, innerHeight / 2); rot = (rot + d + 4) % 4; look(x, y); hover = null; paintGround(); dirty = true; sfx('order'); }
  function seeThrough() { ghostly = !ghostly; $('ghost').setAttribute('aria-pressed', ghostly); }
  function open(state) {
    S = state; rot = 0; paintGround(); sel = null; picked.clear(); tool = null; parts = []; folk = []; dirty = true; wasNight = S.phase === 'night'; dusk = wasNight ? 1 : 0; speed = lastSpeed = 1; acc = 0;
    const k = S.b.find(b => b.type === 'keep'); if (k) look(k.x + 1, k.y + 1); cam.z = innerWidth < 600 ? .95 : 1.35;
  }
  function begin(state) { open(state); playing = true; $('veil').hidden = true; $('hud').hidden = false; $('goals').hidden = false; dock(); setSpeed(1); panels(); cv.focus({ preventScroll: true }); }
  const keepSave = local => { if (playing && S && !S.over) Saves.put('auto', 'Autosave', S, local === true); };
  const look = (x, y) => { const [a, b] = P(x, y); cam.x = a; cam.y = b; };
  addEventListener('pagehide', () => keepSave()); document.addEventListener('visibilitychange', () => { if (document.hidden) { keepSave(); if (playing && speed) setSpeed(0); } });

  // ---- Screens ---------------------------------------------------------------
  const veil = (html, solid) => { $('veil').hidden = false; $('veil').className = solid ? 'solid' : ''; $('card').innerHTML = html; screen = ''; $('card').querySelector('button.main')?.focus({ preventScroll: true }); };
  let screen = '';
  function title() {
    playing = false; $('hud').hidden = true; const info = Saves.get('auto');
    veil(`<h1>Knight’s Keep</h1><p>Build a town by day. Hold it by night. The wood is waking up, and it follows every road you lay.</p>
      <fieldset id="diffs" aria-label="Difficulty">${Object.entries(Sim.DIFF).map(([k, d]) => `<label><input type="radio" name="diff" id="d-${k}" value="${k}" ${k === diff ? 'checked' : ''}><span>${d.name}</span></label>`).join('')}</fieldset>
      <div class="row">${info ? `<button class="main" id="cont">Continue day ${+info.day || 1}</button>` : ''}<button class="${info ? '' : 'main'}" id="new">New town</button><button id="load">Load a town</button><button id="how">How to play</button><button id="app" hidden>Install as an app</button></div>`);
    screen = 'title'; $('load').onclick = () => { audio(); loadScreen(title); };
    offerApp(); $('diffs').onchange = e => diff = e.target.value; $('new').onclick = () => { audio(); stash(); begin(Sim.create(Math.random() * 1e9 | 0, diff)); keepSave(); }; $('how').onclick = () => how(title);
    if (info) $('cont').onclick = () => { audio(); resumeTown(info); };
  }

  // ---- Saving and loading ------------------------------------------------------
  const when = at => { const d = new Date(at), n = new Date(), time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === n.toDateString() ? 'today at ' + time : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' at ' + time; };
  const about = s => `Day ${+s.day}, ${esc(Sim.DIFF[s.diff]?.name || '')}, ${+s.pop} people. Saved ${when(s.at)}`;
  // Before the autosave is taken over by a different town, keep the old one unless it is already saved
  function stash() { const a = Saves.get('auto'); if (!a) return; try { const T = JSON.parse(a.data), kept = T.slot && Saves.get(T.slot.id); if (T.t < 20 || kept && JSON.parse(kept.data).t >= T.t) return; Saves.put('prev', 'Last town you left', Saves.open(a.data)); } catch { } }
  function resumeTown(s) {
    let T; try { T = Saves.open(s.data); } catch { say('That save can’t be opened', 'bad'); return; }
    if (playing) keepSave(true); if (s.id !== 'auto') stash(); if (s.id === 'prev') delete T.slot; begin(T); keepSave(); setSpeed(0); lastSpeed = 1; say('Paused. Press Space or 1× to carry on');
  }
  async function saveTown(id, name) {
    if (S.over) return refuse('This town’s story is over'); S.slot = { id, name }; const r = Saves.put(id, name, S); keepSave(); say('Saving…');
    const up = await Promise.race([r.cloud, new Promise(f => setTimeout(f, 8000, false))]); $('say').textContent = '';
    if (up) say(`Saved “${name}”. You can open it on any computer`); else if (r.kept) say(`Saved “${name}” in this browser`); else say('Couldn’t save here. Use Menu, Load, then Save to a file', 'bad'); if (up || r.kept) sfx('bonus');
  }
  function quickSave() { if (!playing || !S || S.over) return; const s = S.slot; if (s && Saves.get(s.id)) saveTown(s.id, s.name); else saveScreen(); }
  function saveScreen() {
    if (!playing || S.over) return; if (speed) setSpeed(0); keepSave(); const s = S.slot && Saves.get(S.slot.id);
    veil(`<form class="sheet" id="sform"><h2>Save your town</h2><label class="name">Name<input type="text" id="sname" maxlength="40" autocomplete="off"></label><div class="row"><button class="main" type="submit">Save</button>${s ? '<button type="button" id="copy">Save as a new copy</button>' : ''}<button type="button" id="back">Cancel</button></div><p class="note">${s ? `Save replaces your earlier save, “${esc(s.name)}”. ` : ''}The game also saves by itself at every dawn.</p></form>`, true);
    screen = 'save'; const f = $('sname'); f.value = s ? s.name : `Town ${Saves.list().filter(x => x.id[0] === 's').length + 1}`; f.focus({ preventScroll: true }); f.select();
    const go = id => { const name = f.value.trim() || 'My town'; resume(); saveTown(id, name); }; $('sform').onsubmit = e => { e.preventDefault(); go(s ? s.id : Saves.newId()); }; if (s) $('copy').onclick = () => go(Saves.newId()); $('back').onclick = resume;
  }
  let loadBack = null;
  function loadScreen(back) {
    loadBack = back; const list = Saves.list(), st = Saves.state, scroll = $('saves')?.scrollTop || 0;
    veil(`<div class="sheet"><h2>Load a town</h2>${list.length ? `<ul id="saves">${list.map((s, i) => `<li><div><b>${esc(s.name)}</b><small>${about(s)}</small></div><button class="main" data-i="${i}" data-a="load">Load</button>${Saves.canFile() ? `<button data-i="${i}" data-a="file">Save to a file</button>` : ''}<button data-i="${i}" data-a="del">Delete</button></li>`).join('')}</ul>` : '<p>No saved towns yet. Press Save while you play to keep one.</p>'}
      <div class="row"><button id="pick">Open a save file</button><button id="back">Back</button></div><input type="file" id="sfile" accept=".json,application/json" hidden>
      <p class="note">${st === 'on' ? 'Your saves are kept with this game in your Claude account, so you can open them on any computer.' : st === 'connecting' ? 'Looking for saves from your other computers…' : 'Your saves are kept in this browser on this computer. Save one to a file to back it up or move it.'}</p></div>`, true);
    screen = 'load'; if ($('saves')) $('saves').scrollTop = scroll; $('back').onclick = back; $('pick').onclick = () => $('sfile').click();
    $('sfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 4e6) throw 0; const text = await f.text(), T = Saves.open(text); const name = String(JSON.parse(text).name || f.name.replace(/\.json$/i, '')).slice(0, 40), id = Saves.newId(); T.slot = { id, name }; Saves.put(id, name, T); resumeTown(Saves.get(id)); } catch { refuse('That isn’t a Knight’s Keep save file'); } };
    if (list.length) $('saves').onclick = async e => {
      const b = e.target.closest('button'), s = b && list[b.dataset.i]; if (!s) return; audio();
      if (b.dataset.a === 'load') resumeTown(s); else if (b.dataset.a === 'file') { try { if (await Saves.toFile(s)) say('Save file created'); } catch { refuse('Couldn’t make a file here'); } }
      else if (b.dataset.sure) { Saves.remove(s.id); loadScreen(back); } else { b.dataset.sure = 1; b.textContent = 'Delete for good?'; b.className = 'main'; }
    };
  }
  Saves.onchange = () => { if ($('veil').hidden) return; if (screen === 'title') title(); else if (screen === 'load' && !$('saves')?.querySelector('[data-sure]')) loadScreen(loadBack); };
  // Inside Claude's desktop app the game can be installed with its own window. Anywhere else the button stays hidden.
  let desk; async function offerApp() {
    try { desk ??= window.claude?.use ? await window.claude.use('desktop') : null; if (!desk?.install || desk.fs || await desk.install.state() !== 'available') return; const b = $('app'); if (b) { b.hidden = false; b.onclick = () => Promise.resolve(desk.install.request()).catch(() => { }); } } catch { }
  }
  function how(back) {
    veil(`<div class="sheet"><h2>How to play</h2><dl>
      <dt>Goal</dt><dd>Survive ${Sim.LAST_NIGHT} nights. If the Keep falls, it’s over.</dd>
      <dt>Build</dt><dd>Pick a building below the map, then click a tile. Homes and workplaces must touch a road that reaches the Keep.</dd>
      <dt>Grow</dt><dd>People need cottages and food. They pay tax, work and enlist. Wells and markets make homes bigger.</dd>
      <dt>Defend</dt><dd>The red trail shows where raiders will walk. Line it with towers, or bend it with walls and buildings.</dd>
      <dt>Upgrade</dt><dd>Click a tower, then Upgrade, or press <kbd>U</kbd>. Each tower has three upgrades. A gold arrow means you can afford one.</dd><dt>Command</dt><dd>Press <kbd>E</kbd>, click a soldier or drag a box to select. Then click the map to send them.</dd><dt>Walls</dt><dd>Nobody walks through a wall. Click one with a gateway to make a way through for your people.</dd>
      <dt>Look around</dt><dd><kbd>Q</kbd> <kbd>R</kbd> turn the map, <kbd>V</kbd> sees through buildings. WASD, arrow keys or two-finger scroll to move. Mouse wheel, pinch or <kbd>[</kbd> <kbd>]</kbd> to zoom.</dd>
      <dt>Keys</dt><dd><kbd>Space</kbd> pause, <kbd>F</kbd> faster, <kbd>E</kbd> all soldiers, <kbd>X</kbd> remove, <kbd>H</kbd> go to Keep, <kbd>Ctrl</kbd> <kbd>S</kbd> save, <kbd>Esc</kbd> cancel. You can build while paused.</dd></dl>
      <div class="row"><button class="main" id="back">Got it</button></div></div>`, true); $('back').onclick = back;
  }
  function menu() {
    if (!playing) return; if (speed) setSpeed(0); keepSave();
    veil(`<div class="sheet"><h2>Paused</h2><p>Day ${S.day}. ${S.stats.slain} raiders beaten. The game saves by itself at every dawn.</p><div class="row"><button class="main" id="go">Keep playing</button><button id="msave">Save</button><button id="mload">Load</button><button id="how">How to play</button><button id="mute">Sound: ${muted ? 'off' : 'on'}</button><button id="quit">Main menu</button></div></div>`, true);
    $('msave').onclick = saveScreen; $('mload').onclick = () => loadScreen(menu); $('go').onclick = resume; $('how').onclick = () => how(menu); $('quit').onclick = title; $('mute').onclick = () => { muted = !muted; store.set('bramblekeep.mute', muted ? '1' : '0'); audio(); $('mute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); };
  }
  const resume = () => { $('veil').hidden = true; setSpeed(lastSpeed || 1); cv.focus({ preventScroll: true }); };
  function ending(won) {
    Saves.remove('auto'); panels();
    veil(`<div class="sheet"><h2>${won ? 'The wood sleeps again' : 'The Keep has fallen'}</h2><p>${won ? `You held Knight’s Keep for all ${Sim.LAST_NIGHT} nights.` : `The brambles took the town on night ${S.day}.`} ${S.stats.peak} people at its height, ${S.stats.slain} raiders beaten, ${S.stats.lost} soldiers lost.</p><div class="row">${won ? '<button class="main" id="on">Play on, endless nights</button>' : `<button class="main" id="retry">Try this map again</button>`}${Saves.list().length ? '<button id="eload">Load a town</button>' : ''}<button id="again">New town</button></div></div>`, true);
    if ($('eload')) $('eload').onclick = () => { playing = false; loadScreen(title); };
    if (won) $('on').onclick = () => { Sim.keepGoing(S); resume(); keepSave(); }; else $('retry').onclick = () => begin(Sim.create(S.seed, S.diff)); $('again').onclick = title;
  }
  function say(t, cls = '') { const box = $('say'); if ([...box.children].some(c => c.textContent === t)) return; const d = document.createElement('div'); d.textContent = t; d.className = cls; box.append(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), cls === 'big' ? 3200 : 2400); }
  const refuse = why => { say(why, 'bad'); sfx('no'); };
  function setSpeed(n) { if (n) lastSpeed = n; speed = n; for (const k of [0, 1, 2, 4]) $('s' + k).setAttribute('aria-pressed', k === n); }

  // ---- Panels ----------------------------------------------------------------
  function dock() {
    const d = $('dock'); if (d.children.length) return;
    BUILD.forEach((t, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), key = KEYS[i].toUpperCase(); c.width = 112; c.height = 92; const sp = Art.sprite(t === 'house' ? 'house1' : t, TOWERS.includes(t) ? 1 : 0), big = B[t].size, g = c.getContext('2d'), f = big > 1 ? .72 : 1.5; const cy = big > 1 ? 32 : 16, lift = t === 'road' ? 0 : TOWERS.includes(t) ? 26 : big > 1 ? 14 : 12, ff = TOWERS.includes(t) ? 1.02 : f; g.translate(56, 46); g.scale(ff, ff); g.drawImage(sp.c, -sp.ox, -sp.oy - cy + lift, sp.w, sp.h); const n = document.createElement('span'); n.textContent = B[t].name; const k = document.createElement('kbd'); k.textContent = key; b.append(c, n, k); b.id = 'b-' + t; b.title = `${B[t].name}: ${costText(B[t].cost)}. ${B[t].desc}`; b.onclick = () => pickTool(tool === t ? null : t); b.onpointerenter = e => { if (e.pointerType === 'mouse' && !tool) info(t); }; b.onpointerleave = () => { if (!tool) info(); }; d.append(b); });
    const x = document.createElement('button'); x.id = 'b-x'; x.title = 'Remove a building or road and get part of its cost back'; x.innerHTML = ICON.axe + 'Remove<kbd>X</kbd>'; x.onclick = () => pickTool(tool === 'x' ? null : 'x'); d.append(x);
  }
  function pickTool(t) { tool = t; if (t) { sel = null; picked.clear(); } info(); panels(); cv.focus({ preventScroll: true }); }
  const GOALS = [
    ['lumber', 'Set up a lumber camp', 'Beside trees, touching a road', () => S.b.some(b => b.type === 'lumber' && b.linked)], ['arrow', 'Build 2 arrow towers', 'Close to the red trail', () => S.b.filter(b => b.type === 'arrow').length > 1],
    ['house', 'Have 4 homes', 'More people, more tax', () => S.b.filter(b => b.type === 'house').length > 3], ['army', 'Move your soldiers', 'Press E, then click the map', () => S.goals.army], ['well', 'Dig a well', 'Homes within 4 tiles can then grow', () => S.b.some(b => b.type === 'well')], ['quarry', 'Open a quarry', 'Beside rocks. Cannons need stone', () => S.b.some(b => b.type === 'quarry' && b.linked)], ['up', 'Upgrade a tower', 'Click a tower, then Upgrade', () => S.b.some(b => TOWERS.includes(b.type) && b.level > 1)], ['barracks', 'Train a soldier', 'Build a barracks, then select it', () => S.goals.trained], ['market', 'Open a market', 'Homes pay more, and it trades goods', () => S.b.some(b => b.type === 'market')]];
  let html = {}; const put = (el, h) => { if (html[el.id || el.tagName + el.parentNode.id] !== h) { html[el.id || el.tagName + el.parentNode.id] = h; el.innerHTML = h; return true; } };
  function panels() {
    if (!S || !playing) return; const e = S.x.eco, rate = v => `<i>+${v.toFixed(1)}/s</i>`, full = e.pop >= e.foodCap;
    put($('res'), [['gold', S.gold | 0, rate(e.gold)], ['wood', S.wood | 0, rate(e.wood)], ['stone', S.stone | 0, rate(e.stone)], ['pop', e.pop, `<i>${e.short ? 'short ' + e.short + ' workers' : e.idle + ' idle'}</i>`, e.short, 'People'], ['food', `${e.pop}/${e.foodCap}`, `<i>${full ? 'build a farm' : 'fed'}</i>`, full, 'Food']].map(([k, v, x, bad, name]) => `<span class="r ${bad ? 'bad' : ''}" title="${name || k[0].toUpperCase() + k.slice(1)}">${ICON[k]}<b>${v}</b>${x}</span>`).join(''));
    const night = S.phase === 'night'; document.body.classList.toggle('night', night); const left = S.q.length + S.e.length, t = Math.max(0, Math.ceil(S.timer));
    $('when').textContent = night ? `Night ${S.day}: ${left} left` : `Day ${S.day}: ${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; $('bar').firstChild.style.width = (night ? left / (S.total || 1) : S.timer / Sim.dayLength(S.day)) * 100 + '%';
    const g = GOALS.map(a => { if (!S.goals[a[0]] && a[3]()) S.goals[a[0]] = 1; return S.goals[a[0]]; }), now = g.findIndex(x => !x); if (now < 0) $('goals').hidden = true; else put($('goals').lastElementChild, GOALS.map((a, i) => `<li class="${g[i] ? 'ok' : i === now ? 'now' : ''}">${a[1]}${!g[i] && i < now + 1 ? `<small>${a[2]}</small>` : ''}</li>`).join(''));
    const w = Sim.waveFor(S), gs = Sim.gatesFor(S.day).length, prev = Object.assign({}, ...Array.from({ length: S.day - 1 }, (_, i) => Sim.waveFor(S, i + 1)));
    $('wave').firstElementChild.textContent = night ? 'Raid under way' : 'Coming tonight'; put($('wave').children[1], Object.entries(w).map(([k, n]) => `<p><b>${n} ${n > 1 ? E[k].plural : E[k].name}</b>${prev[k] ? '' : `<br><small>${E[k].desc}</small>`}</p>`).join('') + `<p><small>From ${gs === 1 ? 'one direction' : gs === 2 ? 'two directions' : 'three directions'}${S.endless ? '' : `. Night ${S.day} of ${Sim.LAST_NIGHT}`}</small></p>`);
    $('early').hidden = night; put($('early'), `Start the night now, +${Math.round(S.timer * .6)} gold`);
    for (const t of BUILD) { const b = $('b-' + t); b.setAttribute('aria-pressed', tool === t); b.classList.toggle('poor', !Sim.canPay(S, B[t].cost)); } $('b-x').setAttribute('aria-pressed', tool === 'x');
    const n = {}; S.u.forEach(u => n[u.type] = (n[u.type] || 0) + 1); $('army').hidden = !S.u.length || !!tool;
    put($('army'), `<button data-t="" aria-pressed="${picked.size === S.u.length && picked.size > 0}">All soldiers <kbd>E</kbd></button>` + Object.entries(n).map(([k, c]) => `<button data-t="${k}">${c} ${c > 1 ? k === 'footman' ? 'footmen' : k + 's' : k}</button>`).join(''));
    if (sel || picked.size) info();
  }
  function info(peek) {
    const el = $('info'), t = peek || tool; let h = '';
    const act = (a, label, cost, off) => `<button data-a="${a}" ${off ? 'disabled' : ''}>${label}${cost ? `<small>${costText(cost)}</small>` : ''}</button>`;
    if (sel && !S.b.includes(sel)) sel = null; for (const id of picked) if (!S.u.some(u => u.id === id)) picked.delete(id);
    if (t === 'x') h = '<h2>Remove</h2><p>Click a building or road to take it down. You get back up to 60% of its cost.</p>';
    else if (t) h = `<h2>${B[t].name}</h2><p class="cost">${costText(B[t].cost)}</p><p>${B[t].desc}</p>${B[t].jobs ? `<p>Needs ${B[t].jobs} worker${B[t].jobs > 1 ? 's' : ''}.</p>` : ''}${t === 'gate' ? '<p>Click a wall to swap that piece for a gateway.</p>' : t === 'road' || t === 'wall' ? '<p>Drag to lay a line.</p>' : ''}`;
    else if (sel) {
      const b = sel, d = B[b.type], m = Sim.maxHp(b), up = Sim.upgradeCost(b), tower = TOWERS.includes(b.type);
      h = `<h2>${b.type === 'house' ? ['Cottage', 'Townhouse', 'Manor'][b.level - 1] : d.name}${tower ? `, level ${b.level} of ${Sim.MAX_TOWER}` : up || b.level > 1 && b.type !== 'house' ? ', level ' + b.level : ''}</h2><div class="hp"><div style="width:${Math.round(b.hp / m * 100)}%"></div></div>`;
      if (!b.linked) h += '<p class="warn">No road to the Keep.</p>'; else if (d.jobs && !b.staffed) h += '<p class="warn">Short of workers. Build more cottages.</p>';
      if (b.type === 'house') { const n = Sim.homeNeeds(S, b); h += `<p>${Math.floor(b.pop)} of ${d.pops[b.level - 1]} people.</p><p>${b.level === 3 ? 'As grand as it gets.' : n ? 'To grow it needs ' + n + '.' : b.pop < d.pops[b.level - 1] ? 'Will grow once it is full.' : 'Growing now.'}</p>`; }
      if (b.type === 'lumber' || b.type === 'quarry') h += `<p>Brings in ${(b.rate || 0).toFixed(2)} ${b.type === 'lumber' ? 'wood' : 'stone'} a second.</p>`;
      if (b.type === 'farm') h += `<p>Feeds ${d.food} people.</p>`; if (b.type === 'well') h += '<p>Serves homes within 4 tiles.</p>'; if (b.type === 'wall') h += '<p>Blocks everyone. Pick Gateway and click this wall to put a way through.</p>'; if (b.type === 'gate') h += '<p>Your people pass freely. Raiders have to break it down.</p>'; if (b.type === 'keep') h += '<p>Protect it at all costs. Its archers help a little.</p>';
      if (tower) { const s = Sim.towerStats(b); h += `<p>${Math.round(s.dmg)} damage every ${s.rate.toFixed(1)}s, reach ${s.range.toFixed(1)}.${s.slow ? ' Slows to half speed.' : ''}${s.shots > 1 ? ' Fires at two raiders at once.' : ''}</p>`; if (up) { const q = Sim.towerStats({ ...b, level: b.level + 1 }); h += `<p>Level ${b.level + 1}: ${Math.round(q.dmg)} damage, reach ${q.range.toFixed(1)}${b.level === 3 ? { arrow: ', and two arrows at once', cannon: ', and a much wider blast', frost: ', and a longer freeze' }[b.type] : ''}.</p>`; } else h += '<p>Fully upgraded.</p>'; }
      h += '<div class="row">';
      if (b.type === 'market') h += Sim.TRADES.map((x, i) => act('trade' + i, `Get ${costText(x.get)}`, x.give, !b.staffed || !Sim.canPay(S, x.give))).join('');
      if (b.type === 'barracks') { h += Object.entries(U).map(([k, u]) => act('train-' + k, u.name, u.cost, (u.level || 1) > b.level)).join(''); }
      if (up) h += act('up', b.type === 'barracks' ? 'Upgrade for knights' : `Upgrade to level ${b.level + 1}`, up, !Sim.canPay(S, up)); if (b.type !== 'keep') h += act('raze', 'Remove'); h += '</div>';
      if (b.type === 'barracks') h += `<p style="margin-top:8px">${b.queue.length ? `Training: ${b.queue.map(q => U[q].name).join(', ')} (${Math.max(0, Math.ceil(U[b.queue[0]].train - b.prog))}s)` : 'Right-click the map to set where new soldiers gather.'}</p>`;
    } else if (picked.size) {
      const us = S.u.filter(u => picked.has(u.id)), c = {}; us.forEach(u => c[u.type] = (c[u.type] || 0) + 1); const hp = us.reduce((a, u) => a + u.hp, 0) / us.reduce((a, u) => a + U[u.type].hp, 0);
      h = `<h2>${Object.entries(c).map(([k, n]) => `${n} ${U[k].name.toLowerCase().replace('man', n > 1 ? 'men' : 'man')}${n > 1 && k !== 'footman' ? 's' : ''}`).join(', ')}</h2><div class="hp"><div style="width:${Math.round(hp * 100)}%"></div></div><p><b>Click the map to send them there.</b> Click a raider to attack it. They fight anyone who comes near and heal by day.</p><div class="row">${act('home', 'Guard the Keep')}${act('drop', 'Deselect')}</div>`;
    }
    el.hidden = !h; if (h) put(el, h);
  }
  $('info').addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; audio(); let why = ''; if (a === 'drop') { picked.clear(); info(); panels(); return; } if (a === 'home') { const k = S.b.find(b => b.type === 'keep'), near = [[k.x + 1, k.y + 2.6], [k.x + 2.6, k.y + 1], [k.x + 1, k.y - .6], [k.x - .6, k.y + 1]].find(([x, y]) => { const q = S.x.occ[I(x | 0, y | 0)]; return !q; }); if (near) Sim.order(S, [...picked], ...near); sfx('order'); S.goals.army = 1; return; } if (!sel) return;
    if (a === 'up') why = Sim.upgrade(S, sel); else if (a === 'raze') { why = Sim.demolish(S, sel.x, sel.y); sel = null; info(); } else if (a.startsWith('trade')) why = Sim.trade(S, sel, +a[5]); else why = Sim.train(S, sel, a.slice(6));
    if (why) refuse(why); else sfx(a.startsWith('train') ? 'order' : ''); dirty = true; panels();
  });

  // ---- Input -----------------------------------------------------------------
  const toWorld = (sx, sy) => { const x = (sx - innerWidth / 2) / cam.z + cam.x, y = (sy - innerHeight / 2) / cam.z + cam.y, a = x / TW, b = y / TH; return unV((a + b) / 2, (b - a) / 2); };
  const toScreen = (x, y, z = 0) => { const [a, b] = P(x, y, z); return [(a - cam.x) * cam.z + innerWidth / 2, (b - cam.y) * cam.z + innerHeight / 2]; };
  const zoomAt = (f, sx = innerWidth / 2, sy = innerHeight / 2) => { const z = Math.min(2.6, Math.max(.55, cam.z * f)), k = 1 / cam.z - 1 / z; cam.x += (sx - innerWidth / 2) * k; cam.y += (sy - innerHeight / 2) * k; cam.z = z; };
  const clampCam = () => { cam.x = Math.max(-N * TW * .8, Math.min(N * TW * .8, cam.x)); cam.y = Math.max(40, Math.min(N * TH * 2 - 40, cam.y)); };
  const anchor = (t, wx, wy) => { const s = t && t !== 'x' ? B[t].size : 1; return [Math.floor(wx - (s - 1) / 2), Math.floor(wy - (s - 1) / 2)]; };
  const unitAt = (list, sx, sy, r) => { let best = null, q = r; for (const u of list) { const [x, y] = toScreen(u.x, u.y, 9), d = Math.hypot(x - sx, y - sy) / cam.z; if (d < q) { q = d; best = u; } } return best; };
  function buildingAt(sx, sy, peek) { // click on what is seen: test the drawn height, nearest first. Clicking again picks what stands behind
    const hits = []; for (const b of S.b) { const s = B[b.type].size, up = b.type === 'wall' ? 18 : b.type === 'gate' ? 34 : TOWERS.includes(b.type) ? 48 + b.level * 8 : b.type === 'keep' ? 60 : b.type === 'farm' ? 6 : 24, [x, y] = toScreen(b.x + s / 2, b.y + s / 2), dx = Math.abs(sx - x) / cam.z, dy = (sy - y) / cam.z, half = s * TW * (TOWERS.includes(b.type) ? .55 : .9); if (dx < half && dy < s * TH * (1 - dx / (s * TW)) && dy > -up - s * TH * (1 - dx / (s * TW)) * .6) hits.push(b); }
    hits.sort((a, b) => depth(b) - depth(a)); return hits[peek ? 0 : (hits.indexOf(sel) + 1) % hits.length] || null;
  }
  function useTool(x, y, again) {
    const hadRoad = tool === 'wall' && Sim.inside(x, y) && S.road[I(x, y)];
    if (tool === 'x') { const why = Sim.demolish(S, x, y); if (why) { if (!again) refuse(why); } else { sfx('razed'); dirty = true; } panels(); return; }
    const why = Sim.place(S, tool, x, y); if (why) { if (!again) refuse(why); } else { dirty = true; if (hadRoad) say('That wall blocks a road. Put a gateway (G) on it to let people through'); } panels();
  }
  function muster(type) { // select every soldier, or all of one kind
    tool = null; sel = null; picked.clear(); S.u.forEach(u => (!type || u.type === type) && picked.add(u.id)); if (!S.u.length) refuse('No soldiers yet. Build a barracks'); info(); panels(); cv.focus({ preventScroll: true });
  }
  function command(sx, sy) {
    const foe = unitAt(S.e, sx, sy, 20), [x, y] = foe ? [foe.x, foe.y] : toWorld(sx, sy); if (!Sim.inside(x | 0, y | 0) || x < 0 || y < 0) return;
    if (picked.size) { S.goals.army = 1; if (!Sim.order(S, [...picked], x, y, foe ? foe.id : 0)) say('Something is in the way. They’ll get as close as they can'); rings.push({ x, y, t: 0, c: foe ? '#ff6a4d' : '#fbefdc' }); sfx('order'); } else if (sel?.type === 'barracks') { sel.rally = [x, y]; rings.push({ x, y, t: 0, c: '#ffd46b' }); sfx('order'); }
  }
  const touches = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', e => {
    if (!playing) return; audio(); cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); const touch = e.pointerType === 'touch', [wx, wy] = toWorld(e.clientX, e.clientY); hover = [wx, wy];
    if (touch) { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { drag = null; const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; } }
    if (e.button === 1 || e.button === 0 && held.has(' ')) { drag = { kind: 'pan', x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
    if (e.button === 2 || e.button === 0 && e.ctrlKey) { if (tool) pickTool(null); else command(e.clientX, e.clientY); return; }
    if (e.button) return;
    if (tool && !touch) { const [x, y] = anchor(tool, wx, wy); useTool(x, y); drag = { kind: 'paint', x, y }; }
    else drag = { kind: touch ? 'tap' : 'box', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, add: e.shiftKey };
  });
  cv.addEventListener('pointermove', e => {
    if (!playing) return; hover = toWorld(e.clientX, e.clientY);
    if (touches.has(e.pointerId)) { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; } }
    if (!drag) return;
    if (drag.kind === 'paint') { if (!['road', 'wall', 'x'].includes(tool)) return; const [x, y] = anchor(tool, ...hover); while (drag.x !== x || drag.y !== y) { if (Math.abs(x - drag.x) > Math.abs(y - drag.y)) drag.x += Math.sign(x - drag.x); else drag.y += Math.sign(y - drag.y); useTool(drag.x, drag.y, true); } return; }
    if (Math.hypot(e.clientX - (drag.x0 ?? drag.x), e.clientY - (drag.y0 ?? drag.y)) > 6) drag.far = true;
    if (drag.kind === 'pan' || drag.kind === 'tap' && drag.far) { cam.x -= (e.clientX - drag.x) / cam.z; cam.y -= (e.clientY - drag.y) / cam.z; }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const lift = e => {
    touches.delete(e.pointerId); pinch = 0; const d = drag; drag = null; if (!d || !playing || e.type === 'pointercancel') return;
    if (d.kind === 'box' && d.far) { const [x0, x1] = [d.x0, e.clientX].sort((a, b) => a - b), [y0, y1] = [d.y0, e.clientY].sort((a, b) => a - b); if (!d.add) picked.clear(); for (const u of S.u) { const [x, y] = toScreen(u.x, u.y, 8); if (x > x0 && x < x1 && y > y0 && y < y1) picked.add(u.id); } if (picked.size) sel = null; info(); panels(); return; }
    if (d.kind !== 'box' && d.kind !== 'tap' || d.far) return;
    if (tool) { useTool(...anchor(tool, ...toWorld(e.clientX, e.clientY))); return; }
    const u = unitAt(S.u, e.clientX, e.clientY, 18);
    if (u && !(d.kind === 'tap' && picked.has(u.id))) { if (!d.add) picked.clear(); picked.add(u.id); if (e.detail > 1) S.u.forEach(o => o.type === u.type && picked.add(o.id)); sel = null; } else if (picked.size && (unitAt(S.e, e.clientX, e.clientY, 20) || !buildingAt(e.clientX, e.clientY, true))) { command(e.clientX, e.clientY); return; } else { sel = buildingAt(e.clientX, e.clientY); picked.clear(); }
    info(); panels();
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('pointerleave', () => { if (!drag) hover = null; });
  cv.addEventListener('dblclick', e => { if (!playing || tool) return; const u = unitAt(S.u, e.clientX, e.clientY, 14); if (u) { S.u.forEach(o => o.type === u.type && picked.add(o.id)); info(); } });
  addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
  let wheelMouse = 0;
  cv.addEventListener('wheel', e => { // mouse wheels zoom; trackpads scroll the map and pinch to zoom
    e.preventDefault(); if (!playing) return; const now = performance.now(); if (e.deltaMode === 1 || !e.deltaX && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY) && Math.abs(e.wheelDeltaY || 0) % 120 === 0 && now - trackpad > 400) wheelMouse = now; else if (!e.ctrlKey) trackpad = now;
    if (e.ctrlKey) zoomAt(Math.exp(-e.deltaY * .01), e.clientX, e.clientY); else if (wheelMouse === now) zoomAt(e.deltaY < 0 ? 1.13 : 1 / 1.13, e.clientX, e.clientY); else { cam.x += e.deltaX / cam.z; cam.y += e.deltaY / cam.z; }
  }, { passive: false }); let trackpad = 0;
  const held = new Set();
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (playing && $('veil').hidden && !e.repeat) quickSave(); return; }
    if (!playing || !$('veil').hidden) { if (e.key === 'Escape' && playing && !S.over) resume(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === ' ' && e.target.tagName === 'BUTTON') return; if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); if (e.repeat && k !== '[' && k !== ']') return; held.add(k); audio();
    const n = KEYS.indexOf(k); if (n >= 0 && k.length === 1) return pickTool(tool === BUILD[n] ? null : BUILD[n]);
    if (k === 'x') pickTool(tool === 'x' ? null : 'x'); else if (k === 'f') setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1); else if (k === ']') zoomAt(1.15); else if (k === '[') zoomAt(1 / 1.15); else if (k === 'h') { const b = S.b.find(b => b.type === 'keep'); b && look(b.x + 1, b.y + 1); }
    else if (k === 'e') muster(); else if (k === 'q') turn(-1); else if (k === 'r') turn(1); else if (k === 'v') seeThrough(); else if (k === 'u' && sel) { const why = Sim.upgrade(S, sel); if (why) refuse(why); dirty = true; panels(); } else if (k === 'escape') { if (tool) pickTool(null); else if (sel || picked.size) { sel = null; picked.clear(); info(); } else menu(); }
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === ' ' && held.has(' ') && playing && $('veil').hidden && drag?.kind !== 'pan') setSpeed(speed ? 0 : lastSpeed); held.delete(k); }); addEventListener('blur', () => held.clear());
  for (const k of [0, 1, 2, 4]) $('s' + k).onclick = () => { setSpeed(k); cv.focus({ preventScroll: true }); }; $('menu').onclick = menu; $('save').onclick = () => { audio(); saveScreen(); }; $('early').onclick = () => { audio(); Sim.callEarly(S); if (!speed) setSpeed(lastSpeed); cv.focus({ preventScroll: true }); panels(); };
  $('turnL').onclick = () => turn(-1); $('turnR').onclick = () => turn(1); $('ghost').onclick = seeThrough; $('army').onclick = e => { const b = e.target.closest('button'); if (b) { audio(); muster(b.dataset.t); } };
  const mc = $('mini').querySelector('canvas'), mg = mc.getContext('2d'); let mdown = false; const mlook = e => { const r = mc.getBoundingClientRect(); cam.x = ((e.clientX - r.left) / r.width - .5) * N * 64; cam.y = (e.clientY - r.top) / r.height * N * 32; }; mc.onpointerdown = e => { mdown = true; mc.setPointerCapture(e.pointerId); mlook(e); }; mc.onpointermove = e => mdown && mlook(e); mc.onpointerup = () => mdown = false;

  // ---- Events from the simulation become sound, sparks and words -------------
  const puff = (x, y, n, col, o = {}) => { if (parts.length < 500) for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (o.v || 24) * (.4 + Math.random()); parts.push({ x, y, z: o.z ?? 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5, vz: (o.up ?? 30) * Math.random(), g: o.g ?? 90, r: (o.r || 2.4) * (.6 + Math.random() * .8), life: o.life || .6, age: 0, col: Array.isArray(col) ? col[i % col.length] : col }); } };
  const float = (x, y, text, col = '#ffe08a') => parts.push({ x, y, z: 24, vx: 0, vy: 0, vz: 22, g: 0, life: 1.1, age: 0, text, col });
  function events() {
    for (const e of S.x.events) {
      if (e.type === 'built') { dirty = true; sfx('built'); puff(e.x, e.y, 10, '#e6d3b0', { z: 2, up: 14, r: 3.4 }); } else if (e.type === 'cleared') { dirty = true; } else if (e.type === 'razed') puff(e.x, e.y, 14, '#d9c6ae', { r: 4 }); else if (e.type === 'grew') { sfx('grew'); puff(e.x, e.y, 12, ['#ffd46b', '#fbefdc'], { z: 34, up: 40 }); float(e.x, e.y, 'Home grew'); }
      else if (e.type === 'shot') sfx(e.kind); else if (e.type === 'boom') { sfx(e.kind === 'cannon' ? 'boom' : 'frost'); puff(e.x, e.y, e.kind === 'cannon' ? 14 : 9, e.kind === 'cannon' ? ['#ffb14a', '#ff6a3c', '#6b5a68'] : ['#c9f7fa', '#7fd6e4'], { v: 42, r: 3.2 }); }
      else if (e.type === 'clash') { sfx('clash'); puff(e.x, e.y, 2, '#fff3c8', { life: .25, r: 1.4, z: 12 }); } else if (e.type === 'thud') { sfx('thud'); puff(e.x, e.y, 3, '#d9c6ae', { z: 14 }); } else if (e.type === 'slain') { sfx('slain'); puff(e.x, e.y, 9, ['#8fbf5a', '#5fae57', '#7d4a92']); float(e.x, e.y, '+' + e.gold); } else if (e.type === 'fell') { sfx('slain'); puff(e.x, e.y, 9, ['#e2452f', '#dfe3ee']); }
      else if (e.type === 'heal') puff(e.x, e.y, 6, '#a8ff8a', { up: 34, g: 0, z: 16 }); else if (e.type === 'ruined') { dirty = true; sfx('ruined'); puff(e.x, e.y, 40, ['#d9c6ae', '#8a5638', '#6b5a68', '#ff8a2b'], { v: 60, up: 80, r: 4, life: 1 }); if (!calm) shake = e.what === 'keep' ? 14 : 5; say(`${B[e.what].name} destroyed`, 'bad'); }
      else if (e.type === 'trained') { sfx('trained'); S.goals.trained = 1; } else if (e.type === 'night') { sfx('night'); say(`Night ${e.day}`, 'big'); } else if (e.type === 'dawn') { sfx('dawn'); say(`Dawn. The town gives ${e.gold} gold`, 'big'); keepSave(); const n = e.day + 1; if (n === 4 || n === 8) say('Raiders have found another way in. Check the red trails', 'bad'); } else if (e.type === 'bonus') { sfx('bonus'); if (e.gold) say(`+${e.gold} gold for bravery`); } else if (e.type === 'won') { sfx('won'); setTimeout(() => ending(true), 900); } else if (e.type === 'lost') { sfx('lost'); setTimeout(() => ending(false), 1500); }
    }
    S.x.events.length = 0;
  }

  // ---- Townsfolk: just for show ----------------------------------------------
  function townsfolk(dt) {
    const want = S.phase === 'day' ? Math.min(36, Math.ceil(S.x.eco.pop * .4)) : 0;
    if (folk.length < want && Math.random() < dt * 5) { const h = S.b.filter(b => b.type === 'house' && b.linked && b.pop >= 1); if (h.length) { const b = h[Math.random() * h.length | 0], r = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => [b.x + x, b.y + y]).filter(([x, y]) => Sim.inside(x, y) && S.x.linked[I(x, y)]); if (r.length) { const [x, y] = r[Math.random() * r.length | 0]; folk.push({ id: Math.random() * 1e4 | 0, type: 'villager', x: x + .5, y: y + .5, cx: x, cy: y, lx: b.x, ly: b.y, life: 20 + Math.random() * 40, dir: 1, mv: 1, ox: Math.random() * .4 - .2, oy: Math.random() * .4 - .2 }); } } }
    for (const f of folk) { f.life -= dt * (want ? 1 : 8); if (!S.x.linked[I(f.cx, f.cy)]) { [f.cx, f.cy, f.lx, f.ly] = [f.lx, f.ly, f.cx, f.cy]; if (!S.x.linked[I(f.cx, f.cy)]) { f.life = 0; continue; } } const tx = f.cx + .5 + f.ox, ty = f.cy + .5 + f.oy, d = Math.hypot(tx - f.x, ty - f.y), s = dt * (want ? .7 : 1.4); if (d < s) { const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [f.cx + x, f.cy + y]).filter(([x, y]) => Sim.inside(x, y) && S.x.linked[I(x, y)]), fwd = o.filter(([x, y]) => x !== f.lx || y !== f.ly), c = (fwd.length ? fwd : o); f.lx = f.cx; f.ly = f.cy; if (c.length) [f.cx, f.cy] = c[Math.random() * c.length | 0]; else f.life = 0; } else { f.x += (tx - f.x) / d * s; f.y += (ty - f.y) / d * s; Sim.face(f, tx, ty); } }
    folk = folk.filter(f => f.life > 0);
  }

  // ---- Drawing ----------------------------------------------------------------
  function rebuild() {
    dirty = false; objs = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = S.tiles[I(x, y)], h = (x * 7 + y * 13 + x * y) % 11; if (t === Sim.TREE) objs.push({ d: corner(x, y)[0] + corner(x, y)[1] + 1, x, y, s: Art.sprite('tree', h % 4), j: (h - 5) * .9 }); else if (t === Sim.ROCK) objs.push({ d: corner(x, y)[0] + corner(x, y)[1] + 1, x, y, s: Art.sprite('rock', h % 3), j: 0 }); }
    for (const b of S.b) objs.push({ d: depth(b), x: b.x, y: b.y, b, j: 0 }); objs.sort((a, b) => a.d - b.d); routes = S.phase === 'day' ? Sim.gatesFor(S.day).map(g => Sim.route(S, g)) : []; mini0 = null;
  }
  // A gateway faces across the wall it stands in, or along its road when it stands alone
  function gateWay(x, y) { const bar = (a, b) => Sim.inside(a, b) && Sim.BARS.includes(S.x.map.get(S.x.occ[I(a, b)])?.type), way = (a, b) => Sim.inside(a, b) && S.road[I(a, b)]; const ax = bar(x - 1, y) + bar(x + 1, y), ay = bar(x, y - 1) + bar(x, y + 1); let alongX = ax !== ay ? ay > ax : !!(way(x - 1, y) || way(x + 1, y)); return +(rot % 2 ? !alongX : alongX); }
  const art = b => b.type === 'gate' ? Art.sprite('gate', gateWay(b.x, b.y)) : Art.forBuilding(b);
  const glow = document.createElement('canvas'); glow.width = glow.height = 128; { const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffcf7ab0'); r.addColorStop(.4, '#ff9e4a48'); r.addColorStop(1, '#ff8a2b00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const diamond = (x, y, s, fill, stroke) => { ctx.beginPath(); ctx.moveTo(...P(x, y)); ctx.lineTo(...P(x + s, y)); ctx.lineTo(...P(x + s, y + s)); ctx.lineTo(...P(x, y + s)); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } };
  const reach = (x, y, r, c) => { const [a, b] = P(x, y); ctx.beginPath(); ctx.ellipse(a, b, r * TW * 1.414, r * TH * 1.414, 0, 0, 7); ctx.fillStyle = c + '22'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); };
  const bar = (x, y, w, f, c) => { ctx.fillStyle = '#1d142ecc'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); ctx.fillStyle = c; ctx.fillRect(x - w / 2, y, w * Math.max(0, f), 3); };
  function draw(dt) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8fd0d8'); sky.addColorStop(1, '#4d93ad'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    shake = Math.max(0, shake - dt * 20); const z = cam.z * dpr, sx = shake ? (Math.random() - .5) * shake : 0; ctx.setTransform(z, 0, 0, z, (W / 2 + sx) * dpr - cam.x * z, (H / 2) * dpr - cam.y * z);
    ctx.drawImage(ground.c, -ground.ox, -ground.oy, ground.w, ground.h);
    const x0 = cam.x - W / 2 / cam.z - 80, x1 = cam.x + W / 2 / cam.z + 80, y0 = cam.y - H / 2 / cam.z - 60, y1 = cam.y + H / 2 / cam.z + 120, seen = (x, y) => { const [a, b] = P(x, y); return a > x0 && a < x1 && b > y0 && b < y1; };
    const put = (s, x, y, j = 0, size = 1) => { const [a, b] = Art.P(...corner(x, y, size)); ctx.drawImage(s.c, a - s.ox + j, b - s.oy, s.w, s.h); };
    // Water glints
    ctx.fillStyle = '#d8f6f3'; for (let i = 0; i < N * N; i += 3) if (S.tiles[i] === Sim.WATER) { const x = i % N, y = i / N | 0; if (!seen(x, y)) continue; const w = Math.sin(clock * 1.3 + i * 1.7), [a, b] = P(x + .5, y + .5); if (w > .1) { ctx.globalAlpha = w * .6; ctx.beginPath(); ctx.ellipse(a + Math.sin(i) * 9, b + Math.cos(i * 3) * 4, 6 * w, 1.1, 0, 0, 7); ctx.fill(); } } ctx.globalAlpha = 1;
    // Roads, joined into one ribbon
    ctx.lineCap = 'round'; const rd = (x, y) => Sim.inside(x, y) && (S.road[I(x, y)] || S.tiles[I(x, y)] === Sim.BRIDGE || isGate(I(x, y))); const isGate = k => S.x.map.get(S.x.occ[k])?.type === 'gate'; ctx.beginPath(); for (let i = 0; i < N * N; i++) if ((S.road[i] || isGate(i)) && S.tiles[i] !== Sim.BRIDGE) { const x = i % N, y = i / N | 0; if (!seen(x, y)) continue; const c = P(x + .5, y + .5); let n = 0; for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (rd(x + dx, y + dy)) { ctx.moveTo(...c); ctx.lineTo(...P(x + .5 + dx / 2, y + .5 + dy / 2)); n++; } if (!n) { ctx.moveTo(...c); ctx.lineTo(c[0] + .1, c[1]); } }
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#a97f55'; ctx.lineWidth = 21; ctx.stroke(); ctx.strokeStyle = '#dfc08d'; ctx.lineWidth = 17; ctx.stroke(); ctx.strokeStyle = '#ecd3a4'; ctx.lineWidth = 6; ctx.stroke();
    // Raider gates
    S.gates.forEach(([x, y], i) => { const on = Sim.gatesFor(S.day).includes(i), [a, b] = P(x + .5, y + .5); ctx.fillStyle = on ? '#3a1836d0' : '#3a183655'; ctx.beginPath(); ctx.ellipse(a, b, 25, 12, 0, 0, 7); ctx.fill(); if (on) { ctx.fillStyle = '#a23ab0'; ctx.globalAlpha = .4 + Math.sin(clock * 3) * .15; ctx.beginPath(); ctx.ellipse(a, b, 15, 7, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } });
    // Where raiders will walk
    if (S.phase === 'day' && playing) { ctx.setLineDash([7, 9]); ctx.lineDashOffset = calm ? 0 : -clock * 22; ctx.lineWidth = 4; for (const r of routes) { ctx.beginPath(); r.forEach(([x, y], i) => i ? ctx.lineTo(...P(x + .5, y + .5)) : ctx.moveTo(...P(x + .5, y + .5))); ctx.strokeStyle = '#7a1f2c80'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ff5a43'; ctx.lineWidth = 3; ctx.stroke(); } ctx.setLineDash([]); }
    // Things drawn flat under the town
    if (sel) { const s = B[sel.type].size, [mx, my] = Sim.mid(sel); diamond(sel.x, sel.y, s, '#fbefdc44', '#fbefdc'); if (TOWERS.includes(sel.type)) reach(mx, my, Sim.towerStats(sel).range, '#ffd46b'); if (B[sel.type].reach) diamond(sel.x - B[sel.type].reach, sel.y - B[sel.type].reach, B[sel.type].reach * 2 + s, '#fbefdc22', '#fbefdc'); if (sel.rally) { const [a, b] = P(...sel.rally); ctx.strokeStyle = '#6b3a2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a, b - 22); ctx.stroke(); ctx.fillStyle = '#ffd46b'; ctx.beginPath(); ctx.moveTo(a, b - 22); ctx.lineTo(a + 13, b - 17); ctx.lineTo(a, b - 12); ctx.fill(); } }
    const peek = (tool || picked.size) && hover && !drag ? (() => { const v = V(...hover), p = Art.P(...v); return [p[0], p[1], v[0] + v[1]]; })() : null; // things in front of the pointer fade while you aim
    let ghost = null; if (tool && hover && !drag?.far) { const [x, y] = anchor(tool, ...hover); if (Sim.inside(x, y)) { if (tool === 'x') diamond(x, y, 1, '#e2452f77', '#ff6a4d'); else { const why = Sim.canPlace(S, tool, x, y), d = B[tool], s = d.size; if (d.range) reach(x + .5, y + .5, d.range, why ? '#ff6a4d' : '#ffd46b'); if (d.reach) { diamond(x - d.reach, y - d.reach, d.reach * 2 + s, '#fbefdc22', '#fbefdc'); if (tool === 'well' || tool === 'market') for (const b of S.b) if (b.type === 'house' && Math.max(Math.abs(b.x - x), Math.abs(b.y - y)) <= d.reach) diamond(b.x, b.y, 1, '#ffd46b88', '#ffd46b'); } diamond(x, y, s, why ? '#e2452f77' : '#c8f59a88', why ? '#ff6a4d' : '#fbefdc'); const n = tool === 'lumber' ? Sim.inReach(S, x, y, 2, Sim.TREE) : tool === 'quarry' ? Sim.inReach(S, x, y, 2, Sim.ROCK) : 0; ghost = { x, y, s, why, note: why || (n ? `${Math.min(n, tool === 'lumber' ? 10 : 8)} of ${tool === 'lumber' ? '10 trees' : '8 rocks'}` : '') || (!['road', 'wall', 'gate', ...TOWERS].includes(tool) && !Sim.roadside(S, x, y, s) ? 'Needs a road beside it' : '') }; } } }
    for (const u of S.u) if (picked.has(u.id)) { const [a, b] = P(u.x, u.y); ctx.beginPath(); ctx.ellipse(a, b, 9, 4.5, 0, 0, 7); ctx.strokeStyle = '#c8ff8f'; ctx.lineWidth = 2; ctx.stroke(); }
    rings = rings.filter(r => (r.t += dt) < .5); for (const r of rings) { const [a, b] = P(r.x, r.y); ctx.beginPath(); ctx.ellipse(a, b, 18 * (1 - r.t * 1.6), 9 * (1 - r.t * 1.6), 0, 0, 7); ctx.strokeStyle = r.c; ctx.lineWidth = 3; ctx.stroke(); }
    // Everything that stands up, back to front
    const live = [...S.u, ...S.e, ...folk].filter(u => seen(u.x, u.y)); for (const u of live) { const v = V(u.x, u.y); u.vd = v[0] + v[1]; u.face = facing(u); } live.sort((a, b) => a.vd - b.vd); let j = 0;
    const one = u => { const p = P(u.x, u.y); u.swingT = U[u.type] ? Math.max(0, .22 - (S.t - (u.swing ?? -9))) : u.swing; Art.person(ctx, u, p[0], p[1], clock); };
    const covers = o => { const s = o.b ? B[o.b.type].size : 1, [a, b] = Art.P(...corner(o.x, o.y, s)), up = o.b?.type === 'keep' ? 100 : 62; return Math.abs(peek[0] - a) < s * TW && peek[1] < b + s * TH && peek[1] > b - up; };
    if (ghost && tool !== 'road') { const o = { d: corner(ghost.x, ghost.y, ghost.s)[0] + corner(ghost.x, ghost.y, ghost.s)[1] + ghost.s, ghost: 1, x: ghost.x, y: ghost.y }; let k = objs.findIndex(q => q.d > o.d); if (k < 0) k = objs.length; paint([...objs.slice(0, k), o, ...objs.slice(k)]); } else paint(objs);
    function paint(list) {
      for (const o of list) {
        const mid = o.d - (o.b && B[o.b.type].size === 2 ? 1 : .5); while (j < live.length && live[j].vd < mid + .5) one(live[j++]);
        if (!seen(o.x, o.y)) continue;
        const fade = o.ghost ? 1 : ghostly && o.b?.type !== 'keep' ? .28 : peek && o.d > peek[2] + .6 && covers(o) ? .35 : 1; if (ghostly && o.b) diamond(o.x, o.y, B[o.b.type].size, null, '#fbefdc99'); ctx.globalAlpha = fade;
        if (o.ghost) { ctx.globalAlpha = .65; put(tool === 'house' ? Art.sprite('house1') : Art.sprite(tool, tool === 'gate' ? gateWay(o.x, o.y) : TOWERS.includes(tool) ? 1 : 0), o.x, o.y, 0, B[tool].size); ctx.globalAlpha = 1; continue; }
        if (o.b) { const b = o.b, age = S.t - b.born, k = age < .3 && b.born ? .5 + age / .6 : 1; if (k < 1) { const [a, c] = Art.P(...corner(b.x, b.y, B[b.type].size)), s = art(b), m = B[b.type].size * TH; ctx.save(); ctx.translate(a, c + m * 1.5); ctx.scale(1, k); ctx.drawImage(s.c, -s.ox, -s.oy - m * 1.5, s.w, s.h); ctx.restore(); } else put(art(b), b.x, b.y, S.t - (b.hit ?? -9) < .1 ? 1.5 : 0, B[b.type].size); }
        else put(o.s, o.x, o.y, o.j); ctx.globalAlpha = 1;
      }
      while (j < live.length) one(live[j++]);
      ctx.globalAlpha = .38; for (const u of live) one(u); ctx.globalAlpha = 1; // a faint second pass shows people through whatever hides them
    }
    // Keep banner
    const keep = S.b.find(b => b.type === 'keep'); if (keep) { const [a, b] = P(keep.x + 1, keep.y + 1, 92); ctx.strokeStyle = '#5b3a30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b + 2); ctx.lineTo(a, b - 22); ctx.stroke(); ctx.fillStyle = '#ffd46b'; ctx.beginPath(); ctx.moveTo(a, b - 22); const f = calm ? 0 : Math.sin(clock * 5) * 2.5; ctx.quadraticCurveTo(a + 9, b - 25 + f, a + 20, b - 20 - f); ctx.lineTo(a + 14, b - 15); ctx.lineTo(a + 20, b - 9 - f); ctx.quadraticCurveTo(a + 9, b - 13 + f, a, b - 10); ctx.fill(); }
    for (const p of S.shots) { const q = Math.hypot(p.tx - p.x, p.ty - p.y), f = Math.min(1, q / p.d0), z = p.z0 * f + 8 * (1 - f) + Math.sin(f * 3.14) * (p.kind === 'cannon' ? 26 : 10), [a, b] = P(p.x, p.y, z); if (p.kind === 'arrow') { const [c, d] = P(p.tx, p.ty, 8), l = Math.hypot(c - a, d - b) || 1; ctx.strokeStyle = '#5b3a30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a - (c - a) / l * 9, b - (d - b) / l * 9); ctx.stroke(); } else { ctx.fillStyle = p.kind === 'cannon' ? '#2a2230' : '#c9f7fa'; ctx.beginPath(); ctx.arc(a, b, p.kind === 'cannon' ? 4.4 : 3.6, 0, 7); ctx.fill(); } }
    // Chimney smoke
    if (!calm && speed && Math.random() < dt * 5) { const h = S.b.filter(b => b.type === 'house' && b.pop >= 2); if (h.length) { const b = h[Math.random() * h.length | 0]; parts.push({ x: smoke(b)[0], y: smoke(b)[1], z: [40, 56, 68][b.level - 1], vx: 5, vy: 0, vz: 13, g: 0, r: 3.4, life: 2, age: 0, col: '#f3ece6', soft: 1 }); } }
    for (const e of S.e) if (e.slow > 0) { const [a, b] = P(e.x, e.y); ctx.beginPath(); ctx.ellipse(a, b, 9, 4.5, 0, 0, 7); ctx.fillStyle = '#8fe6f277'; ctx.fill(); }
    // Night falls over the painting, then lamps are lit
    const target = S.phase === 'night' ? 1 : S.timer < 8 && playing ? .45 * (1 - S.timer / 8) : 0; dusk += (target - dusk) * Math.min(1, dt * 1.6);
    if (dusk > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = dusk; ctx.fillStyle = '#7272bd'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const lamp = (x, y, z, r, k = 1) => { if (!seen(x, y)) return; const [a, b] = P(x, y, z); ctx.globalAlpha = dusk * k; ctx.drawImage(glow, a - r, b - r * .8, r * 2, r * 1.6); }; for (const b of S.b) { if (Sim.BARS.includes(b.type) || b.type === 'well') continue; const [x, y] = Sim.mid(b); lamp(x, y, 4, b.type === 'keep' ? 120 : TOWERS.includes(b.type) ? 52 : 42, b.type === 'house' ? .5 + b.pop / 20 : .7); } for (const e of S.e) if (e.type === 'torch') lamp(e.x, e.y, 24, 34 + Math.sin(clock * 9 + e.id) * 3); ctx.restore(); }
    ctx.globalAlpha = 1;
    for (const p of parts) { p.age += dt; p.z += p.vz * dt; p.vz -= p.g * dt; if (p.z < 0) { p.z = 0; p.vz = 0; } p.px = (p.px || 0) + p.vx * dt; p.py = (p.py || 0) + p.vy * dt; const [a, b] = P(p.x, p.y, p.z), f = 1 - p.age / p.life; if (f <= 0) continue; ctx.globalAlpha = p.soft ? f * .4 : Math.min(1, f * 1.6); ctx.fillStyle = p.col; if (p.text) { ctx.font = '800 13px "Alegreya Sans",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#2c1826'; ctx.strokeText(p.text, a, b); ctx.fillText(p.text, a, b); } else { ctx.beginPath(); ctx.arc(a + p.px, b + p.py, p.soft ? p.r * (2 - f) : p.r * (.4 + f * .6), 0, 7); ctx.fill(); } }
    parts = parts.filter(p => p.age < p.life); ctx.globalAlpha = 1;
    // Health and warnings stay readable at night
    for (const e of S.e) if (e.hp < e.max) { const [a, b] = P(e.x, e.y, e.type === 'boss' ? 64 : e.type === 'brute' ? 42 : e.type === 'ram' ? 38 : 27); bar(a, b, e.type === 'boss' ? 46 : 18, e.hp / e.max, '#ff6a4d'); }
    for (const u of S.u) if (u.hp < U[u.type].hp || picked.has(u.id)) { const [a, b] = P(u.x, u.y, u.type === 'knight' ? 38 : 28); bar(a, b, 18, u.hp / U[u.type].hp, '#a6e86a'); }
    for (const b of S.b) { const [mx, my] = Sim.mid(b), m = Sim.maxHp(b), [a, c] = P(mx, my, b.type === 'keep' ? 122 : TOWERS.includes(b.type) ? 78 : 52); if (b.hp < m - 1) bar(a, c, b.type === 'keep' ? 64 : 28, b.hp / m, b.hp / m > .4 ? '#ffd46b' : '#ff6a4d'); if (playing && !tool && TOWERS.includes(b.type) && b.staffed && b !== sel && Sim.upgradeCost(b) && Sim.canPay(S, Sim.upgradeCost(b))) { const y = c - 8 - b.level * 8 + 8 + (calm ? 0 : Math.sin(clock * 3 + b.id) * 1.5); ctx.beginPath(); ctx.moveTo(a, y - 8); ctx.lineTo(a + 8, y); ctx.lineTo(a + 3.4, y); ctx.lineTo(a + 3.4, y + 7); ctx.lineTo(a - 3.4, y + 7); ctx.lineTo(a - 3.4, y); ctx.lineTo(a - 8, y); ctx.closePath(); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2c1826'; ctx.stroke(); ctx.fillStyle = '#ffd46b'; ctx.fill(); }
      if (playing && (!b.linked || B[b.type].jobs && !b.staffed)) { const y = c - 10 + (calm ? 0 : Math.sin(clock * 3) * 2); ctx.fillStyle = '#2c1826'; ctx.beginPath(); ctx.arc(a, y, 9, 0, 7); ctx.fill(); ctx.strokeStyle = '#ff9c86'; ctx.lineWidth = 1.6; ctx.stroke(); if (!b.linked) { ctx.strokeStyle = '#ecd3a4'; ctx.lineWidth = 3; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(a - 5, y + 3); ctx.lineTo(a + 5, y - 3); ctx.stroke(); ctx.setLineDash([]); } else { ctx.fillStyle = '#ecd3a4'; ctx.beginPath(); ctx.arc(a, y - 2.4, 2.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(a, y + 5, 4.4, Math.PI, 0); ctx.fill(); } } }
    if (ghost?.note) { const [a, b] = P(ghost.x + ghost.s / 2, ghost.y + ghost.s / 2, TOWERS.includes(tool) ? 82 : 60); ctx.font = `700 ${15 / cam.z}px "Alegreya Sans",sans-serif`; ctx.textAlign = 'center'; const w = ctx.measureText(ghost.note).width + 14 / cam.z, h = 22 / cam.z; ctx.fillStyle = ghost.why ? '#b92f22' : '#2c1826'; ctx.fillRect(a - w / 2, b - h * .72, w, h); ctx.fillStyle = '#fff'; ctx.fillText(ghost.note, a, b); }
    if (!tool && !picked.size && hover && !drag && playing) { const [hx, hy] = toScreen(...hover), b = unitAt(S.u, hx, hy, 18) ? null : buildingAt(hx, hy, true); cv.style.cursor = b || unitAt(S.u, hx, hy, 18) ? 'pointer' : ''; if (b && b !== sel && Sim.upgradeCost(b)) { const [a, y] = P(...Sim.mid(b), -20), t = `${B[b.type].name}, level ${b.level}. Click to upgrade`; ctx.font = `700 ${15 / cam.z}px "Alegreya Sans",sans-serif`; ctx.textAlign = 'center'; const w = ctx.measureText(t).width + 14 / cam.z, h = 22 / cam.z; ctx.fillStyle = '#2c1826'; ctx.fillRect(a - w / 2, y - h * .72, w, h); ctx.fillStyle = '#fff'; ctx.fillText(t, a, y); } } else cv.style.cursor = tool || picked.size ? 'crosshair' : '';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (drag?.kind === 'box' && drag.far) { ctx.strokeStyle = '#c8ff8f'; ctx.fillStyle = '#c8ff8f22'; ctx.lineWidth = 2; const r = [drag.x0, drag.y0, drag.x - drag.x0, drag.y - drag.y0]; ctx.fillRect(...r); ctx.strokeRect(...r); }
  }
  const smoke = b => { const [x, y] = corner(b.x, b.y); return unV(x + .33, y + .4); };
  let mini0 = null;
  function drawMini() {
    if (!mini0) { mini0 = document.createElement('canvas'); mini0.width = 300; mini0.height = 160; const g = mini0.getContext('2d'); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = I(x, y), t = S.tiles[k]; g.fillStyle = S.road[k] ? '#ecd3a4' : ['#8cc85a', '#3a9fb3', '#a79ca8', '#3f8a45', '#c99763'][t]; const [cx, cy] = corner(x, y), a = 150 + (cx - cy) * 4.4, b = 4 + (cx + cy) * 2.24; g.beginPath(); g.moveTo(a, b - .4); g.lineTo(a + 4.8, b + 2.24); g.lineTo(a, b + 4.9); g.lineTo(a - 4.8, b + 2.24); g.fill(); } }
    mg.clearRect(0, 0, 300, 160); mg.drawImage(mini0, 0, 0); const dot = (wx, wy, r, c) => { const [x, y] = V(wx, wy); mg.fillStyle = c; mg.fillRect(150 + (x - y) * 4.4 - r / 2, 4 + (x + y) * 2.24 - r / 2, r, r); };
    for (const b of S.b) dot(...Sim.mid(b), b.type === 'keep' ? 13 : B[b.type].size > 1 ? 9 : 6, TOWERS.includes(b.type) ? '#4f6f9c' : Sim.BARS.includes(b.type) ? '#6b5a68' : '#d8452e'); for (const u of S.u) dot(u.x, u.y, 5, '#fff'); for (const e of S.e) dot(e.x, e.y, 6, '#5c1f80');
    const w = innerWidth / cam.z / (N * 64) * 300, h = innerHeight / cam.z / (N * 32) * 152; mg.strokeStyle = '#fbefdc'; mg.lineWidth = 2; mg.strokeRect(150 + cam.x / (N * 64) * 300 - w / 2, 4 + cam.y / (N * 32) * 152 - h / 2, w, h);
  }

  // ---- Main loop ---------------------------------------------------------------
  let slow = 0;
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; tick(dt); requestAnimationFrame(frame);
  }
  function tick(dt) {
    if (!S) return; clock += dt * (calm ? .4 : 1);
    if (playing && $('veil').hidden) {
      const v = 620 * dt / cam.z, h = k => held.has(k); if (h('a') || h('arrowleft')) cam.x -= v; if (h('d') || h('arrowright')) cam.x += v; if (h('w') || h('arrowup')) cam.y -= v; if (h('s') || h('arrowdown')) cam.y += v;
      acc += dt * speed; let n = 0; while (acc >= Sim.DT && n++ < 12) { Sim.step(S); acc -= Sim.DT; if (S.over) break; } if (acc > .5) acc = 0;
      if ((S.phase === 'night') !== wasNight) { wasNight = !wasNight; dirty = true; } if (S.x.events.length) events(); if (speed) townsfolk(dt * speed);
      if ((slow += dt) > .15) { slow = 0; panels(); drawMini(); }
    } else if (!playing) { cam.x += (Math.sin(clock * .1) * 260 - cam.x) * dt * .5; townsfolk(dt); S.x.events.length = 0; }
    clampCam(); if (dirty) rebuild(); draw(dt);
  }
  // The title screen looks out over a small finished town
  function showTown() {
    const T = Sim.create(20, 'easy'); T.gold = T.wood = T.stone = 9999; const c = N / 2 - 1; let left = { house: 15, arrow: 4, market: 1, well: 2, cannon: 2, farm: 2, barracks: 1, frost: 1 };
    for (const [t, n] of Object.entries(left)) for (let i = 0; i < n; i++) { let best = null; for (let y = 4; y < N - 4; y++) for (let x = 4; x < N - 4; x++) if (!Sim.canPlace(T, t, x, y) && Sim.roadside(T, x, y, B[t].size) && !Sim.footprint(x, y, B[t].size).some(k => T.road[k] || T.tiles[k] === Sim.TREE)) { const d = Math.abs(Math.hypot(x - c, y - c) - ({ arrow: 6, cannon: 5, frost: 6, farm: 6, barracks: 5 }[t] || 2)) + (x * 7 + y * 3) % 5 * .2; if (!best || d < best[0]) best = [d, x, y]; } if (best) Sim.place(T, t, best[1], best[2]); }
    T.b.forEach((b, i) => { b.born = -9; if (b.type === 'house') { b.level = 1 + i % 3; b.pop = B.house.pops[b.level - 1]; } if (TOWERS.includes(b.type)) b.level = 1 + i % 3; b.hp = Sim.maxHp(b); }); T.t = 0; T.x.eco.pop = 80; open(T); cam.y += innerHeight * .16 / Math.max(1.1, Math.min(2, innerWidth / 800)); cam.z = Math.max(1.1, Math.min(2, innerWidth / 800));
  }
  window.knightsKeep = { get S() { return S; }, tick, begin, panels, toScreen, cam, turn, setSpeed, frame, get picked() { return picked.size; }, get rot() { return rot; }, get folk() { return folk.length; } }; // for tests
  const boot = d => { showTown(); title(); if (d && d.save) { try { begin(Sim.load(d.save)); setSpeed(0); } catch { } } requestAnimationFrame(frame); };
  const hot = window.claude?.hot; try { hot?.snapshot(() => playing && S && !S.over ? { save: Sim.save(S) } : {}); } catch { }
  Saves.connect();
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
