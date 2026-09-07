import type { VersusAttempt } from './versus-history';

export type EloBucket = {
    key: string;
    label: string;
    games: number;
    wins: number;
    losses: number;
    draws: number;
    resigned: number;
    winRate: number;
    peeks: number;
    peeksPerGame: number;
};

export type VersusStats = {
    total: number;
    completed: number;
    wins: number;
    losses: number;
    draws: number;
    resigned: number;
    abandoned: number;
    winRate: number;
    blindfoldGames: number;
    pureBlindfoldGames: number;
    totalPeeks: number;
    peeksPerGame: number;
    firstPeekPly: number | null;
    illegalPerGame: number;
    longestClean: number;
    buckets: EloBucket[];
};

function eloKey(elo: number | null): string {
    return elo === null ? 'beginner' : String(elo);
}

function eloLabel(elo: number | null): string {
    return elo === null ? 'Beginner' : String(elo);
}

export function computeVersusStats(attempts: VersusAttempt[]): VersusStats {
    const decisive = attempts.filter((a) => a.result !== 'abandoned');

    const wins = decisive.filter((a) => a.result === 'win').length;
    const losses = decisive.filter((a) => a.result === 'loss').length;
    const draws = decisive.filter((a) => a.result === 'draw').length;
    const resigned = decisive.filter((a) => a.result === 'resigned').length;
    const abandoned = attempts.length - decisive.length;

    let totalPeeks = 0;
    let totalIllegal = 0;
    let firstPeekSum = 0;
    let gamesWithPeek = 0;
    let longestClean = 0;

    for (const a of decisive) {
        totalPeeks += a.boardPeeks.length;
        totalIllegal += a.illegalAttempts;
        if (a.boardPeeks.length > 0) {
            firstPeekSum += a.boardPeeks[0];
            gamesWithPeek += 1;
        } else if (a.plies > longestClean) {
            longestClean = a.plies;
        }
    }

    const byElo = new Map<string, VersusAttempt[]>();
    for (const a of decisive) {
        const key = eloKey(a.engineElo);
        const list = byElo.get(key) ?? [];
        list.push(a);
        byElo.set(key, list);
    }

    const buckets: EloBucket[] = [...byElo.entries()]
        .map(([key, list]) => {
            const w = list.filter((a) => a.result === 'win').length;
            const l = list.filter((a) => a.result === 'loss').length;
            const d = list.filter((a) => a.result === 'draw').length;
            const r = list.filter((a) => a.result === 'resigned').length;
            const peeks = list.reduce((sum, a) => sum + a.boardPeeks.length, 0);
            return {
                key,
                label: eloLabel(list[0].engineElo),
                games: list.length,
                wins: w,
                losses: l,
                draws: d,
                resigned: r,
                winRate: list.length > 0 ? w / list.length : 0,
                peeks,
                peeksPerGame: list.length > 0 ? peeks / list.length : 0,
            };
        })
        .sort((a, b) => {
            if (a.key === 'beginner') return -1;
            if (b.key === 'beginner') return 1;
            return Number(a.key) - Number(b.key);
        });

    return {
        total: attempts.length,
        completed: decisive.length,
        wins,
        losses,
        draws,
        resigned,
        abandoned,
        winRate: decisive.length > 0 ? wins / decisive.length : 0,
        blindfoldGames: decisive.filter((a) => a.mode === 'hard' || a.boardPeeks.length > 0).length,
        pureBlindfoldGames: decisive.filter((a) => a.mode === 'hard' && a.boardPeeks.length === 0).length,
        totalPeeks,
        peeksPerGame: decisive.length > 0 ? totalPeeks / decisive.length : 0,
        firstPeekPly: gamesWithPeek > 0 ? firstPeekSum / gamesWithPeek : null,
        illegalPerGame: decisive.length > 0 ? totalIllegal / decisive.length : 0,
        longestClean,
        buckets,
    };
}