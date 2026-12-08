// Pocket Chess Coach: views, game flow, progress and sync.
{
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const strip = s => String(s).replace(/[+#!?]/g, "");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAY = 864e5;
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const { cpOf, winPct, fmt, BOTS, botMove } = EngineUtil;
const E = new Engine();
const main = $("#main");
let toastT;
const toast = msg => { let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); };
const ICON = {
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  hint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>'
};
const PHRASE = { best: "the best move", excellent: "excellent", good: "good", book: "a book move", inaccuracy: "an inaccuracy", mistake: "a mistake", blunder: "a blunder" };
const GR = { best: "★", excellent: "!", good: "✓", book: "B", inaccuracy: "?!", mistake: "?", blunder: "??" };

// ---------------- State & sync ----------------
const KEY = "pcc.v1";
const fresh = () => ({ v: 1, at: 0, srs: {}, lessons: {}, steps: {}, puz: { rating: 800, n: 0, ok: 0, streak: 0, best: 0, seen: [], fails: [] }, settings: { bot: 1, color: "w", coach: true, threats: false, evalbar: true, repBook: true, askCoach: true, sound: true, showMoves: true }, days: {}, games: [] });
let S = fresh();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) {}
S.settings = Object.assign(fresh().settings, S.settings); S.puz = Object.assign(fresh().puz, S.puz);
const applyAsk = () => { document.body.classList.toggle("noask", !S.settings.askCoach || !(window.claude && window.claude.use)); Board.showDots = S.settings.showMoves !== false; };
applyAsk();
let remote = null, pushT = null, syncNote = "Saved on this device";
const save = () => {
  S.at = Date.now(); S.days[today()] = (S.days[today()] || 0) + 0;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  if (remote) { clearTimeout(pushT); pushT = setTimeout(push, 2500); }
};
const active = () => { S.days[today()] = (S.days[today()] || 0) + 1; };
function merge(a, b) { // a = local, b = remote
  const m = fresh(); m.settings = a.settings || b.settings; m.owner = a.owner; m.pulledAt = a.pulledAt;
  const keys = o => Object.keys(o || {});
  for (const k of new Set([...keys(a.srs), ...keys(b.srs)])) { const x = (a.srs || {})[k], y = (b.srs || {})[k]; m.srs[k] = !x ? y : !y ? x : (x.ts >= y.ts ? x : y); }
  for (const k of new Set([...keys(a.lessons), ...keys(b.lessons)])) m.lessons[k] = (a.lessons || {})[k] || (b.lessons || {})[k];
  for (const k of new Set([...keys(a.steps), ...keys(b.steps)])) m.steps[k] = [...new Set([...((a.steps || {})[k] || []), ...((b.steps || {})[k] || [])])].sort((x, y) => x - y);
  for (const k of new Set([...keys(a.days), ...keys(b.days)])) m.days[k] = Math.max((a.days || {})[k] || 0, (b.days || {})[k] || 0);
  const pa = a.puz || m.puz, pb = b.puz || m.puz; m.puz = Object.assign({}, pa.n >= pb.n ? pa : pb);
  m.puz.seen = [...new Set([...(pb.seen || []), ...(pa.seen || [])])].slice(-2500);
  m.puz.fails = [...new Set([...(pb.fails || []), ...(pa.fails || [])])].slice(-300);
  m.games = (a.games || []).length >= (b.games || []).length ? a.games : b.games;
  return m;
}
// ---------------- Profiles & sync ----------------
// In Claude: Claude's per-user storage. On the web: Supabase accounts (js/config.js).
const IN_CLAUDE = !!(window.claude && window.claude.use);
const CFG = window.PCC_CONFIG || {};
const sb = !IN_CLAUDE && CFG.supabaseUrl && CFG.supabaseKey && window.supabase
  ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" } }) : null;
let me = null, authMsg = null, recovering = false;
const PROFILES = IN_CLAUDE || !!sb;
async function push() {
  if (!remote) return;
  try { await remote.set(S); syncNote = IN_CLAUDE ? "Synced to your account" : "Saved to your profile"; } catch (e) { syncNote = "Sync paused (saved on this device)"; }
}
function resetLocal() { S = fresh(); try { localStorage.removeItem(KEY); localStorage.removeItem("pcc.game"); } catch (e) {} G = null; applyAsk(); }
async function pullMerge() { // fetch the cloud copy and merge it in
  if (!remote) return;
  const r = await Promise.race([remote.get(), sleep(10000).then(() => "timeout")]);
  if (r === "timeout") { syncNote = "Sync timed out (saved on this device)"; return false; }
  if (r && r.at > (S.pulledAt || 0) - 1) { S = merge(S, r); }
  S.pulledAt = Date.now(); return true;
}
async function attachUser(user) { // web: a user just signed in (or was already)
  me = user;
  if (S.owner && S.owner !== user.id) resetLocal(); // another profile's data on this device
  S.owner = user.id;
  remote = {
    get: async () => { const { data, error } = await sb.from("progress").select("state").eq("user_id", user.id).maybeSingle(); if (error) throw error; return data && data.state; },
    set: async st => { const { error } = await sb.from("progress").upsert({ user_id: user.id, state: st, updated_at: new Date().toISOString() }); if (error) throw error; }
  };
  try { await pullMerge(); syncNote = "Saved to your profile"; } catch (e) { syncNote = "Sync paused (saved on this device)"; }
  applyAsk(); save(); push(); paintMe(); if (route === "home" || route === "profile") render();
}
(async function initSync() {
  try {
    if (IN_CLAUDE) {
      const db = await window.claude.use("db"); const user = await window.claude.use("user");
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const ref = db.collection("data/users/" + id).doc("progress");
      remote = { get: async () => { const s = await ref.get(); return s.exists && s.data().state ? JSON.parse(s.data().state) : null; }, set: st => ref.set({ state: JSON.stringify(st), at: st.at }) };
      if (await pullMerge() !== false) syncNote = "Synced to your account";
      applyAsk(); save(); push(); if (route === "home" || route === "profile") render();
      return;
    }
    if (!sb) return;
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === "PASSWORD_RECOVERY") { recovering = true; go("profile"); }
      if (ev === "SIGNED_OUT") { me = null; remote = null; paintMe(); }
      if (session && session.user && (!me || me.id !== session.user.id)) setTimeout(() => attachUser(session.user), 0);
    });
    const h = location.hash;
    if (/error_description=/.test(h)) { const p = new URLSearchParams(h.slice(1)); authMsg = (p.get("error_description") || "That link didn't work").replace(/\+/g, " ") + ". Try again from the Profile screen."; history.replaceState(null, "", location.pathname + "#profile"); render(); }
    else if (/type=signup|type=email/.test(h)) authMsg = "Email confirmed. You're signed in.";
  } catch (e) { syncNote = "Saved on this device"; }
})();
// Pull changes from other devices when the app comes back to the front.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !remote || IN_CLAUDE) return;
  try { const before = S.at; await pullMerge(); if (S.at !== before) { save(); if (route === "home") render(); } } catch (e) {}
});
function paintMe() {
  const b = $("#meBtn"); if (!b) return;
  b.hidden = false;
  const nm = me ? (me.user_metadata && me.user_metadata.name) || me.email : "";
  b.textContent = me ? nm.trim().charAt(0).toUpperCase() : "";
  b.classList.toggle("in", !!me);
  if (!me) b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  b.setAttribute("aria-label", me ? "Profile: " + nm : "Profile and sign in");
}
// Progress code: a compact copy of your progress you can paste into another copy of the app.
const exportCode = () => "PCC1." + btoa(unescape(encodeURIComponent(JSON.stringify(Object.assign({}, S, { owner: undefined, settings: S.settings })))));
function importCode(code) {
  const c = String(code || "").trim().replace(/\s+/g, "");
  if (!c.startsWith("PCC1.")) throw new Error("That doesn't look like a progress code.");
  const st = JSON.parse(decodeURIComponent(escape(atob(c.slice(5)))));
  if (!st || typeof st !== "object" || !st.puz) throw new Error("That code is damaged. Copy it again.");
  S = merge(S, st); S.settings = Object.assign(fresh().settings, st.settings || {}); applyAsk(); active(); save();
}

// ---------------- Feedback sounds (Web Audio, no files) ----------------
let actx = null;
function beep(kind) {
  if (!S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    const notes = kind === "ok" ? [[660, 0, .09], [880, .09, .14]] : kind === "win" ? [[660, 0, .09], [880, .09, .09], [1175, .18, .22]] : [[200, 0, .22], [150, .12, .2]];
    for (const [f, t, d] of notes) {
      const o = actx.createOscillator(), g = actx.createGain(), at = actx.currentTime + t;
      o.type = kind === "no" ? "square" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === "no" ? 0.06 : 0.18, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g).connect(actx.destination); o.start(at); o.stop(at + d + 0.02);
    }
  } catch (e) {}
}

// ---------------- Openings index ----------------
const LINES = [];
for (const c of OPENINGS) for (const l of c.lines) LINES.push({ c, l, side: l.side || c.side, moves: l.moves.map(m => strip(m[0])), key: l.id });
const lineById = id => LINES.find(x => x.key === id);
const INTERVALS = [0, 1, 3, 7, 14, 30, 60, 120];
const srsOf = id => S.srs[id];
const isDue = id => { const s = srsOf(id); return s && s.due <= Date.now(); };
const dueLines = () => LINES.filter(x => isDue(x.key)).sort((a, b) => srsOf(a.key).due - srsOf(b.key).due);
function bookMatches(sans) {
  const h = sans.map(strip); const n = h.length;
  return LINES.filter(x => x.moves.length > n && h.every((s, i) => x.moves[i] === s));
}

// ---------------- Router ----------------
let route = "home", stack = [], cleanup = null;
const titleEl = $("#title"), backBtn = $("#backBtn");
function setTitle(t, back) { titleEl.textContent = t; backBtn.hidden = !back; }
backBtn.onclick = () => { const f = stack.pop(); if (f) f(); else render(); };
function go(r) { if (location.hash !== "#" + r) location.hash = r; else render(); }
window.addEventListener("hashchange", () => { stack = []; render(); });
$("#meBtn").onclick = () => go("profile");
function render() {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  E.cancel("bot"); E.cancel("pre"); E.cancel("post"); E.cancel("threat");
  route = (location.hash || "#home").slice(1); if (/access_token=|error_description=/.test(route)) route = "profile";
  if (!VIEWS[route]) route = "home";
  document.querySelectorAll("#tabs a").forEach(a => a.classList.toggle("on", a.dataset.t === route)); paintMe();
  main.scrollTop = 0;
  VIEWS[route]();
}
E.readyP.then(() => { $("#engPill").textContent = E.kind === "stockfish" ? "Stockfish 10" : "Lite engine"; });

// ---------------- Shared board layout ----------------
const pieceImg = (code, cls = "") => `<img class="${cls}" alt="" src="${PIECES[code]}">`;
function boardShell(opts = {}) {
  main.innerHTML = `<div class="play"><div class="bcol"><div class="bsize">
    <div class="player" id="pTop"></div>
    <div class="bwrap">${opts.evalbar ? '<div class="evalbar" id="evb"><i style="height:50%"></i></div>' : ""}<div id="bd"></div></div>
    <div class="player" id="pBot"></div></div></div>
    <div class="panel" id="panel"></div></div>`;
  return new Board($("#bd"), opts.board || {});
}
// Player bars with captured pieces and material edge. topColor = colour shown at the top.
function players(g, top, bottom, topColor) {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 }; const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  g.board().forEach(r => r.forEach(p => { if (p && p.type !== "k") have[p.color][p.type]++; }));
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const mat = c => Object.keys(V).reduce((s, k) => s + have[c][k] * V[k], 0);
  const capBy = c => { const o = c === "w" ? "b" : "w"; let h = ""; for (const t of ["p", "n", "b", "r", "q"]) for (let i = have[o][t]; i < start[t]; i++) h += pieceImg(o + t); return h; };
  const fill = (el, who, color) => {
    const adv = mat(color) - mat(color === "w" ? "b" : "w");
    el.innerHTML = `<span class="av">${pieceImg(who.icon || color + "k")}</span><span class="nm">${esc(who.name)}</span>${who.sub ? `<span class="adv">${esc(who.sub)}</span>` : ""}<span class="cap">${capBy(color)}</span>${adv > 0 ? `<span class="adv">+${adv}</span>` : ""}`;
  };
  fill($("#pTop"), top, topColor); fill($("#pBot"), bottom, topColor === "w" ? "b" : "w");
}
function setEval(score, turn) {
  const bar = $("#evb i"); if (!bar || !score) return;
  const cpW = cpOf(score) * (turn === "w" ? 1 : -1);
  bar.style.height = Math.max(4, Math.min(96, winPct(cpW))) + "%";
  bar.parentElement.title = fmt(score, turn);
}
function movesHTML(sans, fen0, marks = {}, cur = -1) {
  const p = fen0.split(" "); let n = +p[5], white = p[1] === "w"; let h = "";
  sans.forEach((s, i) => {
    if (white) h += `<span class="n">${n}.</span>`; else if (i === 0) h += `<span class="n">${n}...</span>`;
    const c = marks[i]; h += `<b data-i="${i}" class="${i === cur ? "cur" : ""}">${esc(s)}${c ? `<i class="g-${c}"></i>` : ""}</b>`;
    if (!white) n++; white = !white;
  });
  return h || '<span class="mute">No moves yet</span>';
}

// ---------------- Ask coach (Claude) ----------------
const COACH_SYS = "You are a patient chess coach for an adult improving player (about 800 to 1200 rating) reading on a phone. Answer in plain language in 4 to 7 short sentences. No headings, no markdown, no lists, no em dashes. Name pieces and squares concretely. Explain the idea and the thinking process: what to notice in the position, which question would have found the move, and one general principle to reuse. Only rely on the moves and engine lines given; do not invent long variations.\n\n";
async function ask(outEl, prompt) {
  outEl.hidden = false;
  outEl.innerHTML = '<div class="who">Coach</div><div class="tx">Thinking…</div>';
  const tx = $(".tx", outEl);
  let sample = null;
  try { sample = window.claude && window.claude.use ? await window.claude.use("sample") : null; } catch (e) {}
  if (!sample) { tx.textContent = "Ask coach isn't available in this view. Open the app from your Claude account to use it."; return; }
  try {
    const r = await sample(COACH_SYS + prompt, { onText: ({ text }) => { tx.textContent = text; }, modelTier: "quick" });
    tx.textContent = r.text;
  } catch (e) {
    tx.textContent = e && e.code === "rate_limited" ? "The coach needs a short break. Try again in a minute." : e && e.code === "not_granted" ? "Ask coach needs permission. Tap the button again to allow it." : "The coach couldn't answer right now.";
    if (e && e.text) tx.textContent = e.text;
  }
}

// ================= HOME =================
const VIEWS = {};
VIEWS.home = () => {
  setTitle("Pocket Chess Coach");
  const due = dueLines().length;
  const nextLesson = LESSONS.find(l => !S.lessons[l.id]) || LESSONS[0];
  const learned = LINES.filter(x => S.srs[x.key]).length;
  const bot = BOTS[S.settings.bot];
  const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * DAY); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); days.push({ k, on: (S.days[k] || 0) > 0, l: "SMTWTFS"[d.getDay()] }); }
  let streak = 0; for (let i = 0; ; i++) { const d = new Date(Date.now() - i * DAY); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); if ((S.days[k] || 0) > 0) streak++; else if (i > 0) break; if (i > 400) break; }
  main.innerHTML = `<div class="wrap">
    <h2>Today's training</h2>
    ${sb && !me ? `<button class="list-item" id="hMe"><span class="badge" style="background:var(--go);color:#fff">+</span><span class="grow"><div class="t">Create your profile</div><div class="s">Save your progress and pick up on any device</div></span><span class="chev">›</span></button>` : ""}
    <div class="card"><div class="row"><div class="grow"><div class="t" style="font-weight:800">Opening review</div><div class="small mute">${due ? due + " line" + (due > 1 ? "s" : "") + " due. Keep them fresh." : learned ? "All caught up. Learn a new line?" : "Start your repertoire: Italian Game and Caro-Kann."}</div></div>${due ? `<span class="badge due">${due}</span>` : ""}</div>
      <button class="btn ${due ? "go" : ""} wide" style="margin-top:10px" id="hReview">${due ? "Review now" : "Open repertoire"}</button></div>
    <div class="grid2">
      <div class="card"><div class="small mute">Puzzle rating</div><div class="stat">${S.puz.rating}</div><div class="small mute">${S.puz.n} solved or tried</div><button class="btn wide go" style="margin-top:10px;font-size:16px" id="hPuz">Solve</button></div>
      <div class="card"><div class="small mute">Play the coach</div><div class="stat" style="font-size:22px;padding:6px 0 3px">${esc(bot.name)} ${bot.elo}</div><div class="small mute">Feedback on every move</div><button class="btn wide go" style="margin-top:10px;font-size:16px" id="hPlay">Play</button></div>
    </div>
    <button class="list-item" id="hLesson"><span class="badge">${LESSONS.indexOf(nextLesson) + 1}/${LESSONS.length}</span><span class="grow"><div class="t">${esc(nextLesson.title)}</div><div class="s">${esc(nextLesson.blurb)}</div></span><span class="chev">›</span></button>
    <div class="card"><div class="row" style="margin-bottom:8px"><div class="grow" style="font-weight:800">This week</div><span class="small mute">${streak} day streak</span></div>
      <div class="row" style="gap:6px">${days.map(d => `<div style="flex:1;text-align:center"><div style="height:30px;border-radius:7px;background:${d.on ? "var(--go)" : "#1f1e1c"}"></div><div class="small mute">${d.l}</div></div>`).join("")}</div></div>
    <h3>Before every move, ask</h3>
    <div class="card"><ol class="qs"><li><b>What did their move do?</b> Is something attacked? Is there a threat?</li><li><b>Checks, captures, threats.</b> Look at forcing moves first, for both sides.</li><li><b>Blunder check.</b> After my move, what is their best reply?</li></ol></div>
    <div class="foot">${esc(syncNote)}. Engine: Stockfish 10 (GPL). Pieces: Cburnett, CC BY-SA 3.0. Puzzles: <a href="https://database.lichess.org/#puzzles">Lichess puzzle database</a>, CC0.</div>
  </div>`;
  if ($("#hMe")) $("#hMe").onclick = () => go("profile");
  $("#hReview").onclick = () => due ? reviewQueue() : go("openings");
  $("#hPuz").onclick = () => go("puzzles");
  $("#hPlay").onclick = () => go("play");
  $("#hLesson").onclick = () => { location.hash = "lessons"; setTimeout(() => lessonPlayer(nextLesson), 0); };
};

// ================= PLAY =================
const GKEY = "pcc.game";
let G = null; // current game
try { const raw = localStorage.getItem(GKEY); if (raw) G = JSON.parse(raw); } catch (e) {}
const saveGame = () => { try { localStorage.setItem(GKEY, JSON.stringify(G)); } catch (e) {} };
const DRILLS = [
  { id: "kq", name: "Checkmate with king and queen", fen: "8/8/8/4k3/8/8/8/3QK3 w - - 0 1" },
  { id: "kr", name: "Checkmate with king and rook", fen: "8/8/8/4k3/8/8/8/R3K3 w - - 0 1" },
  { id: "kp", name: "Win king and pawn vs king", fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1" },
  { id: "rr", name: "Two rooks vs king (the ladder)", fen: "8/8/3k4/8/8/8/8/R3K2R w - - 0 1" }
];
VIEWS.play = () => { if (G && !G.over) gameView(); else playSetup(); };
function playSetup() {
  setTitle("Play the coach");
  const st = S.settings;
  const opts = LINES.filter(x => x.side === "w" || x.side === "b").map(x => `<option value="line:${x.key}">${esc(x.c.name)}: ${esc(x.l.name)} (as ${x.side === "w" ? "White" : "Black"})</option>`).join("");
  main.innerHTML = `<div class="wrap">
    <h2>Choose your opponent</h2>
    <div class="botgrid">${BOTS.map(b => `<button class="bot ${b.id === st.bot ? "on" : ""}" data-b="${b.id}">${pieceImg("b" + ["p", "n", "b", "r", "q", "k"][b.id])}<b>${b.name}</b><span>${b.elo}</span></button>`).join("")}</div>
    <p class="small mute" id="botDesc" style="margin-top:8px">${esc(BOTS[st.bot].desc)}</p>
    <h3>I play</h3>
    <div class="seg" id="colSeg"><button data-c="w">White</button><button data-c="r">Random</button><button data-c="b">Black</button></div>
    <h3>Start from</h3>
    <select id="startSel"><option value="std">Standard position</option><optgroup label="After an opening line">${opts}</optgroup><optgroup label="Endgame practice (you play White)">${DRILLS.map(d => `<option value="drill:${d.id}">${esc(d.name)}</option>`).join("")}</optgroup></select>
    <h3>Coaching</h3>
    <div class="card" style="padding:4px 16px">
      ${[["coach", "Move feedback", "Grade every move and explain mistakes"], ["threats", "Show threats", "Point out what the bot is threatening"], ["evalbar", "Evaluation bar", "Who is better, at a glance"], ["repBook", "Bot plays my repertoire", "The bot follows lines from your opening courses"], ["showMoves", "Show legal moves", "Dots on every square the selected piece can reach"], ["askCoach", "Ask coach buttons", "Claude explains positions on request. Each question uses a little of your Claude usage"]].filter(([k]) => k !== "askCoach" || IN_CLAUDE).map(([k, t, s]) => `<div class="toggle"><div><div style="font-weight:700">${t}</div><div class="small mute">${s}</div></div><button class="sw ${st[k] ? "on" : ""}" data-k="${k}" role="switch" aria-checked="${!!st[k]}" aria-label="${t}"></button></div>`).join("")}
    </div>
    <button class="btn go wide" id="startBtn" style="margin-top:14px">Play</button>
    ${S.games.length ? `<h3>Recent games</h3>${S.games.slice(-5).reverse().map(g => `<div class="card small"><b>${esc(g.res)}</b> vs ${esc(g.bot)} · ${g.moves} moves${g.acc != null ? " · accuracy " + g.acc + "%" : ""}<div class="mute">${esc(g.date)}</div></div>`).join("")}` : ""}
  </div>`;
  const segSet = () => document.querySelectorAll("#colSeg button").forEach(b => b.classList.toggle("on", b.dataset.c === st.color));
  segSet();
  $("#colSeg").onclick = e => { const c = e.target.dataset.c; if (c) { st.color = c; segSet(); save(); } };
  main.querySelectorAll(".bot").forEach(b => b.onclick = () => { st.bot = +b.dataset.b; main.querySelectorAll(".bot").forEach(x => x.classList.toggle("on", x === b)); $("#botDesc").textContent = BOTS[st.bot].desc; save(); });
  main.querySelectorAll(".sw").forEach(b => b.onclick = () => { st[b.dataset.k] = !st[b.dataset.k]; b.classList.toggle("on"); b.setAttribute("aria-checked", st[b.dataset.k]); applyAsk(); save(); });
  $("#startSel").onchange = e => { const v = e.target.value; if (v.startsWith("line:")) { st.color = lineById(v.slice(5)).side; segSet(); } if (v.startsWith("drill:")) { st.color = "w"; segSet(); } };
  $("#startBtn").onclick = () => {
    const v = $("#startSel").value; let fen0 = new Chess().fen(), sans = [], name = "Standard";
    let color = st.color === "r" ? (Math.random() < .5 ? "w" : "b") : st.color;
    if (v.startsWith("line:")) { const x = lineById(v.slice(5)); sans = x.l.moves.map(m => m[0]); name = x.l.name; color = x.side; }
    if (v.startsWith("drill:")) { const d = DRILLS.find(d => d.id === v.slice(6)); fen0 = d.fen; name = d.name; color = "w"; }
    const g = new Chess(fen0); const ok = sans.every(s => g.move(s)); if (!ok) sans = [];
    G = { fen0, sans, color, bot: st.bot, rev: {}, botNotes: {}, name, over: null, start: Date.now(), firstPly: sans.length };
    saveGame(); active(); save(); gameView();
  };
}
function gameView() {
  const st = S.settings; const bot = BOTS[G.bot];
  setTitle("vs " + bot.name + " (" + bot.elo + ")", true);
  stack = [() => playSetupAsk()];
  const g = new Chess(G.fen0); G.sans.forEach(s => g.move(s));
  let view = null; // null = live; otherwise index of the last ply shown (-1 = start position)
  let busy = false, hintStep = 0, preP = null, threatInfo = null, alive = true;
  cleanup = () => { alive = false; };
  const board = boardShell({ evalbar: st.evalbar, board: { canMove: () => view === null && !busy && !G.over && g.turn() === G.color, side: () => G.color, onMove: m => userMove(m) } });
  board.setFlip(G.color === "b");
  const panel = $("#panel");
  panel.innerHTML = `<div class="coachcard" id="card"></div><div class="askout" id="askOut" hidden></div><div class="moves" id="mv"></div>
    <div class="ctrls"><button class="btn" id="bPrev">${ICON.prev}Back</button><button class="btn" id="bNext">${ICON.next}Fwd</button><button class="btn" id="bHint">${ICON.hint}Hint</button><button class="btn" id="bUndo">${ICON.undo}Undo</button><button class="btn" id="bFlip">${ICON.flip}Flip</button></div>
    <div class="row"><button class="btn ask grow" id="bAsk">${ICON.chat}Ask coach</button><button class="btn" id="bEnd">${ICON.flag}<span id="endTx">Resign</span></button></div>`;
  const card = $("#card");
  const setCard = (cls, title, text) => { card.innerHTML = `<div class="hd">${cls ? `<span class="gr g-${cls}">${GR[cls] || "i"}</span>` : ""}<span class="${cls ? "t-" + cls : ""}">${esc(title)}</span></div><div class="tx">${esc(text)}</div>`; };
  const marks = () => { const m = {}; for (const k in G.rev) m[k] = G.rev[k].cls; return m; };
  const drawMoves = () => { const el = $("#mv"); el.innerHTML = movesHTML(G.sans, G.fen0, marks(), view === null ? G.sans.length - 1 : view); el.scrollTop = el.scrollHeight; };
  const gameAt = ply => { if (ply === null) return g; const t = new Chess(G.fen0); for (let i = 0; i <= ply; i++) t.move(G.sans[i]); return t; };
  const who = () => {
    const opp = G.color === "w" ? "b" : "w";
    const me = { name: "You", icon: G.color + "k" }, them = { name: bot.name, sub: String(bot.elo), icon: opp + ["p", "n", "b", "r", "q", "k"][bot.id] };
    players(gameAt(view), board.flip ? me : them, board.flip ? them : me, board.flip ? "w" : "b");
  };
  const fenBeforePly = ply => { const t = new Chess(G.fen0); for (let i = 0; i < ply; i++) t.move(G.sans[i]); return t.fen(); };
  function show(ply) {
    if (ply !== null && ply >= G.sans.length - 1) ply = null;
    view = ply; const t = gameAt(ply);
    const lastM = t.history({ verbose: true }).slice(-1)[0];
    board.render(t, null, true); board.setLast(lastM ? [lastM.from, lastM.to] : null);
    board.setArrows([]); drawMoves(); who();
    const idx = ply === null ? G.sans.length - 1 : ply;
    const r = G.rev[idx];
    if (r) { setCard(r.cls, G.sans[idx] + " is " + PHRASE[r.cls], r.text); board.setArrows(r.arrows || []); }
    else if (G.botNotes[idx]) setCard("info", bot.name + " played " + G.sans[idx], G.botNotes[idx]);
    else if (ply !== null) setCard("", idx >= 0 ? "Move " + (Math.floor(idx / 2) + 1) + ": " + G.sans[idx] : "Start position", "Viewing an earlier position. Tap Fwd to return to the game.");
    if (ply === null) liveCard();
  }
  function liveCard() {
    if (G.over) { endBanner(); return; }
    const idx = G.sans.length - 1; const r = G.rev[idx];
    if (g.turn() !== G.color) { if (!r) setCard("", bot.name + " is thinking…", ""); return; }
    const pr = G.rev[idx - 1];
    if (r && st.coach) { setCard(r.cls, G.sans[idx] + " is " + PHRASE[r.cls], r.text); board.setArrows(r.arrows || []); }
    else if (pr && st.coach) {
      setCard(pr.cls, G.sans[idx - 1] + " is " + PHRASE[pr.cls], pr.text + "\n\n" + bot.name + " replied " + G.sans[idx] + "." + (G.botNotes[idx] ? " " + G.botNotes[idx] : ""));
      if (["inaccuracy", "mistake", "blunder"].includes(pr.cls)) board.setArrows(pr.arrows || []);
    }
    else if (G.botNotes[idx]) setCard("info", bot.name + " played " + G.sans[idx], G.botNotes[idx]);
    else setCard("", "Your move", g.history().length || G.sans.length ? "Run the routine: their threat, your forcing moves, blunder check." : "Make your first move. Fight for the centre.");
    if (threatInfo && st.threats) { card.querySelector(".tx").textContent += (card.querySelector(".tx").textContent ? "\n" : "") + threatInfo.text; board.setArrows([...(board.arrows || []), [threatInfo.uci.slice(0, 2), threatInfo.uci.slice(2, 4), "r"]]); }
  }
  function endBanner() {
    const accs = Object.values(G.rev).filter(r => r.cls !== "book").map(r => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * r.loss) - 3.1669)));
    const acc = accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : null;
    const counts = {}; Object.values(G.rev).forEach(r => counts[r.cls] = (counts[r.cls] || 0) + 1);
    card.innerHTML = `<div class="banner"><div class="big">${esc(G.over)}</div>${acc != null ? `<div class="mute">Your accuracy <b style="color:#fff">${acc}%</b></div>` : ""}
      <div class="row" style="justify-content:center;flex-wrap:wrap;gap:6px;margin-top:8px">${["best", "excellent", "good", "book", "inaccuracy", "mistake", "blunder"].filter(k => counts[k]).map(k => `<span class="small"><span class="gr g-${k}">${GR[k]}</span> ${counts[k]}</span>`).join("")}</div>
      <div class="small mute" style="margin-top:8px">Tap any move above, or use Back and Fwd, to review it.</div>
      <button class="btn go wide" id="newG" style="margin-top:10px">New game</button></div>`;
    $("#newG").onclick = () => { G = null; saveGame(); playSetup(); };
    $("#endTx").textContent = "New";
    return acc;
  }
  function finish(res) {
    G.over = res; saveGame();
    const accs = Object.values(G.rev).filter(r => r.cls !== "book").map(r => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * r.loss) - 3.1669)));
    S.games.push({ res, bot: bot.name + " " + bot.elo, moves: Math.ceil(G.sans.length / 2), acc: accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : null, date: new Date().toLocaleDateString() });
    S.games = S.games.slice(-30); active(); save();
    show(null);
  }
  function checkOver() {
    if (!g.game_over()) return false;
    let res = "Draw";
    if (g.in_checkmate()) res = g.turn() === G.color ? bot.name + " wins by checkmate" : "You win by checkmate!";
    else if (g.in_stalemate()) res = "Draw by stalemate"; else if (g.in_threefold_repetition()) res = "Draw by repetition"; else if (g.insufficient_material()) res = "Draw: insufficient material";
    finish(res); return true;
  }
  function startTurn() {
    hintStep = 0; threatInfo = null;
    if (G.over || checkOver()) return;
    if (g.turn() === G.color) {
      const fen = g.fen();
      preP = E.analyse(fen, { depth: 12, tag: "pre" });
      preP.then(r => { if (alive && r && r.lines[0] && g.fen() === fen) setEval(r.lines[0].score, g.turn()); });
      if (st.threats) Coach.threat(E, fen).then(t => { if (alive && t && g.fen() === fen) { threatInfo = t; if (view === null) liveCard(); } });
      liveCard();
    } else botTurn();
  }
  async function botTurn() {
    busy = true; liveCard();
    const fen = g.fen(); const t0 = Date.now(); let uci = null, note = null;
    if (st.repBook) {
      const ms = bookMatches(G.sans).filter(x => x.side === G.color);
      if (ms.length) { const x = ms[Math.floor(Math.random() * ms.length)]; const n = G.sans.length; const mv = new Chess(fen).move(x.l.moves[n][0]); if (mv) { uci = mv.from + mv.to + (mv.promotion || ""); note = "Book: " + x.l.moves[n][1]; } }
    }
    if (!uci) uci = await botMove(E, fen, bot);
    if (!alive || g.fen() !== fen) return;
    await sleep(Math.max(0, 450 - (Date.now() - t0)));
    if (!alive) return;
    const mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || "q" });
    busy = false;
    if (!mv) return;
    G.sans.push(mv.san); if (note) G.botNotes[G.sans.length - 1] = note; saveGame();
    view = null; board.render(g, mv); drawMoves(); who(); board.setArrows([]);
    startTurn();
  }
  async function userMove(m) {
    if (view !== null || busy || g.turn() !== G.color) return;
    const fenBefore = g.fen(); const hist = g.history({ verbose: true });
    const sansBefore = G.sans.slice();
    const mv = g.move(m); if (!mv) return;
    G.sans.push(mv.san); const ply = G.sans.length - 1; saveGame(); active();
    board.render(g, mv); board.setArrows([]); drawMoves(); who();
    // book?
    const bm = bookMatches(sansBefore); let book = null, repNote = "";
    const hit = bm.find(x => x.moves[sansBefore.length] === strip(mv.san));
    if (hit) book = `Book move (${hit.c.name}: ${hit.l.name}). ${hit.l.moves[sansBefore.length][1]}`;
    else { const mine = bm.find(x => x.side === G.color); if (mine) repNote = ` Your repertoire move here is ${mine.l.moves[sansBefore.length][0]} (${mine.l.name}).`; }
    busy = true;
    const fenAfter = g.fen();
    const before = (await preP) || await E.analyse(fenBefore, { depth: 12, tag: "pre" });
    const after = g.game_over() ? { lines: [] } : await E.analyse(fenAfter, { depth: 12, tag: "post" });
    if (!alive || !before || !after) { busy = false; return; }
    if (before.lines[0]) {
      const r = Coach.review({ fenBefore, fenAfter, mv, before, after, book, history: hist });
      G.rev[ply] = { cls: r.cls.k, title: r.cls.t, text: r.text + repNote, arrows: r.arrows, loss: book ? 0 : r.loss };
      if (after.lines[0]) setEval(after.lines[0].score, g.turn());
      saveGame();
      if (st.coach) { setCard(r.cls.k, mv.san + " is " + PHRASE[r.cls.k], r.text + repNote); board.setArrows(r.arrows); drawMoves(); }
    }
    busy = false;
    if (st.coach && G.rev[ply] && ["mistake", "blunder"].includes(G.rev[ply].cls) && !g.game_over()) await sleep(900);
    if (!alive) return;
    startTurn();
  }
  $("#mv").onclick = e => { const b = e.target.closest("b[data-i]"); if (b && !busy) show(+b.dataset.i); };
  $("#bPrev").onclick = () => { if (busy) return; const cur = view === null ? G.sans.length - 1 : view; if (cur >= 0) show(cur - 1); };
  $("#bNext").onclick = () => { if (busy || view === null) return; show(view + 1); };
  $("#bFlip").onclick = () => { board.setFlip(!board.flip); who(); };
  $("#bHint").onclick = async () => {
    if (G.over || view !== null || g.turn() !== G.color) return;
    const r = await preP; if (!r || !r.lines[0]) return;
    const u = r.lines[0].pv[0]; hintStep++;
    if (hintStep === 1) { board.setHL({ [u.slice(0, 2)]: "hint" }); setCard("info", "Hint", "Look at this piece. What can it do? Run CCT: checks, captures, threats."); }
    else { board.setArrows([[u.slice(0, 2), u.slice(2, 4), "b"]]); const san = Coach.pvSan(g.fen(), [u], 1)[0]; setCard("info", "Hint: " + san, "This move " + Coach.idea(g.fen(), { san }) + "."); }
  };
  $("#bUndo").onclick = () => {
    if (busy || G.over) return;
    E.cancel("pre"); E.cancel("threat");
    let n = 0; while (G.sans.length > G.firstPly && n < 2) { g.undo(); const i = G.sans.length - 1; G.sans.pop(); delete G.rev[i]; delete G.botNotes[i]; n++; if (g.turn() === G.color) break; }
    if (g.turn() !== G.color && G.sans.length > G.firstPly) { g.undo(); const i = G.sans.length - 1; G.sans.pop(); delete G.rev[i]; delete G.botNotes[i]; }
    saveGame(); view = null; board.render(g, null, true); const lm = g.history({ verbose: true }).slice(-1)[0]; board.setLast(lm ? [lm.from, lm.to] : null); drawMoves(); who(); startTurn();
  };
  $("#bEnd").onclick = () => {
    if (G.over) { G = null; saveGame(); playSetup(); return; }
    const b = $("#bEnd"); if (b.dataset.confirm) { finish("You resigned"); return; }
    b.dataset.confirm = "1"; $("#endTx").textContent = "Sure?"; setTimeout(() => { if (b.isConnected) { delete b.dataset.confirm; $("#endTx").textContent = G && G.over ? "New" : "Resign"; } }, 2500);
  };
  $("#bAsk").onclick = () => {
    const idx = view === null ? G.sans.length - 1 : view; const out = $("#askOut");
    const r = G.rev[idx]; const fenB = fenBeforePly(Math.max(0, idx));
    const hist = G.sans.slice(0, idx + 1).join(" ");
    if (r && idx >= 0) ask(out, `The student is playing ${G.color === "w" ? "White" : "Black"}. Game so far (SAN): ${hist}\nPosition before the student's move (FEN): ${fenB}\nStudent played: ${G.sans[idx]}. Engine grade: ${r.title}.\nEngine feedback: ${r.text}\nExplain why this move is ${r.title.toLowerCase()}, what the better idea was, and what the student should have noticed.`);
    else {
      const fen = gameAt(view).fen();
      E.analyse(fen, { depth: 12, multipv: 3, tag: "ask" }).then(a => {
        const lines = a ? a.lines.map(l => Coach.numbered(fen, Coach.pvSan(fen, l.pv, 6)) + " (eval " + fmt(l.score, fen.split(" ")[1]) + ")").join("\n") : "";
        ask(out, `The student is playing ${G.color === "w" ? "White" : "Black"}. Game so far (SAN): ${G.sans.join(" ") || "(start)"}\nCurrent position (FEN): ${fen}, ${fen.split(" ")[1] === "w" ? "White" : "Black"} to move.\nEngine's top lines (eval from White's view):\n${lines}\nExplain what is going on: the key features of the position, what each side wants, and a simple plan for the student.`);
      });
    }
  };
  board.render(g, null, true);
  const lm = g.history({ verbose: true }).slice(-1)[0]; board.setLast(lm ? [lm.from, lm.to] : null);
  drawMoves(); who();
  if (G.over) show(null); else startTurn();
}
function playSetupAsk() { // back button from a running game: keep it, show setup with a resume option
  const keep = G; playSetup();
  if (keep && !keep.over) { const w = $(".wrap"); const d = document.createElement("div"); d.className = "card"; d.innerHTML = `<div class="row"><div class="grow"><b>Game in progress</b><div class="small mute">vs ${esc(BOTS[keep.bot].name)}, ${Math.ceil(keep.sans.length / 2)} moves</div></div><button class="btn go sm" id="resume">Resume</button></div>`; w.prepend(d); $("#resume").onclick = () => gameView(); }
}

// ================= PUZZLES =================
let PZ = null, pzLoading = null;
function loadPuzzles(onProgress) {
  if (PZ) return Promise.resolve(PZ);
  if (pzLoading) return pzLoading;
  pzLoading = (async () => {
    const res = await fetch("data/puzzles.json");
    const reader = res.body && res.body.getReader ? res.body.getReader() : null;
    let text = "";
    if (reader) { const dec = new TextDecoder(); let got = 0; for (;;) { const { done, value } = await reader.read(); if (done) break; got += value.length; text += dec.decode(value, { stream: true }); onProgress && onProgress(got); } }
    else text = await res.text();
    PZ = JSON.parse(text).map(a => ({ id: a[0], fen: a[1], moves: a[2].split(" "), rating: a[3], themes: a[4].split(" "), open: a[5] }));
    return PZ;
  })();
  return pzLoading;
}
let pzMode = { k: "rated" };
VIEWS.puzzles = () => puzzleHome();
function puzzleHome() {
  setTitle("Puzzles");
  const opFams = { Italian_Game: "Italian Game", Two_Knights_Defense: "Two Knights", "Caro-Kann_Defense": "Caro-Kann", Queens_Gambit_Declined: "QGD", London_System: "London", Sicilian_Defense: "Sicilian", French_Defense: "French", Scandinavian_Defense: "Scandinavian", Philidor_Defense: "Philidor", Petrovs_Defense: "Petrov" };
  main.innerHTML = `<div class="wrap">
    <div class="hero card"><div><div class="small mute">Your rating</div><div class="stat">${S.puz.rating}</div></div><div class="small mute">${S.puz.ok} solved of ${S.puz.n} tried · best streak ${S.puz.best}<br>Puzzles start with your opponent's move. Find the best reply.</div></div>
    <button class="btn go wide" id="pzRated">Rated puzzles</button>
    <div class="toggle" style="border:0"><div><div style="font-weight:700">Sound effects</div><div class="small mute">A chime for right moves, a buzz for wrong ones</div></div><button class="sw ${S.settings.sound ? "on" : ""}" id="pzSnd" role="switch" aria-checked="${!!S.settings.sound}" aria-label="Sound effects"></button></div>
    <div class="toggle" style="border:0;padding-top:0"><div><div style="font-weight:700">Show legal moves</div><div class="small mute">Dots on every square the selected piece can reach</div></div><button class="sw ${S.settings.showMoves !== false ? "on" : ""}" id="pzDots" role="switch" aria-checked="${S.settings.showMoves !== false}" aria-label="Show legal moves"></button></div>
    <h3>Practise a tactic</h3>
    <div class="grid2">${THEME_MENU.map(t => `<button class="list-item" data-t="${t}" style="margin:0"><span class="grow"><div class="t">${esc(THEMES[t][0])}</div><div class="s">${esc(THEMES[t][1].split(".")[0])}</div></span></button>`).join("")}</div>
    <h3>From your openings</h3>
    <div class="chips">${Object.entries(opFams).map(([k, v]) => `<button data-o="${k}">${esc(v)}</button>`).join("")}</div>
    ${S.puz.fails.length ? `<button class="list-item" id="pzFails"><span class="grow"><div class="t">Retry your misses</div><div class="s">${S.puz.fails.length} puzzles you got wrong</div></span><span class="chev">›</span></button>` : ""}
    <div class="foot">Puzzles from the Lichess open database (CC0), chosen from the most popular, well-tested puzzles between about 500 and 2300.</div>
  </div>`;
  $("#pzRated").onclick = () => { pzMode = { k: "rated" }; puzzlePlayer(); };
  $("#pzDots").onclick = e => { S.settings.showMoves = S.settings.showMoves === false; e.currentTarget.classList.toggle("on", S.settings.showMoves); e.currentTarget.setAttribute("aria-checked", S.settings.showMoves); applyAsk(); save(); };
  $("#pzSnd").onclick = e => { S.settings.sound = !S.settings.sound; e.currentTarget.classList.toggle("on", S.settings.sound); e.currentTarget.setAttribute("aria-checked", S.settings.sound); save(); if (S.settings.sound) beep("ok"); };
  main.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { pzMode = { k: "theme", themes: [b.dataset.t], label: THEMES[b.dataset.t][0] }; puzzlePlayer(); });
  main.querySelectorAll("[data-o]").forEach(b => b.onclick = () => { pzMode = { k: "open", open: b.dataset.o, label: b.textContent }; puzzlePlayer(); });
  const f = $("#pzFails"); if (f) f.onclick = () => { pzMode = { k: "fails", label: "Retry misses" }; puzzlePlayer(); };
}
function pickPuzzle() {
  const seen = new Set(S.puz.seen); const R = S.puz.rating;
  let pool = PZ;
  if (pzMode.k === "theme" || pzMode.k === "practice") pool = PZ.filter(p => p.themes.some(t => pzMode.themes.includes(t)) && (!pzMode.max || p.rating <= pzMode.max));
  if (pzMode.k === "open") pool = PZ.filter(p => p.open && p.open.startsWith(pzMode.open));
  if (pzMode.k === "fails") { const ids = new Set(S.puz.fails); pool = PZ.filter(p => ids.has(p.id)); if (!pool.length) return null; return pool[Math.floor(Math.random() * pool.length)]; }
  let fresh_ = pool.filter(p => !seen.has(p.id)); if (!fresh_.length) fresh_ = pool;
  if (pzMode.k === "practice") { fresh_.sort((a, b) => a.rating - b.rating); return fresh_[Math.floor(Math.random() * Math.min(12, fresh_.length))]; }
  for (const w of [60, 120, 200, 350, 600, 3000]) { const c = fresh_.filter(p => Math.abs(p.rating - R) <= w); if (c.length) return c[Math.floor(Math.random() * c.length)]; }
  return fresh_[0];
}
async function puzzlePlayer(fixed) {
  setTitle(pzMode.label || "Rated puzzles", true); stack = [() => puzzleHome()];
  if (!PZ) { main.innerHTML = '<div class="loading" id="pzl">Loading puzzles…</div>'; try { await loadPuzzles(n => { const el = $("#pzl"); if (el) el.textContent = "Loading puzzles… " + Math.round(n / 1024) + " KB"; }); } catch (e) { main.innerHTML = '<div class="loading">Couldn\'t load puzzles. Check your connection and try again.</div>'; return; } }
  let session = pzMode.session || { n: 0, ok: 0, streak: 0 }; pzMode.session = session;
  const p = fixed || pickPuzzle();
  const rated = !fixed && pzMode.k !== "fails";
  if (!p) { main.innerHTML = '<div class="loading">Nothing left here. Nice work.</div>'; return; }
  const g = new Chess(p.fen); let idx = 0, failed = false, done = false, alive = true, hinted = false;
  cleanup = () => { alive = false; };
  const solver = g.turn() === "w" ? "b" : "w";
  const board = boardShell({ board: { canMove: () => !done && idx % 2 === 1 && g.turn() === solver, side: () => solver, onMove: m => tryMove(m) } });
  board.setFlip(solver === "b");
  $("#pTop").innerHTML = `<span class="pill">Puzzle ${esc(p.id)}</span><span class="clk">${pzMode.k === "rated" ? "" : esc(pzMode.label || "")}</span>`;
  $("#pBot").innerHTML = `<span class="pill">Rating ${S.puz.rating}</span><span class="clk">Session ${session.ok}/${session.n} · streak ${session.streak}</span>`;
  const panel = $("#panel");
  panel.innerHTML = `<div class="coachcard" id="card"></div><div class="askout" id="askOut" hidden></div><div id="after"></div>
    <div class="ctrls"><button class="btn" id="bHint">${ICON.hint}Hint</button><button class="btn" id="bSol">${ICON.eye}Solution</button><button class="btn" id="bRetry">${ICON.redo}Retry</button><button class="btn" id="bFlip">${ICON.flip}Flip</button></div>
    <button class="btn go wide" id="bNextP">Next puzzle</button>`;
  const card = $("#card");
  const setCard = (cls, t, x) => { card.className = "coachcard" + (cls === "ok" || cls === "no" ? " " + cls : ""); card.innerHTML = `<div class="hd">${cls ? `<span class="gr g-${cls}">${cls === "ok" ? "✓" : cls === "no" ? "✕" : "i"}</span>` : `<img src="${PIECES[solver + "k"]}" width="22" height="22" alt="">`}<span>${esc(t)}</span></div><div class="tx">${esc(x)}</div>`; };
  const u = s => ({ from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] });
  board.render(g, null, true);
  setCard("", (solver === "w" ? "White" : "Black") + " to move", "Watch your opponent's move, then find the best reply.");
  await sleep(650); if (!alive) return;
  const m0 = g.move(u(p.moves[0])); board.render(g, m0); idx = 1;
  setCard("", "Your turn", "Find the best move for " + (solver === "w" ? "White" : "Black") + ". Start with checks, captures and threats.");
  function rate(win) {
    if (!rated) { if (win) S.puz.fails = S.puz.fails.filter(x => x !== p.id); return 0; }
    const R = S.puz.rating; const exp = 1 / (1 + Math.pow(10, (p.rating - R) / 400));
    const K = S.puz.n < 20 ? 40 : S.puz.n < 60 ? 24 : 16;
    const d = Math.round(K * ((win ? 1 : 0) - exp)); S.puz.rating = Math.max(100, R + d); return d;
  }
  function record(win) {
    if (!rated) { if (win) S.puz.fails = S.puz.fails.filter(x => x !== p.id); active(); return; }
    S.puz.n++; if (win) S.puz.ok++;
    S.puz.seen.push(p.id); S.puz.seen = S.puz.seen.slice(-2500);
    if (!win && !S.puz.fails.includes(p.id)) S.puz.fails.push(p.id);
    session.n++; if (win) { session.ok++; session.streak++; S.puz.streak++; S.puz.best = Math.max(S.puz.best, S.puz.streak); } else { session.streak = 0; S.puz.streak = 0; }
    active();
  }
  function finish(win) {
    done = true; const d = failed ? 0 : rate(true); save();
    const th = p.themes.filter(t => THEMES[t] && THEMES[t][1]).slice(0, 3);
    setCard(win && !failed ? "ok" : "info", win && !failed ? "Solved!" + (d ? ` Rating ${S.puz.rating} (${d >= 0 ? "+" : ""}${d})` : "") : "Puzzle complete", win && !failed ? "Nice. Now ask: how would you spot this again?" : "Review the idea below, then try the next one.");
    $("#after").innerHTML = th.map(t => `<div class="card"><div style="font-weight:800">${esc(THEMES[t][0])}</div><div class="small">${esc(THEMES[t][1])}</div>${THEMES[t][2] ? `<div class="small themeTip">${esc(THEMES[t][2])}</div>` : ""}</div>`).join("") +
      `<div class="row" style="margin-bottom:10px"><button class="btn ask grow" id="bWhy">${ICON.chat}Why does this work?</button><a class="btn" href="https://lichess.org/training/${encodeURIComponent(p.id)}" style="text-decoration:none">Lichess</a></div>`;
    $("#bWhy").onclick = () => {
      const t = new Chess(p.fen); const sans = p.moves.map(x => { const m = t.move(u(x)); return m ? m.san : x; });
      ask($("#askOut"), `A tactics puzzle. Starting position (FEN): ${p.fen}. The opponent plays ${sans[0]}, then the student must find the solution for ${solver === "w" ? "White" : "Black"}: ${Coach.numbered(new Chess(p.fen).fen(), sans)}. Themes: ${p.themes.join(", ")}. Puzzle rating ${p.rating}.\nExplain why the first solution move works, what in the position should have tipped the student off, and how to spot this pattern in their own games.`);
    };
    pzMode.session = session;
  }
  async function tryMove(m) {
    const exp = p.moves[idx]; const t = new Chess(g.fen()); const mv = t.move(m); if (!mv) return;
    const uci = mv.from + mv.to + (mv.promotion || "");
    const isMate = t.in_checkmate();
    if (uci === exp || (isMate && idx === p.moves.length - 1)) {
      g.move(m); board.render(g, mv); board.setHL({ [mv.to]: "ok" }); board.badge(mv.to, "ok"); board.flash("ok"); idx++;
      if (idx >= p.moves.length) { beep(failed ? "ok" : "win"); if (!failed) record(true); finish(true); return; }
      beep("ok"); setCard("ok", "Correct!", "Good move. Watch the reply, then find the next one.");
      await sleep(850); if (!alive) return;
      const r = g.move(u(p.moves[idx])); board.render(g, r); board.setHL({}); board.badge(null); idx++;
      setCard("", "Your turn", "Keep going. What's the follow-up?");
    } else {
      g.move(m); board.render(g, mv); board.setHL({ [mv.to]: "bad" }); board.badge(mv.to, "no"); board.flash("no"); board.shake(); beep("no");
      if (!failed) { failed = true; const d = rate(false); record(false); save(); setCard("no", "Incorrect" + (d ? ` (rating ${d})` : ""), "That's not it. Try again, or tap Solution to see the answer."); }
      else setCard("no", "Incorrect", "Still not it. Try again, or tap Solution.");
      await sleep(1000); if (!alive) return; g.undo(); board.render(g, null, true); board.setHL({}); board.badge(null);
      const lm = g.history({ verbose: true }).slice(-1)[0]; board.setLast(lm ? [lm.from, lm.to] : [p.moves[idx - 1].slice(0, 2), p.moves[idx - 1].slice(2, 4)]);
    }
  }
  $("#bHint").onclick = () => { if (done || idx % 2 === 0) return; if (!hinted) { hinted = true; } board.setHL({ [p.moves[idx].slice(0, 2)]: "hint" }); setCard("info", "Hint", "This piece is the key. What can it attack?"); };
  $("#bSol").onclick = async () => {
    if (done) return; board.badge(null); if (!failed) { failed = true; rate(false); record(false); save(); }
    done = true;
    while (idx < p.moves.length && alive) { const r = g.move(u(p.moves[idx])); board.render(g, r); board.setArrows([[r.from, r.to, "g"]]); idx++; await sleep(700); }
    board.setArrows([]); finish(false);
  };
  $("#bRetry").onclick = () => { pzMode.session = session; puzzlePlayer(p); };
  $("#bFlip").onclick = () => board.setFlip(!board.flip);
  $("#bNextP").onclick = () => puzzlePlayer();
}

// ================= LESSONS =================
VIEWS.lessons = () => {
  setTitle("Lessons");
  const groups = [...new Set(LESSONS.map(l => l.group))];
  const done = LESSONS.filter(l => S.lessons[l.id]).length;
  main.innerHTML = `<div class="wrap"><h2>Learn how strong players think</h2>
    <div class="card"><div class="row" style="margin-bottom:6px"><b class="grow">${done} of ${LESSONS.length} complete</b></div><div class="bar"><i style="width:${done / LESSONS.length * 100}%"></i></div></div>
    ${groups.map(gr => `<h3>${esc(gr)}</h3>` + LESSONS.filter(l => l.group === gr).map(l => `<button class="list-item" data-l="${l.id}"><span class="gr ${S.lessons[l.id] ? "g-ok" : ""}" style="${S.lessons[l.id] ? "" : "background:var(--card2)"}">${S.lessons[l.id] ? "✓" : LESSONS.indexOf(l) + 1}</span><span class="grow"><div class="t">${esc(l.title)}</div><div class="s">${esc(l.blurb)}${!S.lessons[l.id] && stepsOf(l.id).length ? ` · ${stepsOf(l.id).length} of ${l.steps.length} done` : ""}</div></span><span class="chev">›</span></button>`).join("")).join("")}
  </div>`;
  main.querySelectorAll("[data-l]").forEach(b => b.onclick = () => lessonPlayer(LESSONS.find(l => l.id === b.dataset.l)));
};
const stepsOf = id => (S.steps && S.steps[id]) || [];
const stepDone = (L, i) => !!S.lessons[L.id] || stepsOf(L.id).includes(i);
function markStep(L, i) { S.steps = S.steps || {}; const a = stepsOf(L.id); if (!a.includes(i)) { S.steps[L.id] = [...a, i].sort((x, y) => x - y); active(); save(); } }
const firstOpen = L => { for (let i = 0; i < L.steps.length; i++) if (!stepDone(L, i)) return i; return 0; };
// si omitted = resume at the first unfinished question. retry = redo a finished question.
function lessonPlayer(L, si, retry) {
  if (si == null) si = firstOpen(L);
  setTitle(L.title, true); stack = [() => VIEWS.lessons()];
  const st = L.steps[si]; const g = new Chess(st.fen); const task = st.task;
  const review = !!task && stepDone(L, si) && !retry;
  let ply = 0, solved = !task || review, alive = true; cleanup = () => { alive = false; };
  const me = g.turn();
  if (!task) markStep(L, si);
  const board = boardShell({ board: { canMove: () => !!task && !solved && g.turn() === me, side: () => me, onMove: m => tryMove(m) } });
  board.setFlip(task ? me === "b" : false);
  const open = firstOpen(L);
  $("#pTop").innerHTML = `<div class="dots" style="width:100%;margin:2px 0 0">${L.steps.map((_, i) => { const can = stepDone(L, i) || i <= Math.max(open, si); return `<button class="pdot ${i === si ? "cur" : stepDone(L, i) ? "on" : ""}" data-i="${i}" aria-label="Question ${i + 1}${stepDone(L, i) ? ", done" : ""}" ${can ? "" : "disabled"}></button>`; }).join("")}</div>`;
  $("#pTop").onclick = e => { const b = e.target.closest(".pdot"); if (b && !b.disabled && +b.dataset.i !== si) lessonPlayer(L, +b.dataset.i); };
  $("#pBot").innerHTML = task ? `<span class="pill">${review ? "Solved" : (me === "w" ? "White" : "Black") + " to move"}</span><span class="clk">Question ${si + 1} of ${L.steps.length}</span>` : `<span class="clk">Step ${si + 1} of ${L.steps.length}</span>`;
  const panel = $("#panel");
  panel.innerHTML = `<div class="coachcard"><div class="tx" id="lt"></div></div><div class="coachcard" id="fb" hidden></div>
    ${review ? `<div class="row" style="margin-bottom:10px"><button class="btn" id="rvBack" aria-label="Previous move">${ICON.prev}</button><span class="grow small mute" id="rvPos" style="text-align:center"></span><button class="btn" id="rvFwd" aria-label="Next move">${ICON.next}</button><button class="btn" id="rvRetry">${ICON.redo}Try again</button></div>` : ""}
    <div class="row" style="margin-bottom:10px"><button class="btn" id="lPrev" ${si === 0 ? "disabled" : ""} aria-label="Previous question">${ICON.prev}</button>${task && !review ? `<button class="btn" id="lHint">${ICON.hint}Hint</button><button class="btn" id="lShow">${ICON.eye}Show</button>` : ""}<button class="btn go grow" id="lNext" ${solved ? "" : "disabled"}>${si === L.steps.length - 1 ? "Finish" : "Next"}</button></div>`;
  $("#lt").textContent = st.text;
  const fb = $("#fb");
  const say = (cls, t, x) => { fb.hidden = false; fb.className = "coachcard" + (cls === "ok" || cls === "no" ? " " + cls : ""); fb.innerHTML = `<div class="hd"><span class="gr g-${cls}">${cls === "ok" ? "✓" : cls === "no" ? "✕" : "i"}</span><span>${esc(t)}</span></div><div class="tx">${esc(x || "")}</div>`; };
  board.render(g, null, true); board.setLast(null); board.setArrows(st.arrows || []); board.setMarks(st.marks || []);
  $("#lNext").onclick = () => { if (si < L.steps.length - 1) lessonPlayer(L, si + 1); else lessonDone(L); };
  $("#lPrev").onclick = () => si > 0 && lessonPlayer(L, si - 1);
  if (review) { // already solved: show the answer, let them step through it
    const t = new Chess(st.fen); const frames = [{ fen: t.fen(), mv: null }];
    for (const s of task.sol) { const m = t.move(s); if (!m) break; frames.push({ fen: t.fen(), mv: m }); }
    let fi = frames.length - 1;
    const showF = () => {
      const f = frames[fi]; board.render(new Chess(f.fen), null, true); board.setLast(f.mv ? [f.mv.from, f.mv.to] : null);
      board.setArrows(fi === 0 ? st.arrows || [] : []); board.setMarks(fi === 0 ? st.marks || [] : []); board.setHL({});
      board.badge(fi === frames.length - 1 && f.mv ? f.mv.to : null, "ok");
      $("#rvPos").textContent = fi === 0 ? "Start position" : `Move ${fi} of ${frames.length - 1}: ${f.mv.san}`;
      $("#rvBack").disabled = fi === 0; $("#rvFwd").disabled = fi === frames.length - 1;
    };
    say("ok", "Solved", task.ok); showF();
    $("#rvBack").onclick = () => { if (fi > 0) { fi--; showF(); } };
    $("#rvFwd").onclick = () => { if (fi < frames.length - 1) { fi++; showF(); } };
    $("#rvRetry").onclick = () => lessonPlayer(L, si, true);
    return;
  }
  function complete() { solved = true; markStep(L, si); $("#lNext").disabled = false; say("ok", "Correct!", task.ok); board.setArrows([]); $("#pTop .pdot.cur") && $("#pTop .pdot.cur").classList.add("on"); }
  async function tryMove(m) {
    const t = new Chess(g.fen()); const mv = t.move(m); if (!mv) return;
    const k = ply / 2; const acc = task.accept[k] || [task.sol[ply]];
    const okk = acc.map(strip).includes(strip(mv.san)) || (t.in_checkmate() && strip(task.sol[ply]).length && task.sol[ply].includes("#"));
    if (okk) {
      g.move(m); board.render(g, mv); board.setArrows([]); board.setMarks([]); board.setHL({ [mv.to]: "ok" }); board.badge(mv.to, "ok"); board.flash("ok"); ply++;
      if (ply >= task.sol.length) { beep("win"); complete(); return; }
      beep("ok"); say("ok", "Correct!", "Now watch the reply…"); await sleep(850); if (!alive) return;
      const r = g.move(task.sol[ply]); board.render(g, r); board.setHL({}); board.badge(null); ply++;
      if (ply >= task.sol.length) { complete(); return; }
      say("info", (me === "w" ? "Black" : "White") + " played " + r.san, "Your move. Keep going.");
    } else {
      g.move(m); board.render(g, mv); board.setHL({ [mv.to]: "bad" }); board.badge(mv.to, "no"); board.flash("no"); board.shake(); beep("no");
      const w = task.wrong && Object.keys(task.wrong).find(x => strip(x) === strip(mv.san));
      say("no", "Incorrect", w ? task.wrong[w] : "That's not the idea here. Try again, or tap Hint.");
      await sleep(1000); if (!alive) return; g.undo(); board.render(g, null, true); board.setHL({}); board.badge(null);
    }
  }
  if (!task) return;
  $("#lHint").onclick = () => { say("info", "Hint", task.hint || ""); const s = task.sol[ply]; const mv = new Chess(g.fen()).move(s); if (mv) board.setHL({ [mv.from]: "hint" }); };
  $("#lShow").onclick = async () => { if (solved) return; const mv = new Chess(g.fen()).move(task.sol[ply]); if (mv) board.setArrows([[mv.from, mv.to, "g"]]); say("info", "The move is " + task.sol[ply], "Play it on the board to continue."); };
}
function lessonDone(L) {
  S.lessons[L.id] = Date.now(); S.steps = S.steps || {}; S.steps[L.id] = L.steps.map((_, i) => i); active(); save();
  const next = LESSONS[LESSONS.indexOf(L) + 1];
  setTitle(L.title, true); stack = [() => VIEWS.lessons()];
  main.innerHTML = `<div class="wrap"><div class="banner"><div class="big">Lesson complete</div><p class="mute">${esc(L.title)}</p></div>
    ${L.practice ? `<div class="card"><b>Lock it in with practice</b><p class="small mute">Real puzzles that use these ideas, starting easy.</p><button class="btn go wide" id="prac">Practise 5 puzzles</button></div>` : ""}
    ${next ? `<button class="list-item" id="nextL"><span class="grow"><div class="s">Next lesson</div><div class="t">${esc(next.title)}</div></span><span class="chev">›</span></button>` : ""}
    <button class="btn wide" id="allL">All lessons</button></div>`;
  if (L.practice) $("#prac").onclick = () => { pzMode = { k: "practice", themes: L.practice.themes, max: L.practice.max, label: L.title + " practice" }; location.hash = "puzzles"; setTimeout(puzzlePlayer, 0); };
  if (next) $("#nextL").onclick = () => lessonPlayer(next);
  $("#allL").onclick = () => VIEWS.lessons();
}

// ================= OPENINGS =================
VIEWS.openings = () => {
  setTitle("Openings");
  const due = dueLines();
  main.innerHTML = `<div class="wrap"><h2>Your repertoire</h2>
    <p class="mute small">Learn each line with the reasons behind every move, then drill it from memory. Lines come back for review just before you'd forget them: 1, 3, 7, 14, 30 days.</p>
    ${due.length ? `<button class="btn go wide" id="revAll" style="margin-bottom:14px">Review ${due.length} due line${due.length > 1 ? "s" : ""}</button>` : ""}
    ${OPENINGS.map(c => { const ls = LINES.filter(x => x.c === c); const learned = ls.filter(x => S.srs[x.key]).length; const d = ls.filter(x => isDue(x.key)).length;
      return `<button class="list-item" data-c="${c.id}" style="flex-wrap:wrap"><span class="badge ${c.side === "mix" ? "" : c.side}">${c.side === "w" ? "White" : c.side === "b" ? "Black" : "Both"}</span><span class="grow"><div class="t">${esc(c.name)}</div><div class="s">${learned}/${ls.length} lines learned</div></span>${d ? `<span class="badge due">${d} due</span>` : ""}<span class="chev">›</span><div class="bar" style="width:100%"><i style="width:${learned / ls.length * 100}%"></i></div></button>`; }).join("")}
  </div>`;
  if (due.length) $("#revAll").onclick = () => reviewQueue();
  main.querySelectorAll("[data-c]").forEach(b => b.onclick = () => coursePage(OPENINGS.find(c => c.id === b.dataset.c)));
};
function srsLabel(id) {
  const s = srsOf(id); if (!s) return ["New", ""];
  if (s.due <= Date.now()) return ["Due", "due"];
  const d = Math.ceil((s.due - Date.now()) / DAY); return [`Review in ${d}d`, ""];
}
function coursePage(c) {
  setTitle(c.name, true); stack = [() => VIEWS.openings()];
  const ls = LINES.filter(x => x.c === c);
  main.innerHTML = `<div class="wrap"><p>${esc(c.summary)}</p>
    <div class="card"><b>Plans to remember</b><ul style="margin:8px 0 0;padding-left:20px">${c.plans.map(p => `<li class="small" style="margin-bottom:4px">${esc(p)}</li>`).join("")}</ul></div>
    <h3>Lines</h3>
    ${ls.map(x => { const [t, cls] = srsLabel(x.key); return `<button class="list-item" data-k="${x.key}"><span class="badge ${x.side}">${x.side === "w" ? "W" : "B"}</span><span class="grow"><div class="t">${esc(x.l.name)}</div><div class="s">${x.moves.length} moves · ${esc(x.l.moves.slice(0, 6).map(m => m[0]).join(" "))}…</div></span><span class="badge ${cls}">${t}</span></button>`; }).join("")}
  </div>`;
  main.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const x = lineById(b.dataset.k); linePlayer(x, S.srs[x.key] ? "drill" : "learn", () => coursePage(c)); });
}
function reviewQueue() {
  const due = dueLines(); if (!due.length) { toast("All caught up!"); VIEWS.openings(); return; }
  linePlayer(due[0], "drill", () => VIEWS.openings(), true);
}
function linePlayer(x, mode, back, queue) {
  setTitle(x.l.name, true); stack = [back];
  const g = new Chess(); let ply = 0, mistakes = 0, alive = true, waiting = false;
  cleanup = () => { alive = false; };
  const me = x.side;
  const board = boardShell({ board: { canMove: () => alive && !waiting && ply < x.moves.length && g.turn() === me, side: () => me, onMove: m => userMove(m) } });
  board.setFlip(me === "b");
  $("#pTop").innerHTML = `<span class="pill">${esc(x.c.name)}</span>`;
  $("#pBot").innerHTML = `<div class="seg" style="width:100%"><button data-m="learn">Learn</button><button data-m="drill">Drill</button></div>`;
  document.querySelectorAll("#pBot [data-m]").forEach(b => { b.classList.toggle("on", b.dataset.m === mode); b.onclick = () => linePlayer(x, b.dataset.m, back, queue); });
  const panel = $("#panel");
  panel.innerHTML = `<div class="coachcard" id="card"></div><div class="askout" id="askOut" hidden></div><div class="moves" id="mv"></div>
    <div class="ctrls"><button class="btn" id="oRestart">${ICON.redo}Restart</button><button class="btn" id="oHint">${ICON.hint}${mode === "learn" ? "Play it" : "Hint"}</button><button class="btn ask" id="oAsk">${ICON.chat}Why?</button></div>
    <div id="oEnd"></div>`;
  const card = $("#card");
  const setCard = (cls, t, tx) => { card.innerHTML = `<div class="hd">${cls ? `<span class="gr g-${cls}">${cls === "ok" ? "✓" : cls === "no" ? "✕" : cls === "book" ? "B" : "i"}</span>` : ""}<span>${esc(t)}</span></div><div class="tx">${esc(tx)}</div>`; };
  const moveNo = i => Math.floor(i / 2) + 1 + (i % 2 ? "..." : ".");
  const drawMoves = () => { $("#mv").innerHTML = movesHTML(g.history(), new Chess().fen()); $("#mv").scrollTop = 1e4; };
  board.render(g, null, true); drawMoves();
  function prompt() {
    if (ply >= x.moves.length) return endLine();
    if (g.turn() !== me) { waiting = true; setTimeout(autoPlay, ply === 0 ? 500 : 650); return; }
    waiting = false;
    const prev = ply > 0 ? x.l.moves[ply - 1] : null;
    const exp = new Chess(g.fen()).move(x.l.moves[ply][0]);
    if (mode === "learn") { board.setArrows([[exp.from, exp.to, "g"]]); setCard("book", prev ? moveNo(ply - 1) + " " + prev[0] : "Your move", (prev ? prev[1] + "\n\n" : "") + "Your move: play " + exp.san + " (the green arrow)."); }
    else { board.setArrows([]); setCard("", "Your move", (prev ? moveNo(ply - 1) + " " + prev[0] + ": " + prev[1] + "\n\n" : "") + "What do you play here?"); }
  }
  function autoPlay() {
    if (!alive) return;
    const mv = g.move(x.l.moves[ply][0]); board.render(g, mv); ply++; drawMoves();
    waiting = false;
    if (ply >= x.moves.length) { setCard("book", moveNo(ply - 1) + " " + mv.san, x.l.moves[ply - 1][1]); return endLine(); }
    prompt();
  }
  function userMove(m) {
    const t = new Chess(g.fen()); const mv = t.move(m); if (!mv) return;
    if (strip(mv.san) === x.moves[ply]) {
      g.move(m); board.render(g, mv); board.setArrows([]); drawMoves(); ply++;
      setCard("ok", moveNo(ply - 1) + " " + mv.san, x.l.moves[ply - 1][1]);
      if (ply >= x.moves.length) return endLine();
      waiting = true; setTimeout(() => { if (alive) autoPlay(); }, 1100);
    } else {
      board.shake(); mistakes++;
      const exp = new Chess(g.fen()).move(x.l.moves[ply][0]);
      board.setArrows([[exp.from, exp.to, "g"]]);
      setCard("no", mv.san + " isn't the line", `Your repertoire move is ${exp.san}. ${x.l.moves[ply][1]}\nPlay it to continue.`);
    }
  }
  function endLine() {
    waiting = true;
    const s = S.srs[x.key];
    let msg;
    if (mode === "learn") {
      if (!s) S.srs[x.key] = { box: 0, due: Date.now(), ts: Date.now(), reps: 0 };
      msg = "Line learned. Now drill it from memory to lock it in.";
    } else {
      const box = mistakes ? 1 : Math.min((s ? s.box : 0) + 1, INTERVALS.length - 1);
      S.srs[x.key] = { box, due: Date.now() + INTERVALS[box] * DAY - 36e5, ts: Date.now(), reps: (s ? s.reps : 0) + 1 };
      msg = mistakes ? `${mistakes} mistake${mistakes > 1 ? "s" : ""}. This line comes back tomorrow.` : `Perfect! Next review in ${INTERVALS[box]} day${INTERVALS[box] > 1 ? "s" : ""}.`;
    }
    active(); save();
    const more = dueLines().filter(d => d.key !== x.key);
    $("#oEnd").innerHTML = `<div class="banner"><div class="big">${mode === "learn" ? "Line complete" : mistakes ? "Keep practising" : "Perfect"}</div><p class="mute small">${esc(msg)}</p>
      ${mode === "learn" ? '<button class="btn go wide" id="oDrill">Drill it now</button>' : more.length ? `<button class="btn go wide" id="oMore">Next due line (${more.length})</button>` : '<button class="btn go wide" id="oBack">Done</button>'}
      <button class="btn wide" id="oPlay" style="margin-top:8px">Play from here vs the bot</button></div>`;
    const d = $("#oDrill"); if (d) d.onclick = () => linePlayer(x, "drill", back, queue);
    const mo = $("#oMore"); if (mo) mo.onclick = () => linePlayer(more[0], "drill", back, true);
    const bk = $("#oBack"); if (bk) bk.onclick = () => back();
    $("#oPlay").onclick = () => { G = { fen0: new Chess().fen(), sans: x.l.moves.map(m => m[0]), color: me, bot: S.settings.bot, rev: {}, botNotes: {}, name: x.l.name, over: null, start: Date.now(), firstPly: x.moves.length }; saveGame(); location.hash = "play"; };
  }
  $("#oRestart").onclick = () => linePlayer(x, mode, back, queue);
  $("#oHint").onclick = () => {
    if (ply >= x.moves.length || g.turn() !== me) return;
    const exp = new Chess(g.fen()).move(x.l.moves[ply][0]);
    if (mode === "learn") { userMove({ from: exp.from, to: exp.to, promotion: exp.promotion }); return; }
    mistakes++; board.setHL({ [exp.from]: "hint" }); setCard("info", "Hint", "Move this piece. (Hints count as a mistake for scheduling.)");
  };
  $("#oAsk").onclick = () => {
    const i = Math.max(0, ply - 1); const sans = x.l.moves.slice(0, i + 1).map(m => m[0]).join(" ");
    ask($("#askOut"), `Opening: ${x.c.name}, line "${x.l.name}". The student plays ${me === "w" ? "White" : "Black"}. Moves so far: ${sans}. The latest move ${x.l.moves[i][0]} has this short note: "${x.l.moves[i][1]}". Go deeper: explain the purpose of ${x.l.moves[i][0]}, what would go wrong with an obvious alternative, and the typical plans for the student in this opening.`);
  };
  prompt();
}

// ================= PROFILE =================
VIEWS.profile = () => {
  setTitle("Profile", true); stack = [() => go("home")];
  const note = authMsg ? `<div class="coachcard ${/confirmed|signed in|updated/i.test(authMsg) ? "ok" : ""}"><div class="tx">${esc(authMsg)}</div></div>` : ""; authMsg = null;
  const codeTools = `<h3>Progress code</h3>
    <div class="card"><p class="small mute">Moves your progress between copies of the app, for example from the Claude version into this one. Importing adds to what you have; nothing is lost.</p>
      <div class="row" style="gap:8px"><button class="btn grow" id="cpCode">Copy my code</button><button class="btn grow" id="inCode">Paste a code</button></div>
      <div id="codeBox" hidden style="margin-top:10px"><textarea id="codeTx" rows="4" class="inp" placeholder="Paste your progress code here" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="btn go wide" style="margin-top:8px" id="codeGo">Import progress</button></div></div>`;
  if (IN_CLAUDE || !sb) {
    main.innerHTML = `<div class="wrap"><h2>Your progress</h2>${note}<div class="card"><div class="small mute">${esc(syncNote)}.</div></div>${codeTools}</div>`;
    wireCode(); return;
  }
  if (recovering) {
    main.innerHTML = `<div class="wrap"><h2>Set a new password</h2><form class="card" id="rcF"><label class="lbl">New password<input class="inp" type="password" id="rcP" autocomplete="new-password" minlength="6" required></label><button class="btn go wide" style="margin-top:12px">Save password</button><div class="small" id="rcE" style="color:var(--blun);margin-top:8px"></div></form></div>`;
    $("#rcF").onsubmit = async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: $("#rcP").value }); if (error) { $("#rcE").textContent = error.message; return; } recovering = false; authMsg = "Password updated. You're signed in."; render(); };
    return;
  }
  if (me) {
    const nm = (me.user_metadata && me.user_metadata.name) || "";
    main.innerHTML = `<div class="wrap"><h2>${esc(nm || "Your profile")}</h2>${note}
      <div class="card"><div class="row"><span class="avatar">${esc((nm || me.email).charAt(0).toUpperCase())}</span><div class="grow"><div style="font-weight:800">${esc(nm || "No name yet")}</div><div class="small mute">${esc(me.email)}</div></div></div>
        <div class="small mute" style="margin-top:10px">${esc(syncNote)}. Puzzle rating ${S.puz.rating}, ${Object.keys(S.lessons).length} of ${LESSONS.length} lessons, ${Object.keys(S.srs).length} opening lines learned.</div></div>
      <form class="card" id="nmF"><label class="lbl">Display name<input class="inp" id="nmI" value="${esc(nm)}" maxlength="40" autocomplete="nickname"></label><button class="btn wide" style="margin-top:10px">Save name</button></form>
      ${codeTools}
      <button class="btn wide" style="margin-top:18px" id="outB">Sign out</button>
      <p class="small mute" style="margin-top:8px">Signing out clears this device. Your progress stays safe in your profile.</p></div>`;
    $("#nmF").onsubmit = async e => { e.preventDefault(); const { data, error } = await sb.auth.updateUser({ data: { name: $("#nmI").value.trim() } }); if (error) return toast(error.message); me = data.user; paintMe(); toast("Name saved"); render(); };
    $("#outB").onclick = async () => { clearTimeout(pushT); await push(); await sb.auth.signOut(); me = null; remote = null; resetLocal(); syncNote = "Saved on this device"; paintMe(); toast("Signed out"); go("home"); };
    wireCode(); return;
  }
  let mode = "up";
  const draw = () => {
    main.innerHTML = `<div class="wrap"><h2>${mode === "up" ? "Create your profile" : mode === "in" ? "Welcome back" : "Reset password"}</h2>${note}
      <p class="mute">${mode === "up" ? "Your puzzles, lessons and openings save to your profile, so you can pick up on any device." : mode === "in" ? "Sign in to load your progress." : "We'll email you a link to set a new password."}</p>
      <div class="seg" style="margin-bottom:12px"><button data-m="up" class="${mode === "up" ? "on" : ""}">Create profile</button><button data-m="in" class="${mode !== "up" ? "on" : ""}">Sign in</button></div>
      <form class="card" id="auF">
        ${mode === "up" ? `<label class="lbl">Name<input class="inp" id="auN" autocomplete="nickname" maxlength="40" required></label>` : ""}
        <label class="lbl">Email<input class="inp" type="email" id="auE" autocomplete="email" autocapitalize="off" required></label>
        ${mode !== "fp" ? `<label class="lbl">Password<input class="inp" type="password" id="auP" autocomplete="${mode === "up" ? "new-password" : "current-password"}" minlength="6" required></label>` : ""}
        <button class="btn go wide" style="margin-top:12px" id="auB">${mode === "up" ? "Create profile" : mode === "in" ? "Sign in" : "Send reset link"}</button>
        <div class="small" id="auX" style="margin-top:8px"></div>
      </form>
      ${mode === "in" ? `<button class="linkbtn" id="fpB">Forgot password?</button>` : ""}
      ${Object.keys(S.lessons).length || S.puz.n || Object.keys(S.srs).length ? `<p class="small mute" style="margin-top:14px">The progress already on this device will be added to your profile.</p>` : ""}
    </div>`;
    main.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
    if ($("#fpB")) $("#fpB").onclick = () => { mode = "fp"; draw(); };
    const msg = (t, ok) => { const x = $("#auX"); x.textContent = t; x.style.color = ok ? "var(--go)" : "var(--blun)"; };
    $("#auF").onsubmit = async e => {
      e.preventDefault(); const btn = $("#auB"); btn.disabled = true; msg("");
      const email = $("#auE").value.trim(), back = location.origin + location.pathname;
      try {
        if (mode === "up") {
          const { data, error } = await sb.auth.signUp({ email, password: $("#auP").value, options: { data: { name: $("#auN").value.trim() }, emailRedirectTo: back } });
          if (error) throw error;
          if (!data.session) msg("Almost done: check your email and tap the confirm link, then sign in here.", true);
        } else if (mode === "in") {
          const { error } = await sb.auth.signInWithPassword({ email, password: $("#auP").value });
          if (error) throw error;
        } else {
          const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: back });
          if (error) throw error; msg("Check your email for the reset link.", true);
        }
      } catch (err) { msg(/fetch|network/i.test(err.message) ? "Can't reach the server. Check your connection." : err.message); }
      btn.disabled = false;
    };
  };
  draw();
};
function wireCode() {
  $("#cpCode").onclick = async () => { const c = exportCode(); try { await navigator.clipboard.writeText(c); toast("Progress code copied"); } catch (e) { $("#codeBox").hidden = false; $("#codeTx").value = c; $("#codeTx").select(); toast("Select all and copy"); } };
  $("#inCode").onclick = () => { $("#codeBox").hidden = false; $("#codeTx").value = ""; $("#codeTx").focus(); };
  $("#codeGo").onclick = () => { try { importCode($("#codeTx").value); toast("Progress imported"); go("home"); } catch (e) { toast(e.message); } };
}

// ---------------- Offline + auto-update (web version only) ----------------
if (!IN_CLAUDE && "serviceWorker" in navigator && location.protocol === "https:") {
  let hadSW = !!navigator.serviceWorker.controller, waiting = false;
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadSW) { hadSW = true; return; } // first install, nothing to refresh
    if (route === "home" || document.hidden) location.reload(); else waiting = true; // don't interrupt a puzzle or game
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && waiting) location.reload(); });
}

render();
}
