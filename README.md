# Pocket Chess Coach

Personal chess trainer, published privately as a Claude artifact:
https://claude.ai/artifact/8QnF1xVzUDGsg28pQ9Vhvn

- **Play**: six bots (400 to 2600), every move graded Best / Excellent / Good / Book / Inaccuracy / Mistake / Blunder with a plain-language reason, hints, threats, takebacks, accuracy at the end.
- **Openings**: repertoire courses (Italian, 1.e4 vs Sicilian/French/Caro/Scandi, Caro-Kann, QGD, London, traps). Every move has a note. Learn mode, then Drill with spaced repetition (1, 3, 7, 14, 30, 60, 120 days).
- **Lessons**: 11 interactive lessons (thinking routine, opening principles, tactics, mates, structure, endgames), each ending in themed puzzle practice.
- **Puzzles**: 2,941 Lichess puzzles (CC0), rated, by theme, from your openings, retry misses.
- **Ask coach**: sends the position and engine lines to Claude for an explanation.

## Editing content
- Openings: `data/openings.js` (each move is `[SAN, why]`).
- Lessons: edit `data/lessons.src.js`, then `npm install && npm run build:lessons` (Stockfish checks every task and fills accepted answers into `data/lessons.js`).

## Credits
Stockfish 10 (GPL), chess.js (BSD), pieces by Cburnett (CC BY-SA 3.0), puzzles from the Lichess database (CC0).
