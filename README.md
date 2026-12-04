# Blindfold Trainer
 
Blindfold Trainer is a chess memory and visualization trainer. Positions get hidden, you rebuild them from memory, and every attempt is scored and tracked.
 
♟️ Live: [blindchesstrainer.vercel.app](https://blindchesstrainer.vercel.app/)
 
## About
 
Four training modes, each targeting a different part of board visualization: holding a static position in your head, tracking a sequence of moves, reading the quality of a game, and playing one out with no board at all. Every attempt is stored locally and broken down on the stats page, so weak spots (a board region, a piece type, a difficulty level) show up as numbers rather than a feeling.
 
All chess logic is computed by code. `chess.js` is the sole judge of legality and game state, so nothing about the training is guesswork.
 
## Modes
 
**Reconstruction**  
A real position flashes on screen, then vanishes. Rebuild it on an empty board and get scored piece by piece. Difficulty is set by piece count, with optional time limits.
 
**Move Recall**  
Play through the opening moves of a real game with the board hidden, entering each move from memory. Tracks first-try accuracy per move.
 
**Guess the Elo**  
Watch a real game unfold move by move and guess the players' rating. Scored on how close you land.
 
**Versus Engine**  
Play Stockfish. In blindfold mode the board is hidden and moves are typed in algebraic notation, with a configurable peek budget (unlimited, a few timed glimpses, or none at all). Play mode is a normal game on a visible board. Engine strength is selectable by target rating.
 
## Features
 
- Per-mode setup screens for difficulty, mode, side, and aids
- Local attempt history for every mode, with no account or backend
- Stats dashboard covering per-square accuracy, error patterns by board region and piece type, win rate by engine strength, and peek usage over time
- Resumable engine games, saved as PGN and restored on return
- Curated position and game pools built from a 315,000-game PGN dataset
- Responsive layouts and reduced-motion support throughout
 
## Tech Stack
 
**Framework:** Next.js (App Router), TypeScript, Tailwind CSS v4  
**Chess:** `chess.js` for game state and legality, `react-chessboard` for board rendering  
**Engine:** Stockfish 18 (WASM) in a Web Worker, lazy-loaded per route  
**Storage:** browser `localStorage`  
**Deployment:** Vercel
 
## Local Development
 
```bash
npm install
npm run dev
```
 
Runs on http://localhost:3000.
 
No backend, no database, no environment variables.
 
### Stockfish
 
The engine files live in `public/engine/` and are committed to the repo, so a fresh clone works without extra setup. They come from the `stockfish` npm package:
 
```bash
npm install stockfish
New-Item -ItemType Directory -Force -Path public\engine
Copy-Item node_modules\stockfish\bin\stockfish-18-lite-single.js, node_modules\stockfish\bin\stockfish-18-lite-single.wasm public\engine\
```
 
The lite single-threaded build is used deliberately. The multi-threaded builds need cross-origin isolation headers, and the full builds are over 100MB. This one is roughly 7MB and still far stronger than any human. It is loaded only on the Versus route, so no other page pays the download cost.
 
Stockfish is GPLv3. `Copying.txt` is included alongside the binary.
 
## Project Structure
 
```
blindfold-trainer/
├── public/
│   ├── engine/          # Stockfish WASM, fetched at runtime by the versus route
│   └── *.json           # curated position and game pools
└── src/
    ├── app/             # routes, one folder per mode plus a setup page each
    ├── components/      # board, carousel, modal, stats panels
    └── lib/             # chess logic, scoring, localStorage stores, stat aggregation
```
 
## Author
 
Built by [Ethan Yeung](https://github.com/ethan-yeung), UBC Sauder BCom + CS
 
