// Interactive chessboard: tap or drag to move, legal-move dots, arrows, highlights, promotion picker.
(function () {
  const FILES = "abcdefgh";
  const sqXY = (sq, flip) => {
    const f = FILES.indexOf(sq[0]), r = +sq[1] - 1;
    return flip ? [7 - f, r] : [f, 7 - r];
  };
  const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

  class Board {
    constructor(el, opts = {}) {
      this.el = el; this.opts = opts; this.flip = false;
      this.pieces = new Map(); // square -> element
      this.arrows = []; this.marks = []; this.hl = {}; this.sel = null; this.dests = [];
      el.classList.add("board");
      el.innerHTML = '<div class="sqs"></div><div class="hls"></div><div class="pcs"></div><svg class="arw" viewBox="0 0 800 800"></svg><div class="bdgs"></div><div class="promo" hidden></div>';
      this.sqs = el.querySelector(".sqs"); this.hls = el.querySelector(".hls");
      this.pcs = el.querySelector(".pcs"); this.bdgs = el.querySelector(".bdgs"); this.svg = el.querySelector(".arw"); this.promo = el.querySelector(".promo");
      this.drawSquares();
      el.addEventListener("pointerdown", e => this.down(e));
      window.addEventListener("pointermove", e => this.moveDrag(e), { passive: false });
      window.addEventListener("pointerup", e => this.up(e));
      el.addEventListener("contextmenu", e => e.preventDefault());
    }
    drawSquares() {
      let h = "";
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const f = this.flip ? 7 - x : x, r = this.flip ? y : 7 - y;
        const light = (f + r) % 2 === 1;
        let lab = "";
        if (x === 0) lab += `<i class="rk">${r + 1}</i>`;
        if (y === 7) lab += `<i class="fl">${FILES[f]}</i>`;
        h += `<div class="sq ${light ? "l" : "d"}">${lab}</div>`;
      }
      this.sqs.innerHTML = h;
    }
    setFlip(v) { if (this.flip === v) return; this.flip = v; this.drawSquares(); this.render(this.game, null, true); }
    sqFromPoint(cx, cy) {
      const b = this.el.getBoundingClientRect();
      const x = Math.floor((cx - b.left) / b.width * 8), y = Math.floor((cy - b.top) / b.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return null;
      return this.flip ? FILES[7 - x] + (y + 1) : FILES[x] + (8 - y);
    }
    place(el, sq) { const [x, y] = sqXY(sq, this.flip); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
    // Render a chess.js game. `move` (verbose) lets pieces slide.
    render(game, move, instant) {
      this.game = game; if (!game) return;
      const want = new Map();
      game.board().forEach((row, ri) => row.forEach((p, fi) => { if (p) want.set(FILES[fi] + (8 - ri), p.color + p.type); }));
      const old = this.pieces; const next = new Map(); const used = new Set();
      // Moving piece keeps its element so it animates.
      if (move && old.has(move.from)) {
        const el = old.get(move.from); used.add(move.from);
        const target = move.to; next.set(target, el);
        if (move.flags.includes("k") || move.flags.includes("q")) {
          const r = move.color === "w" ? "1" : "8";
          const [rf, rt] = move.flags.includes("k") ? ["h" + r, "f" + r] : ["a" + r, "d" + r];
          if (old.has(rf)) { next.set(rt, old.get(rf)); used.add(rf); }
        }
      }
      for (const [sq, el] of old) if (!used.has(sq) && want.get(sq) === el.dataset.p && !next.has(sq)) { next.set(sq, el); used.add(sq); }
      for (const [sq, el] of old) if (!used.has(sq)) el.remove();
      for (const [sq, code] of want) {
        let el = next.get(sq);
        if (!el) { el = document.createElement("div"); el.className = "pc"; this.pcs.appendChild(el); next.set(sq, el); if (!instant) el.classList.add("fade"); }
        if (el.dataset.p !== code) { el.dataset.p = code; el.style.backgroundImage = `url("${window.PIECES[code]}")`; }
        el.dataset.sq = sq; this.place(el, sq);
      }
      for (const [sq, el] of next) if (!want.has(sq)) { el.remove(); next.delete(sq); }
      this.pieces = next;
      if (instant) this.pcs.classList.add("noanim"); else this.pcs.classList.remove("noanim");
      requestAnimationFrame(() => requestAnimationFrame(() => this.pcs.classList.remove("noanim")));
      this.last = move ? [move.from, move.to] : this.last;
      if (instant && !move) this.last = this.last || null;
      this.sel = null; this.dests = [];
      this.paint();
    }
    setLast(m) { this.last = m; this.paint(); }
    setArrows(a) { this.arrows = a || []; this.drawArrows(); }
    setMarks(m) { this.marks = m || []; this.paint(); }
    setHL(map) { this.hl = map || {}; this.paint(); }
    paint() {
      let h = "";
      const add = (sq, cls) => { const [x, y] = sqXY(sq, this.flip); h += `<div class="hl ${cls}" style="transform:translate(${x * 100}%,${y * 100}%)"></div>`; };
      if (this.last) this.last.forEach(s => add(s, "last"));
      if (this.game && this.game.in_check()) {
        const t = this.game.turn();
        for (const [sq, el] of this.pieces) if (el.dataset.p === t + "k") add(sq, "chk");
      }
      for (const s of this.marks) add(s, "mark");
      for (const s in this.hl) add(s, this.hl[s]);
      if (this.sel) add(this.sel, "sel");
      if (Board.showDots !== false) for (const d of this.dests) add(d.to, d.captured ? "cap" : "mv");
      this.hls.innerHTML = h;
      this.drawArrows();
    }
    drawArrows() {
      const C = { g: "#7fb03b", r: "#e04b3c", o: "#f0a33a", b: "#4a90e2", y: "#f2d64b" };
      let s = '<defs>' + Object.entries(C).map(([k, c]) => `<marker id="ah${k}" markerWidth="4" markerHeight="4" refX="2.05" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="${c}"/></marker>`).join("") + "</defs>";
      for (const [a, b, c = "g"] of this.arrows) {
        const [x1, y1] = sqXY(a, this.flip), [x2, y2] = sqXY(b, this.flip);
        const cx1 = x1 * 100 + 50, cy1 = y1 * 100 + 50, cx2 = x2 * 100 + 50, cy2 = y2 * 100 + 50;
        const dx = cx2 - cx1, dy = cy2 - cy1, len = Math.hypot(dx, dy) || 1;
        const ex = cx2 - dx / len * 32, ey = cy2 - dy / len * 32;
        s += `<line x1="${cx1}" y1="${cy1}" x2="${ex}" y2="${ey}" stroke="${C[c] || c}" stroke-width="17" stroke-linecap="round" opacity=".82" marker-end="url(#ah${c in C ? c : "g"})"/>`;
      }
      this.svg.innerHTML = s;
    }
    canMove(sq) {
      if (!this.game || !this.opts.canMove || !this.opts.canMove()) return false;
      const p = this.game.get(sq); return p && p.color === this.game.turn() && (!this.opts.side || this.opts.side() === p.color);
    }
    select(sq) { this.sel = sq; this.dests = this.game.moves({ square: sq, verbose: true }); this.paint(); }
    down(e) {
      if (e.button > 0) return;
      const sq = this.sqFromPoint(e.clientX, e.clientY); if (!sq) return;
      if (!this.promo.hidden) return;
      if (this.sel && this.dests.some(d => d.to === sq)) { this.tryMove(this.sel, sq); return; }
      if (this.canMove(sq)) {
        e.preventDefault();
        this.select(sq);
        const el = this.pieces.get(sq);
        if (el) { this.drag = { el, sq, sx: e.clientX, sy: e.clientY, moved: false }; }
      } else { this.sel = null; this.dests = []; this.paint(); if (this.opts.onEmpty) this.opts.onEmpty(sq); }
    }
    moveDrag(e) {
      const d = this.drag; if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
      e.preventDefault();
      d.moved = true; const b = this.el.getBoundingClientRect(); const s = b.width / 8;
      d.el.classList.add("drag");
      d.el.style.transform = `translate(${e.clientX - b.left - s / 2}px,${e.clientY - b.top - s / 2}px) scale(1.12)`;
    }
    up(e) {
      const d = this.drag; if (!d) return; this.drag = null;
      d.el.classList.remove("drag");
      if (!d.moved) return;
      const sq = this.sqFromPoint(e.clientX, e.clientY);
      if (sq && sq !== d.sq && this.dests.some(m => m.to === sq)) { this.pcs.classList.add("noanim"); this.tryMove(d.sq, sq); requestAnimationFrame(() => this.pcs.classList.remove("noanim")); }
      else { this.place(d.el, d.sq); }
    }
    tryMove(from, to) {
      const cands = this.dests.filter(m => m.from === from && m.to === to);
      if (!cands.length) return;
      if (cands[0].flags.includes("p")) { this.askPromo(cands[0].color, to, p => this.commit({ from, to, promotion: p })); return; }
      this.commit({ from, to });
    }
    askPromo(color, to, cb) {
      const [x] = sqXY(to, this.flip);
      this.promo.innerHTML = ["q", "n", "r", "b"].map(p => `<button data-p="${p}" aria-label="Promote to ${NAMES[p]}" style="background-image:url('${window.PIECES[color + p]}')"></button>`).join("");
      this.promo.style.left = (x * 12.5) + "%"; this.promo.hidden = false;
      this.promo.onclick = ev => { const p = ev.target.dataset.p; if (!p) return; this.promo.hidden = true; cb(p); };
    }
    commit(m) { this.sel = null; this.dests = []; if (this.opts.onMove) this.opts.onMove(m); else this.paint(); }
    // Corner badge on a square: kind "ok" (check) or "no" (cross); null clears.
    badge(sq, kind) {
      this.bdgs.innerHTML = "";
      if (!sq) return;
      const [x, y] = sqXY(sq, this.flip);
      const d = document.createElement("div");
      d.className = "bdg " + kind + (x === 7 ? " edgeR" : "") + (y === 0 ? " edgeT" : "");
      d.style.transform = `translate(${x * 100}%,${y * 100}%)`;
      d.innerHTML = `<i>${kind === "ok" ? "✓" : "✕"}</i>`;
      this.bdgs.appendChild(d);
    }
    flash(kind) {
      this.el.classList.remove("flash-ok", "flash-no"); void this.el.offsetWidth;
      this.el.classList.add("flash-" + kind);
      clearTimeout(this._fl); this._fl = setTimeout(() => this.el.classList.remove("flash-ok", "flash-no"), 900);
    }
    shake() { this.el.classList.remove("shake"); void this.el.offsetWidth; this.el.classList.add("shake"); }
  }
  window.Board = Board;
  window.PIECE_NAMES = NAMES;
})();
