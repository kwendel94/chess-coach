// Turns engine output into plain-language coaching.
(function () {
  const { cpOf, winPct } = window.EngineUtil;
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const NAME = window.PIECE_NAMES;
  const uciMove = (g, u) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" });

  const pvSan = (fen, pv, n = 6) => {
    const g = new Chess(fen); const out = [];
    for (const u of pv.slice(0, n)) { const m = uciMove(g, u); if (!m) break; out.push(m.san); }
    return out;
  };
  // Format SAN list with move numbers from a FEN.
  const numbered = (fen, sans) => {
    const parts = fen.split(" "); let mv = +parts[5], white = parts[1] === "w"; const out = [];
    sans.forEach((s, i) => {
      if (white) out.push(mv + "." + s); else out.push(i === 0 ? mv + "..." + s : s);
      if (!white) mv++; white = !white;
    });
    return out.join(" ");
  };
  const material = g => {
    const m = { w: 0, b: 0 };
    g.board().forEach(r => r.forEach(p => { if (p) m[p.color] += VAL[p.type]; }));
    return m;
  };
  // Material change for `color` along a PV, following captures to the end.
  const swing = (fen, pv, color) => {
    const g = new Chess(fen); const m0 = material(g); let i = 0; let firstLoss = null;
    for (const u of pv) {
      if (i >= 4) { const nxt = new Chess(g.fen()).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }); if (!nxt || !nxt.captured) break; }
      const m = uciMove(g, u); if (!m) break; i++;
      if (m.captured && m.color !== color && !firstLoss) firstLoss = m;
      if (i >= 8) break;
    }
    const m1 = material(g); const opp = color === "w" ? "b" : "w";
    return { delta: (m1[color] - m1[opp]) - (m0[color] - m0[opp]), firstLoss };
  };
  const nullFen = fen => { const p = fen.split(" "); p[1] = p[1] === "w" ? "b" : "w"; p[3] = "-"; return p.join(" "); };
  const isDefended = (fen, sq, color) => { // is the piece on sq defended by its own side?
    const g = new Chess(nullFen(fen)); const p = g.get(sq); if (!p) return false;
    const opp = color === "w" ? "b" : "w";
    g.remove(sq); g.put({ type: "q", color: opp }, sq);
    const parts = g.fen().split(" "); parts[1] = color; parts[3] = "-";
    const h = new Chess(); if (!h.load(parts.join(" "))) return false;
    return h.moves({ verbose: true }).some(m => m.to === sq);
  };
  // What does a just-played move attack?
  const attacks = (fenAfter, move) => {
    const g = new Chess(nullFen(fenAfter)); const out = [];
    if (g.in_check && false) return out;
    for (const m of g.moves({ verbose: true })) {
      if (m.from !== move.to || !m.captured || m.captured === "k") continue;
      const vT = VAL[m.captured], vA = VAL[move.promotion || move.piece];
      if (vT > vA || !isDefended(fenAfter, m.to, m.color === "w" ? "b" : "w")) out.push(m);
    }
    return out;
  };
  const openFile = (g, file) => { for (let r = 1; r <= 8; r++) { const p = g.get(file + r); if (p && p.type === "p") return false; } return true; };

  // Short description of what a move does.
  function idea(fenBefore, m) {
    const g = new Chess(fenBefore); const mv = g.move(m.san || { from: m.from, to: m.to, promotion: m.promotion });
    if (!mv) return "";
    const bits = []; const full = +fenBefore.split(" ")[5];
    if (mv.flags.includes("k") || mv.flags.includes("q")) bits.push("castles, putting the king safe and connecting the rooks");
    if (mv.san.includes("#")) return "delivers checkmate";
    if (mv.captured) bits.push("captures the " + NAME[mv.captured]);
    if (mv.promotion) bits.push("promotes to a " + NAME[mv.promotion]);
    if (mv.san.includes("+")) bits.push("gives check");
    const homeRank = mv.color === "w" ? "1" : "8";
    if ((mv.piece === "n" || mv.piece === "b") && mv.from[1] === homeRank && full <= 15) bits.push("develops the " + NAME[mv.piece]);
    if (mv.piece === "p" && "de".includes(mv.to[0]) && full <= 10) bits.push("fights for the centre");
    if (mv.piece === "r" && mv.from[0] !== mv.to[0] && openFile(g, mv.to[0])) bits.push("puts the rook on the open " + mv.to[0] + "-file");
    const at = attacks(g.fen(), mv);
    if (at.length >= 2) bits.push("forks the " + at.slice(0, 2).map(a => NAME[a.captured] + " on " + a.to).join(" and the "));
    else if (at.length === 1 && !mv.captured) bits.push("attacks the " + NAME[at[0].captured] + " on " + at[0].to);
    if (!bits.length) {
      if (mv.piece === "p") bits.push("gains space with the pawn");
      else if (mv.piece === "k") bits.push("activates the king");
      else bits.push("improves the " + NAME[mv.piece]);
    }
    return bits.slice(0, 2).join(" and ");
  }

  function principleTip(fenBefore, mv, history) {
    const full = +fenBefore.split(" ")[5]; if (full > 10) return "";
    const home = mv.color === "w" ? "1" : "8";
    const undeveloped = new Chess(fenBefore).board().flat().filter(p => p && p.color === mv.color && (p.type === "n" || p.type === "b")).length;
    const g = new Chess(fenBefore); let minorsHome = 0;
    for (const f of "bcfg") { const p = g.get(f + home); if (p && p.color === mv.color && (p.type === "n" || p.type === "b")) minorsHome++; }
    if (mv.piece === "q" && full <= 6 && !mv.captured) return "Early queen moves let your opponent develop with tempo by attacking her.";
    if (mv.piece === "k" && !mv.flags.includes("k") && !mv.flags.includes("q")) return "Moving the king this early gives up castling.";
    if ((mv.piece === "n") && "ah".includes(mv.to[0])) return "A knight on the rim is dim: it controls half as many squares from the edge.";
    if (mv.piece === "p" && "abgh".includes(mv.to[0]) && minorsHome >= 2) return "Flank pawn moves don't develop pieces or fight for the centre. Develop first.";
    const same = history && history.filter(h => h.color === mv.color).slice(-3).some(h => h.to === mv.from);
    if (same && minorsHome >= 2 && !mv.captured) return "You moved the same piece twice while others are still at home.";
    return "";
  }

  const CLASSES = [
    { k: "best", t: "Best", max: 0.001 }, { k: "excellent", t: "Excellent", max: 2 }, { k: "good", t: "Good", max: 5 },
    { k: "inaccuracy", t: "Inaccuracy", max: 10 }, { k: "mistake", t: "Mistake", max: 20 }, { k: "blunder", t: "Blunder", max: 101 }
  ];
  const classify = (loss, isBest) => isBest ? CLASSES[0] : CLASSES.find(c => loss < c.max && c.k !== "best") || CLASSES[5];

  // before: analysis of fenBefore (user to move). after: analysis of fenAfter (opponent to move).
  function review({ fenBefore, fenAfter, mv, before, after, book, history }) {
    const me = mv.color; const B = before.lines[0]; const A = after.lines[0];
    const bestU = B.pv[0]; const playedU = mv.from + mv.to + (mv.promotion || "");
    const cpBefore = cpOf(B.score); const cpAfter = A ? -cpOf(A.score) : (new Chess(fenAfter).in_checkmate() ? 10000 : 0);
    const loss = Math.max(0, winPct(cpBefore) - winPct(cpAfter));
    let cls = classify(loss, bestU === playedU || cpAfter >= cpBefore - 5);
    if (book) cls = { k: "book", t: "Book" };
    const bestSan = pvSan(fenBefore, [bestU], 1)[0];
    const bestLine = numbered(fenBefore, pvSan(fenBefore, B.pv, 5));
    const arrows = [];
    let text = "";
    if (book) text = book;
    else if (cls.k === "best" || cls.k === "excellent") text = (cls.k === "best" ? "The engine's top choice. " : "") + "This move " + idea(fenBefore, mv) + ".";
    else {
      arrows.push([bestU.slice(0, 2), bestU.slice(2, 4), "g"]);
      const replyLine = A ? pvSan(fenAfter, A.pv, 4) : [];
      if (A && A.score.type === "mate" && A.score.v > 0) {
        text = `This allows mate in ${A.score.v}: ${numbered(fenAfter, pvSan(fenAfter, A.pv, A.score.v * 2 - 1))}.`;
        arrows.push([A.pv[0].slice(0, 2), A.pv[0].slice(2, 4), "r"]);
      } else if (B.score.type === "mate" && B.score.v > 0 && !(A && A.score.type === "mate" && A.score.v < 0)) {
        text = `You had mate in ${B.score.v} starting with ${bestSan}: ${bestLine}.`;
      } else {
        const lost = A ? swing(fenAfter, A.pv, me) : { delta: 0 };
        const missed = swing(fenBefore, B.pv, me);
        if (lost.delta <= -2 && loss >= 8) {
          const what = lost.firstLoss ? "your " + NAME[lost.firstLoss.captured] : "material";
          text = `This drops ${what}. Their best reply is ${replyLine[0]}${replyLine.length > 1 ? " (" + numbered(fenAfter, replyLine) + ")" : ""}.`;
          if (A) arrows.push([A.pv[0].slice(0, 2), A.pv[0].slice(2, 4), "r"]);
          text += ` Better was ${bestSan}, which ${idea(fenBefore, { san: bestSan })}.`;
        } else if (missed.delta >= 2 && loss >= 5) {
          text = `You missed ${bestSan}, which wins material: ${bestLine}.`;
        } else {
          text = `Better was ${bestSan}, which ${idea(fenBefore, { san: bestSan })}. Engine line: ${bestLine}.`;
        }
      }
      const tip = principleTip(fenBefore, mv, history);
      if (tip) text += " Tip: " + tip;
    }
    return { cls, loss, text, arrows, cpAfter, bestSan, bestLine };
  }

  // What is the opponent threatening right now? (null-move search)
  async function threat(engine, fen) {
    const g = new Chess(fen); if (g.in_check() || g.game_over()) return null;
    const nf = nullFen(fen); const t = new Chess(); if (!t.load(nf)) return null;
    const [cur, th] = [await engine.analyse(fen, { depth: 9, tag: "threat" }), await engine.analyse(nf, { depth: 9, tag: "threat" })];
    if (!cur || !th || !th.lines[0] || !cur.lines[0]) return null;
    const gain = cpOf(th.lines[0].score) + cpOf(cur.lines[0].score); // both from their own side's view
    if (gain < 150 && th.lines[0].score.type !== "mate") return null;
    const u = th.lines[0].pv[0]; const san = pvSan(nf, [u], 1)[0];
    const mate = th.lines[0].score.type === "mate" && th.lines[0].score.v > 0;
    const sw = swing(nf, th.lines[0].pv, nf.split(" ")[1]);
    const what = mate ? `mate in ${th.lines[0].score.v}` : sw.firstLoss ? `to win your ${NAME[sw.firstLoss.captured]}` : "a strong attack";
    return { uci: u, san, text: `Threat: ${san}, ${mate ? "with " : ""}${what}.` };
  }

  window.Coach = { review, threat, idea, pvSan, numbered, swing, CLASSES };
})();
