# Pocket Chess Coach

Personal chess trainer. Live at https://kwendel94.github.io/chess-coach/ (add to the iPhone home screen from Safari: Share > Add to Home Screen). Works offline; profiles sync through Supabase.

- **Play**: six bots (400 to 2600), every move graded Best / Excellent / Good / Book / Inaccuracy / Mistake / Blunder with a plain-language reason, hints, threats, takebacks, accuracy at the end.
- **Openings**: repertoire courses (Italian, 1.e4 vs Sicilian/French/Caro/Scandi, Caro-Kann, QGD, London, traps). Every move has a note. Learn mode, then Drill with spaced repetition (1, 3, 7, 14, 30, 60, 120 days).
- **Lessons**: 11 interactive lessons (thinking routine, opening principles, tactics, mates, structure, endgames), each ending in themed puzzle practice.
- **Puzzles**: 2,941 Lichess puzzles (CC0), rated, by theme, from your openings, retry misses.
- **Profiles**: email and password accounts (Supabase). Progress saves to the cloud and merges across devices. A progress code moves progress between copies of the app.
- **Ask coach**: only in the Claude artifact version; hidden on the web.

## Editing content
- Openings: `data/openings.js` (each move is `[SAN, why]`).
- Lessons: edit `data/lessons.src.js`, then `npm install && npm run build:lessons` (Stockfish checks every task and fills accepted answers into `data/lessons.js`).

## Releasing an update
1. `node tools/stamp.js` (updates the offline cache version in `sw.js`; without it phones keep the old copy).
2. Commit and push the `gh-pages` branch. GitHub Pages is live about a minute later; phones switch on next open.

## Profiles setup (once)
- Supabase project URL and publishable key go in `js/config.js` (safe to be public).
- Run `supabase/setup.sql` in the Supabase SQL Editor.
- Supabase > Authentication > URL Configuration: Site URL `https://kwendel94.github.io/chess-coach/`.

## Credits
Stockfish 10 (GPL), chess.js (BSD), pieces by Cburnett (CC BY-SA 3.0), puzzles from the Lichess database (CC0).
