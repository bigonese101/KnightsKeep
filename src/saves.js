// Saved towns. Every save is written to this browser first. When the game runs as a Claude artifact it is also
// copied to the player's own private storage there, so it can be opened again on another computer.
const Saves = (() => {
  const KEY = 'knightskeep.saves', OLD = 'bramblekeep.save'; // OLD is the single autosave of early versions
  let all = {}, cloud = null, state = 'none', listener = () => { }, downloads = null; const busy = {};
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const writeLocal = () => { try { const t = JSON.stringify(all); localStorage.setItem(KEY, t); return localStorage.getItem(KEY) === t; } catch { return false; } };
  const num = v => typeof v === 'number' && isFinite(v);

  // Turns saved text back into a town, or throws. Files can come from anywhere, so nothing is taken on trust.
  function open(text) {
    const o = JSON.parse(text), S = o && o.game === 'knights-keep' ? o.town : o, cells = Sim.N * Sim.N, own = (t, k) => Object.prototype.hasOwnProperty.call(t, k), bad = () => { throw Error('Not a Knight’s Keep save'); };
    if (!S || S.v !== 1 || !own(Sim.DIFF, S.diff) || !['day', 'night'].includes(S.phase)) bad();
    if (![S.t, S.gold, S.wood, S.stone, S.day, S.timer, S.id, S.rng, S.seed].every(num) || S.day < 1 || S.day % 1) bad();
    for (const k of ['tiles', 'road']) if (!Array.isArray(S[k]) || S[k].length !== cells || !S[k].every(num)) bad();
    for (const [k, table] of [['b', Sim.B], ['u', Sim.U], ['e', Sim.E], ['q', Sim.E]]) if (!Array.isArray(S[k]) || S[k].length > 2000 || !S[k].every(x => x && own(table, x.type) && (k === 'q' ? num(x.at) && own(S.gates, x.gate) : num(x.x) && num(x.y) && num(x.hp) && Sim.inside(x.x | 0, x.y | 0) && num(x.id)))) bad();
    if (S.b.some(b => !num(b.level) || b.queue && !b.queue.every(q => own(Sim.U, q))) || !S.b.some(b => b.type === 'keep')) bad();
    if (!Array.isArray(S.gates) || S.gates.length !== 3 || !S.gates.every(g => Sim.inside(g[0], g[1])) || !Array.isArray(S.shots) || !S.stats || !num(S.stats.slain) || !num(S.stats.lost) || !num(S.stats.peak) || !S.goals) bad();
    if (S.over) bad(); if (S.slot && (typeof S.slot.id !== 'string' || typeof S.slot.name !== 'string')) delete S.slot;
    return Sim.load(S);
  }

  // One write at a time for each save
  function push(id) {
    if (!cloud) return Promise.resolve(false);
    const job = (busy[id] || Promise.resolve()).then(async () => {
      const s = all[id]; if (!s || s.synced) return true;
      try {
        if (s.gone) { await cloud.doc(id).delete(); if (all[id] === s) delete all[id]; } else { const { synced, ...body } = s; await cloud.doc(id).set(body); s.synced = true; }
        writeLocal(); return true;
      } catch (e) { if (e && ['revoked', 'not_granted', 'invalid_argument', 'capability_disabled'].includes(e.code)) { state = 'off'; listener(); } return false; }
    });
    busy[id] = job; job.then(() => { if (busy[id] === job) delete busy[id]; }); return job;
  }
  function put(id, name, S, local) {
    const s = { id, name: String(name).slice(0, 40), day: S.day, diff: S.diff, pop: S.x.eco ? S.x.eco.pop : 0, at: Date.now(), data: Sim.save(S) }; all[id] = s; const kept = writeLocal();
    return { kept, cloud: local ? Promise.resolve(false) : push(id) };
  }
  function remove(id) { if (!all[id]) return; if (state === 'none' || !all[id].synced && !cloud) { delete all[id]; if (state !== 'none') all[id] = { id, gone: true, at: Date.now() }; } else all[id] = { id, gone: true, at: Date.now() }; writeLocal(); push(id); }
  function merge(docs) {
    const seen = new Set();
    for (const d of docs) {
      const c = d.data(), mine = all[d.id]; seen.add(d.id); if (!c || typeof c.data !== 'string' || !num(c.at) || !num(c.day) || busy[d.id]) continue;
      if (!mine || c.at > mine.at) all[d.id] = { id: d.id, name: String(c.name), day: c.day, diff: String(c.diff), pop: num(c.pop) ? c.pop : 0, at: c.at, data: c.data, synced: true }; else if (!mine.gone && c.at === mine.at) mine.synced = true; else push(d.id);
    }
    for (const id of Object.keys(all)) if (!seen.has(id) && !busy[id]) { if (all[id].synced || all[id].gone) delete all[id]; else push(id); } // deleted on another computer, or not copied up yet
    writeLocal(); listener();
  }
  async function connect() {
    if (!window.claude?.use) return; state = 'connecting';
    window.claude.use('downloads').then(d => { downloads = d; listener(); }, () => { });
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = db && user ? await user.id() : null;
      if (!id) { state = 'off'; listener(); return; }
      cloud = db.collection('data/users/' + id);
      cloud.onSnapshot(s => { if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; state = 'on'; merge(s.docs); }, () => { state = 'off'; cloud = null; listener(); });
    } catch { state = 'off'; cloud = null; listener(); }
  }
  const fileText = s => JSON.stringify({ game: 'knights-keep', name: s.name, town: JSON.parse(s.data) });
  const canFile = () => !window.claude?.use || !!downloads;
  async function toFile(s) { // resolves true when handed over, false when the player said no
    const filename = `knights-keep-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'town'}.json`, data = fileText(s);
    if (downloads) { try { await downloads.save({ filename, data }); return true; } catch (e) { if (e && e.code === 'declined') return false; throw e; } }
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); return true;
  }
  try { const o = JSON.parse(read(KEY)); if (o && typeof o === 'object') for (const [k, s] of Object.entries(o)) if (s && num(s.at) && (s.gone || typeof s.data === 'string')) all[k] = s; } catch { }
  try { const t = read(OLD); if (t && !all.auto) { const S = open(t); put('auto', 'Autosave', S, true); if (JSON.parse(read(KEY)).auto) localStorage.removeItem(OLD); } } catch { }
  return {
    open, put, remove, toFile, canFile, connect, push, get: id => all[id] && !all[id].gone ? all[id] : null, get state() { return state; }, set onchange(f) { listener = f; },
    list: () => Object.values(all).filter(s => !s.gone).sort((a, b) => b.at - a.at), newId: () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
  };
})();
