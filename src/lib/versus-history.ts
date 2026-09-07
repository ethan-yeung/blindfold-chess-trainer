const ATTEMPTS_KEY = 'blindfold-trainer:versus-attempts';
const CURRENT_KEY = 'blindfold-trainer:versus-current';

export type VersusResult = 'win' | 'loss' | 'draw' | 'resigned' | 'abandoned';


export type VersusInProgress = {
  pgn: string;
  engineElo: number | null;
  mode: 'casual' | 'hard';
  boardPeeks: number[];
  logOpens: number[];
  illegalAttempts: number;
  startedAt: number;
};


export type VersusAttempt = {
  id: string;
  timestamp: number;
  engineElo: number | null;
  mode: 'casual' | 'hard';
  result: VersusResult;
  plies: number;
  illegalAttempts: number;
  boardPeeks: number[];
  logOpens: number[];
  pgn: string;
};

export function buildVersusAttempt(
  game: VersusInProgress,
  result: VersusResult,
  plies: number,
  pgn: string,
): VersusAttempt {
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    engineElo: game.engineElo,
    mode: game.mode,
    result,
    plies,
    illegalAttempts: game.illegalAttempts,
    boardPeeks: game.boardPeeks,
    logOpens: game.logOpens,
    pgn,
  };
}

export function loadVersusAttempts(): VersusAttempt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    return raw ? (JSON.parse(raw) as VersusAttempt[]) : [];
  } catch {
    return [];
  }
}

export function saveVersusAttempt(attempt: VersusAttempt): void {
  if (typeof window === 'undefined') return;
  const all = loadVersusAttempts();
  all.push(attempt);
  window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(all));
}

export function clearVersusAttempts(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ATTEMPTS_KEY);
}

export function loadCurrentGame(): VersusInProgress | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CURRENT_KEY);
    return raw ? (JSON.parse(raw) as VersusInProgress) : null;
  } catch {
    return null;
  }
}

export function saveCurrentGame(game: VersusInProgress): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(CURRENT_KEY, JSON.stringify(game));
}

export function clearCurrentGame(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(CURRENT_KEY);
}