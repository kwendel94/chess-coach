// Stockfish in a Web Worker, with a small built-in fallback engine.
(function () {
  const parseInfo = l => {
    const sc = l.match(/score (cp|mate) (-?\d+)/); if (!sc || !l.includes(" pv ")) return null;
    const mp = l.match(/multipv (\d+)/); const d = l.match(/ depth (\d+)/);
    return { k: mp ? +mp[1] : 1, depth: d ? +d[1] : 0, score: { type: sc[1], v: +sc[2] }, pv: l.split(" pv ")[1].trim().split(/\s+/).filter(x => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x)) };
  };

  class Engine {
    constructor() {
      this.queue = []; this.busy = null; this.ready = false; this.kind = "loading";
      this.readyP = new Promise(res => (this._res = res));
      try {
        this.w = new Worker("stockfish.js");
        this.w.onmessage = e => this.onLine(String(e.data));
        this.w.onerror = () => this.fallback();
        this.w.postMessage("uci");
        this.t = setTimeout(() => { if (!this.ready) this.fallback(); }, 9000);
      } catch (err) { this.fallback(); }
    }
    fallback() {
      if (this.kind === "lite") return;
      clearTimeout(this.t); try { this.w && this.w.terminate(); } catch (e) {}
      this.w = null; this.kind = "lite"; this.ready = true; this._res();
      if (this.busy) { const b = this.busy; this.busy = null; this.queue.unshift(b); }
      this.pump();
    }
    onLine(l) {
      if (l === "uciok") { this.w.postMessage("setoption name Hash value 32"); this.w.postMessage("isready"); return; }
      if (l === "readyok" && !this.ready) { clearTimeout(this.t); this.ready = true; this.kind = "stockfish"; this._res(); this.pump(); return; }
      const j = this.busy; if (!j) return;
      if (l.startsWith("info")) { const i = parseInfo(l); if (i) { j.lines[i.k] = i; if (j.onInfo && i.k === 1) j.onInfo(i); } }
      else if (l.startsWith("bestmove")) {
        this.busy = null;
        const lines = Object.keys(j.lines).sort((a, b) => a - b).map(k => j.lines[k]);
        j.resolve({ best: l.split(" ")[1], lines, engine: "stockfish" });
        this.pump();
      }
    }
    // opts: depth, movetime, multipv, skill
    analyse(fen, opts = {}) {
      return new Promise(resolve => { this.queue.push({ fen, opts, resolve, lines: {}, onInfo: opts.onInfo, tag: opts.tag }); this.pump(); });
    }
    cancel(tag) {
      this.queue = this.queue.filter(j => { if (j.tag === tag) { j.resolve(null); return false; } return true; });
      if (this.busy && this.busy.tag === tag && this.w) this.w.postMessage("stop");
    }
    pump() {
      if (!this.ready || this.busy || !this.queue.length) return;
      const j = this.queue.shift(); this.busy = j;
      if (this.kind === "lite") {
        setTimeout(() => { const r = liteSearch(j.fen, j.opts); this.busy = null; j.resolve(r); this.pump(); }, 10);
        return;
      }
      const o = j.opts, w = this.w;
      w.postMessage("setoption name MultiPV value " + (o.multipv || 1));
      w.postMessage("setoption name Skill Level value " + (o.skill == null ? 20 : o.skill));
      w.postMessage("position fen " + j.fen);
      w.postMessage(o.movetime ? "go movetime " + o.movetime : "go depth " + (o.depth || 12));
    }
  }

  // ---------- Score helpers ----------
  // cp from the side to move's view; mate scores become large numbers.
  const cpOf = s => !s ? 0 : s.type === "mate" ? (s.v > 0 ? 10000 - s.v * 10 : -10000 - s.v * 10) : s.v;
  const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
  const fmt = (s, turn) => { // White's point of view, like an eval bar
    if (!s) return "0.0";
    const sign = turn === "w" ? 1 : -1;
    if (s.type === "mate") { const m = s.v * sign; return (m > 0 ? "M" : "-M") + Math.abs(s.v); }
    const v = s.v * sign / 100; return (v > 0 ? "+" : "") + v.toFixed(1);
  };

  // ---------- Lite fallback engine (alpha-beta on chess.js) ----------
  const VAL = { p: 100, n: 310, b: 325, r: 500, q: 900, k: 0 };
  const PST_P = [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0];
  const PST_N = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
  const evalBoard = g => {
    let s = 0; const b = g.board();
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const p = b[r][f]; if (!p) continue;
      const idx = p.color === "w" ? r * 8 + f : (7 - r) * 8 + f;
      let v = VAL[p.type] + (p.type === "p" ? PST_P[idx] : p.type === "n" || p.type === "b" ? PST_N[idx] / 2 : 0);
      s += p.color === "w" ? v : -v;
    }
    return g.turn() === "w" ? s : -s;
  };
  const order = ms => ms.sort((a, b) => (b.captured ? VAL[b.captured] * 10 - VAL[b.piece] : 0) - (a.captured ? VAL[a.captured] * 10 - VAL[a.piece] : 0));
  function ab(g, d, a, b) {
    if (g.in_checkmate()) return -100000 - d;
    if (g.in_draw() || g.in_stalemate()) return 0;
    if (d <= 0) return quies(g, a, b, 3);
    for (const m of order(g.moves({ verbose: true }))) {
      g.move(m); const v = -ab(g, d - 1, -b, -a); g.undo();
      if (v >= b) return b; if (v > a) a = v;
    }
    return a;
  }
  function quies(g, a, b, d) {
    const st = evalBoard(g); if (st >= b) return b; if (st > a) a = st; if (d === 0) return a;
    for (const m of order(g.moves({ verbose: true }).filter(m => m.captured))) {
      g.move(m); const v = -quies(g, -b, -a, d - 1); g.undo();
      if (v >= b) return b; if (v > a) a = v;
    }
    return a;
  }
  function liteSearch(fen, o) {
    const g = new Chess(fen); const depth = Math.min(3, Math.max(1, Math.round((o.depth || 8) / 4)));
    const res = [];
    for (const m of order(g.moves({ verbose: true }))) {
      g.move(m); const v = -ab(g, depth - 1, -1e9, 1e9); g.undo();
      res.push({ m, v });
    }
    res.sort((x, y) => y.v - x.v);
    const mk = r => ({ k: 1, depth, score: Math.abs(r.v) > 90000 ? { type: "mate", v: r.v > 0 ? 1 : -1 } : { type: "cp", v: r.v }, pv: [r.m.from + r.m.to + (r.m.promotion || "")] });
    const lines = res.slice(0, o.multipv || 1).map(mk);
    return { best: lines[0] ? lines[0].pv[0] : "(none)", lines, engine: "lite" };
  }

  // ---------- Bots ----------
  // Human-like strength: pick among the top moves with a temperature, plus occasional slips.
  const BOTS = [
    { id: 0, name: "Pawn", elo: 400, depth: 2, multipv: 8, temp: 260, slip: 0.25, desc: "Just learning. Hangs pieces often." },
    { id: 1, name: "Knight", elo: 800, depth: 4, multipv: 6, temp: 140, slip: 0.12, desc: "Knows the rules of thumb, misses tactics." },
    { id: 2, name: "Bishop", elo: 1100, depth: 6, multipv: 5, temp: 80, slip: 0.06, desc: "Solid club beginner." },
    { id: 3, name: "Rook", elo: 1400, depth: 8, multipv: 4, temp: 45, slip: 0.03, desc: "Sees most two-move tactics." },
    { id: 4, name: "Queen", elo: 1800, depth: 11, multipv: 3, temp: 18, slip: 0.0, desc: "Strong club player." },
    { id: 5, name: "Engine", elo: 2600, depth: 16, multipv: 1, temp: 0, slip: 0, desc: "Full strength. Good luck." }
  ];
  async function botMove(engine, fen, bot) {
    const r = await engine.analyse(fen, { depth: bot.depth, multipv: bot.multipv, tag: "bot" });
    if (!r || !r.lines.length) return r && r.best;
    const lines = r.lines.filter(l => l.pv.length);
    if (bot.temp === 0 || lines.length === 1) return lines[0].pv[0];
    if (Math.random() < bot.slip) { // a human slip: any legal move that isn't a total disaster at low level
      const g = new Chess(fen); const ms = g.moves({ verbose: true });
      const m = ms[Math.floor(Math.random() * ms.length)]; return m.from + m.to + (m.promotion || "");
    }
    const best = cpOf(lines[0].score);
    const w = lines.map(l => Math.exp(-(best - cpOf(l.score)) / bot.temp));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lines.length; i++) { x -= w[i]; if (x <= 0) return lines[i].pv[0]; }
    return lines[0].pv[0];
  }

  window.Engine = Engine; window.EngineUtil = { cpOf, winPct, fmt, BOTS, botMove };
})();
