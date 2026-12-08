// Lesson source. A build step (tools/build-lessons.js) checks every task with Stockfish,
// fills `accept` (all moves that are about as good as the intended one) and `?` replies.
// Step fields: pgn | fen, text, arrows [[from,to,color]], marks [sq], task {sol, wrong, ok, hint}
window.LESSONS_SRC = [
{ id: "think", group: "Foundations", title: "How to think on every move",
  blurb: "A three-question routine that stops most blunders before they happen.",
  steps: [
    { pgn: "", text: "Strong players don't just look for good moves. Every single move they ask three questions:\n1. What did my opponent's last move do? What does it threaten?\n2. What are my checks, captures and threats (CCT)? Forcing moves first.\n3. Blunder check: after the move I want to play, what is their best reply?\nLet's practise each one." },
    { pgn: "e4 e5 Bc4 Nc6 Qh5", text: "Question 1. White just played Qh5. What does it threaten? The queen and bishop both hit f7, a square only your king defends. Qxf7 would be checkmate. Stop it.",
      arrows: [["h5","f7","r"],["c4","f7","r"]],
      task: { sol: ["g6"], hint: "Block the queen's path or add a defender to f7.", ok: "Right. ...g6 blocks the queen AND attacks it, so you gain time.",
        wrong: { "Nf6": "Nf6 attacks the queen, but White simply plays Qxf7#. Always answer their threat first." } } },
    { pgn: "e4 e5 Bc4 Nc6 Qh5 Nf6", text: "Here Black skipped question 1: they only saw their own idea (hitting the queen). Punish it.",
      task: { sol: ["Qxf7#"], hint: "Which square did Black stop defending?", ok: "Checkmate. That is why question 1 comes first." } },
    { pgn: "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7", text: "Question 2: checks, captures, threats. White's knight forks your queen and rook. Before saving anything, look at every forcing move you have.",
      task: { sol: ["Qxg2"], hint: "A capture that also threatens the rook and the king's shelter.", ok: "Qxg2 grabs a pawn with a threat on h1 and a mating attack. Forcing moves beat defensive ones." } },
    { pgn: "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2", text: "Question 3: the blunder check. Bc3 looks natural (it attacks the queen) but after Bc3, what does Black have? ...Bb4! pins the bishop and the game collapses. Find a move that keeps everything safe.",
      task: { sol: ["?"], hint: "Before you move, ask: what is Black's best reply?", ok: "Good. You checked their best reply before moving.",
        wrong: { "Bc3": "Blunder check fails: ...Bb4! pins the bishop to the queen and ...Qc1# is coming." } } }
  ], practice: { themes: ["hangingPiece", "mateIn1"], max: 1000 } },

{ id: "opening", group: "Foundations", title: "Opening principles",
  blurb: "Centre, develop, castle. Why each one matters.",
  steps: [
    { pgn: "", text: "The opening has three jobs: control the centre, develop your pieces, and make your king safe. Pieces in the centre reach more squares, so whoever controls e4, d4, e5 and d5 has more options.", marks: ["e4","d4","e5","d5"] },
    { pgn: "", text: "Make a first move that fights for the centre.", task: { sol: ["e4"], hint: "A central pawn or a knight towards the centre.", ok: "Good. That move fights for the key central squares and opens lines for your pieces." } },
    { pgn: "e4 e5", text: "Develop with a threat when you can: a move that develops AND attacks gives your opponent less time.",
      task: { sol: ["Nf3"], hint: "Which piece can develop and attack e5?", ok: "Nf3 develops and attacks e5. Black must spend their move defending." } },
    { pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5", text: "Both sides have developed. Your king is still in the centre where lines will open. Make it safe.",
      task: { sol: ["O-O"], hint: "One move: king to safety, rook towards the centre.", ok: "Castling tucks the king away and brings the rook into play." } },
    { pgn: "e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Qb3 Qe7 Nc3 Nd4", text: "Why not bring the queen out early? Look: White has moved the queen four times. Black developed three pieces with tempo by attacking it. Every move you spend running with your queen is a move you didn't develop." }
  ], practice: { themes: ["opening"], max: 1100 } },

{ id: "values", group: "Foundations", title: "Piece values and counting",
  blurb: "Count attackers and defenders before every capture.",
  steps: [
    { fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1", text: "Approximate values: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless. Two bishops together are worth a little more than bishop and knight. These numbers guide trades: give 3 for 5, never 9 for 3 without a reason." },
    { pgn: "e4 e5 Nf3 Nc6", text: "Counting: e5 is attacked once (Nf3) and defended once (Nc6). If you take with the knight, Black takes back and you've traded 3 for 1. Make a good move that doesn't throw the knight away.",
      arrows: [["f3","e5","r"],["c6","e5","g"]],
      task: { sol: ["Bb5"], hint: "Develop, maybe adding pressure on the defender of e5.", ok: "Good. Bb5 even attacks the defender of e5 (the Ruy Lopez idea).",
        wrong: { "Nxe5": "e5 is defended by the c6 knight. After ...Nxe5 you've given a knight for a pawn." } } },
    { pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 Nxe4", text: "Black took e4. It looks like the knight is attacked once and defended zero times, so take it. (Black has a trick coming, see the Forks lesson.)",
      task: { sol: ["Nxe4"], hint: "Take the free piece.", ok: "Correct count. Next, Black uses a pawn fork to win the piece back." } }
  ], practice: { themes: ["hangingPiece"], max: 1250 } },

{ id: "forks", group: "Tactics", title: "Forks and double attacks",
  blurb: "One piece, two targets. The most common tactic in chess.",
  steps: [
    { fen: "r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1", text: "A fork attacks two things at once; your opponent can only save one. Knights are the best forkers because they jump and can't be blocked. Find the knight fork.",
      task: { sol: ["Nc7+", "?", "Nxa8"], hint: "A check that also hits the rook.", ok: "Nc7+ forks king and rook. The king must move and the rook falls." } },
    { pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 Nxe4 Nxe4", text: "From the last lesson: White took the knight. Now Black wins it back with a pawn fork. Pawns forking pieces is extra strong because a pawn is worth so little.",
      task: { sol: ["d5"], hint: "A pawn move that hits two white pieces.", ok: "The fork trick: ...d5 attacks the bishop and the knight. Black regains the piece with a great centre." } },
    { pgn: "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6", text: "Morphy's famous Opera Game (1858). Black has left f7 and b7 thinly guarded. Find the queen move that attacks both.",
      task: { sol: ["Qb3"], hint: "The queen can eye f7 (with the bishop) and b7 on the same diagonal.", ok: "Qb3: a double attack on f7 and b7. Black can't defend both comfortably." } }
  ], practice: { themes: ["fork"], max: 1300 } },

{ id: "pins", group: "Tactics", title: "Pins and skewers",
  blurb: "Attack through one piece to hit the one behind it.",
  steps: [
    { pgn: "d4 d5 c4 e6 Nc3 Nf6 Bg5", text: "A pin: the f6 knight can't move without exposing the queen on d8. That's a relative pin (moving is legal but costly). If the piece behind were the king it would be an absolute pin: moving would be illegal.", arrows: [["g5","d8","r"]] },
    { pgn: "e4 e5 Nf3 Nf6 Nxe5 Nxe4", text: "Black copied you and took e4. Their knight is on the e-file with their king behind it. Pin it.",
      task: { sol: ["Qe2"], acceptOnly: ["Qe2"], hint: "Line up your queen on the e-file.", ok: "Qe2 pins the knight to the king. If it moves away, a discovered check is coming (next lesson)." } },
    { fen: "3q4/8/8/3k4/8/8/8/K3R3 w - - 0 1", text: "A skewer is a reverse pin: you attack the more valuable piece first; when it moves, you take what was behind it.",
      task: { sol: ["Rd1+", "?", "Rxd8"], hint: "Check the king along the file the queen is on.", ok: "Rd1+ skewers king and queen. The king must step aside and the queen is lost." } }
  ], practice: { themes: ["pin", "skewer"], max: 1350 } },

{ id: "discovered", group: "Tactics", title: "Discovered attacks",
  blurb: "Move one piece to unmask another. Two threats in one move.",
  steps: [
    { pgn: "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6", text: "A discovered attack: moving one piece opens a line for another. When the unmasked piece gives check it's a discovered check, and the moving piece can attack anything it likes. Find it.",
      task: { sol: ["Nc6+"], hint: "Move the e5 knight so the queen checks, and hit something big with the knight.", ok: "Nc6+: discovered check from the queen, and the knight attacks the black queen. White wins the queen." } },
    { fen: "4k3/1q6/8/8/4B3/8/5PPP/4R1K1 w - - 0 1", text: "Your bishop stands on the e-file in front of your rook, with the black king behind. Any bishop move unmasks a check. Choose the bishop move that does the most damage.",
      arrows: [["e1","e8","r"]],
      task: { sol: ["Bxb7+"], acceptOnly: ["Bxb7+"], hint: "The bishop can capture something big while the rook gives check.", ok: "Bxb7 takes the queen and the rook gives check at the same time. Black can't recapture: they must deal with check first." } }
  ], practice: { themes: ["discoveredAttack", "discoveredCheck"], max: 1400 } },

{ id: "defender", group: "Tactics", title: "Removing the defender",
  blurb: "If a piece is protected only once, attack or remove its protector.",
  steps: [
    { pgn: "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6", text: "Legal's trap. The g4 bishop pins your knight to the queen, but it's only a relative pin. Black's last move (...g6) did nothing for defence. Find the shocking move.",
      task: { sol: ["Nxe5", "Bxd1", "Bxf7+", "Ke7", "Nd5#"], hint: "Break the pin by ignoring it: a capture that opens lines to f7.", ok: "If Black grabs the queen, three minor pieces deliver mate. Even after ...dxe5, Qxg4 wins a pawn. A relative pin can be broken when the reward is big enough." } }
  ], practice: { themes: ["capturingDefender", "deflection", "attraction"], max: 1450 } },

{ id: "mates", group: "Checkmates", title: "Mating patterns",
  blurb: "Back rank, smothered mate and the ladder.",
  steps: [
    { fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", text: "Back-rank mate: the king is boxed in by its own pawns. A rook or queen on the back rank finishes it. This pattern decides thousands of games at every level.",
      task: { sol: ["Rd8#"], hint: "Reach the 8th rank.", ok: "Rd8#. Prevention: give your own king an escape square ('luft') with h3 or g3 when the back rank is weak." } },
    { fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1", text: "Smothered mate: the king is surrounded by its own pieces, and a knight (which can't be blocked) delivers mate.",
      task: { sol: ["Nf7#"], hint: "Which square does the knight check h8 from?", ok: "Nf7#. The king's own rook and pawns are its prison." } },
    { fen: "8/8/6k1/R7/8/8/8/1R5K w - - 0 1", text: "The ladder: two rooks take turns. The rook on a5 already cuts the king off from the 5th rank. Check on the 6th, then the 7th, then the 8th, one rook at a time, and keep the rooks far from the king.",
      task: { sol: ["Rb6+", "?", "Ra7+", "?", "Rb8#"], hint: "Use the rook that is NOT guarding the 5th rank.", ok: "One rook checks, the other guards the rank behind. Up the ladder to mate." } }
  ], practice: { themes: ["backRankMate", "smotheredMate", "mateIn2"], max: 1500 } },

{ id: "structure", group: "Strategy", title: "Pawn structure and plans",
  blurb: "Pawns can't move backwards, so they decide your long-term plan.",
  steps: [
    { pgn: "e4 e6 d4 d5 e5", text: "Pawn chains: White's d4-e5 chain points at Black's kingside, which tells White to attack there. Rule: attack a chain at its BASE, the pawn that holds the others up. Here the base is d4.",
      arrows: [["d4","e5","g"]],
      task: { sol: ["c5"], acceptOnly: ["c5"], hint: "Which pawn break hits d4?", ok: "...c5 attacks the base. If d4 falls, e5 loses its support." } },
    { pgn: "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Be2 Nc6 O-O cxd4 cxd4", text: "The isolated queen's pawn (IQP) on d4 has no pawn neighbours, so it can only be protected by pieces. Plus: open files, active pieces, an outpost on e5. Minus: in an endgame it's a target. The side with the IQP attacks; the other side trades pieces.",
      marks: ["d4","e5","c5"] },
    { fen: "8/6k1/8/2P5/8/8/6K1/8 w - - 0 1", text: "A passed pawn has no enemy pawns in front of it or on the files next to it. 'Passed pawns must be pushed.' Rule of the square: draw a square from the pawn to its promotion rank. If the enemy king can't step into it, the pawn promotes alone.",
      task: { sol: ["c6"], acceptOnly: ["c6"], hint: "Can the black king catch it? Count the square.", ok: "The black king is outside the square (c5-c8-f8-f5). The pawn runs home." } }
  ], practice: { themes: ["advancedPawn", "promotion"], max: 1500 } },

{ id: "activity", group: "Strategy", title: "Piece activity",
  blurb: "Open files, outposts and the seventh rank.",
  steps: [
    { fen: "r4rk1/pp3ppp/2n5/8/8/2N5/PP3PPP/R4RK1 w - - 0 1", text: "Rooks belong on open files (files with no pawns). From there they invade the 7th rank, where they attack pawns from the side and trap the king. Put a rook on an open file.",
      marks: ["c1","d1","e1"],
      task: { sol: ["Rad1"], acceptOnly: ["Rad1","Rfd1","Rae1","Rfe1","Rac1","Rfc1"], hint: "The c, d and e files are open.", ok: "A rook on an open file controls the whole file. Next, it can head for the 7th rank." } },
    { fen: "6k1/1R3ppp/8/8/8/8/5PPP/6K1 w - - 0 1", text: "A rook on the 7th rank attacks pawns that can't be defended by other pawns. Pick up what it attacks.",
      task: { sol: ["Rb8#"], hint: "Checks first: can you trap the king on the back rank?", ok: "Checkmate. Grabbing a pawn would have been nice; checking first found something better." } },
    { pgn: "e4 e6 d4 d5 Nd2 c5 exd5 exd5 Ngf3 Nc6 Bb5 Bd6 dxc5 Bxc5 O-O Ne7 Nb3 Bd6", text: "An outpost is a square that enemy pawns can no longer attack. Here d4 is White's dream square: no black pawn can ever kick a knight from it. Put a knight there.",
      marks: ["d4"],
      task: { sol: ["Nbd4"], acceptOnly: ["Nbd4","Nfd4"], hint: "Which knight can reach the outpost?", ok: "A knight on an outpost is often as strong as a rook." } }
  ], practice: { themes: ["quietMove", "trappedPiece"], max: 1500 } },

{ id: "endgame", group: "Endgames", title: "King and pawn endings",
  blurb: "Opposition: the key idea behind every pawn ending.",
  steps: [
    { fen: "8/8/4k3/8/8/4K3/4P3/8 w - - 0 1", text: "In the endgame the king becomes an attacking piece. Rule 1: king in FRONT of the pawn. Opposition: kings facing each other with one square between them; the side NOT to move holds the opposition and wins the standoff.",
      task: { sol: ["Kf4"], hint: "Advance your king ahead of the pawn, not the pawn.", ok: "Leading with the king. Pushing the pawn first usually lets the defender block it." } },
    { fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1", text: "With your king on the 6th rank in front of the pawn, you win no matter who moves. Win it.",
      task: { sol: ["Kd6", "?", "e6"], hint: "Step to the side to make room for the pawn.", ok: "King on the 6th in front of the pawn always wins." } },
    { fen: "4k3/8/8/4K3/4P3/8/8/8 w - - 0 1", text: "White to move. Take the opposition so the black king must give way.",
      task: { sol: ["Ke6"], hint: "Face the black king with one square between you.", ok: "Black must step aside and your king marches in." } }
  ], practice: { themes: ["pawnEndgame"], max: 1600 } }
];
