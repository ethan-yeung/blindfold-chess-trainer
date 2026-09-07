'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { Chess } from 'chess.js';
import { Chessboard, ChessboardProvider } from 'react-chessboard';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Engine } from '@/lib/engine';
import {
    buildVersusAttempt,
    saveVersusAttempt,
    loadCurrentGame,
    saveCurrentGame,
    clearCurrentGame,
    type VersusInProgress,
    type VersusResult,
} from '@/lib/versus-history';


const MOVETIME_MS = 800;
const PEEK_MS = 5000;
const PLAY_BOARD_SIZE = 'min(88vw, 58vh, 620px)';
const PEEK_BOARD_SIZE = 'min(80vw, 46vh, 380px)';

const ENGINE_ELO: Record<string, number | null> = {
    beginner: null,
    '1320': 1320,
    '1600': 1600,
    '1900': 1900,
    '2200': 2200,
    max: 3190,
};

const OUTCOME_HEADLINE: Record<VersusResult, string> = {
    win: 'You win!',
    loss: 'You lose.',
    draw: 'Draw.',
    resigned: 'You resigned.',
    abandoned: 'Game abandoned.',
};

function uciToMove(uci: string) {
    return {
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci.length > 4 ? { promotion: uci[4] } : {}),
    };
}

function VersusGame() {
    const searchParams = useSearchParams();
    const mode = searchParams.get('mode') === 'play' ? 'play' : 'blindfold';
    const side = searchParams.get('side') === 'black' ? 'black' : 'white';
    const engineKey = searchParams.get('engine') ?? '1600';
    const engineElo = engineKey in ENGINE_ELO ? ENGINE_ELO[engineKey] : 1600;

    const peeksParam = searchParams.get('peeks') ?? 'unlimited';
    const peeksUnlimited = mode === 'play' || peeksParam === 'unlimited';
    const peekAllowance = peeksParam === 'none' ? 0 : Number(peeksParam) || 0;

    const myColor = side === 'white' ? 'w' : 'b';

    const gameRef = useRef(new Chess());
    const engineRef = useRef<Engine | null>(null);
    const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const logged = useRef(false);
    const startedAt = useRef(Date.now());

    const [ready, setReady] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const [fen, setFen] = useState(() => new Chess().fen());
    const [thinking, setThinking] = useState(false);
    const [input, setInput] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<string | null>(null);
    const [outcome, setOutcome] = useState<VersusResult | null>(null);

    const [logOpen, setLogOpen] = useState(false);
    const [boardOpen, setBoardOpen] = useState(false);
    const [logOpens, setLogOpens] = useState<number[]>([]);
    const [boardPeeks, setBoardPeeks] = useState<number[]>([]);
    const [illegalAttempts, setIllegalAttempts] = useState(0);

    const [resumable, setResumable] = useState<VersusInProgress | null>(null);
    const [decided, setDecided] = useState(false);

    const peeksLeft = peeksUnlimited ? Infinity : peekAllowance - boardPeeks.length;
    const boardVisible = mode === 'play' || boardOpen;
    const over = status !== null && outcome !== null;

    function syncFromGame() {
        const game = gameRef.current;
        setHistory(game.history());
        setFen(game.fen());
    }

    function snapshot(): VersusInProgress {
        return {
            pgn: gameRef.current.pgn(),
            engineElo,
            mode: peeksUnlimited ? 'casual' : 'hard',
            boardPeeks,
            logOpens,
            illegalAttempts,
            startedAt: startedAt.current,
        };
    }

    function finish(result: VersusResult, message: string) {
        if (logged.current) return;
        logged.current = true;
        clearCurrentGame();
        const game = gameRef.current;
        setStatus(message);
        setOutcome(result);
        saveVersusAttempt(
            buildVersusAttempt(snapshot(), result, game.history().length, game.pgn()),
        );
    }

    function checkGameOver(): boolean {
        const game = gameRef.current;
        if (!game.isGameOver()) return false;

        if (game.isCheckmate()) {
            const youWon = game.turn() !== myColor;
            finish(youWon ? 'win' : 'loss', youWon ? 'Checkmate — you win.' : 'Checkmate — you lose.');
        } else if (game.isStalemate()) {
            finish('draw', 'Stalemate.');
        } else if (game.isDraw()) {
            finish('draw', 'Draw by repetition or the fifty-move rule.');
        } else {
            finish('draw', 'Game over.');
        }
        return true;
    }

    async function engineReply() {
        const engine = engineRef.current;
        const game = gameRef.current;
        if (!engine) return;

        setThinking(true);
        try {
            const uci = await engine.bestMove(game.fen(), MOVETIME_MS);
            if (uci) {
                game.move(uciToMove(uci));
                syncFromGame();
                checkGameOver();
            }
        } catch {
            setError('Engine stopped responding.');
        } finally {
            setThinking(false);
        }
    }

    useEffect(() => {
        const saved = loadCurrentGame();
        if (saved && saved.engineElo === engineElo) setResumable(saved);
        else setDecided(true);
    }, [engineElo]);


    useEffect(() => {
        if (!decided) return;
        let cancelled = false;
        let created: Engine | null = null;

        (async () => {
            try {
                const engine = await Engine.create();
                created = engine;
                if (cancelled) return;
                await engine.setStrength(engineElo);
                await engine.newGame();
                if (cancelled) return;
                engineRef.current = engine;
                setReady(true);

                if (myColor === 'b') {
                    const uci = await engine.bestMove(gameRef.current.fen(), MOVETIME_MS);
                    if (cancelled || !uci) return;
                    gameRef.current.move(uciToMove(uci));
                    syncFromGame();
                }
            } catch {
                if (!cancelled) setError('Engine failed to load.');
            }
        })();

        return () => {
            cancelled = true;
            created?.dispose();
            engineRef.current = null;
            if (peekTimer.current) clearTimeout(peekTimer.current);
        };
    }, [engineElo, myColor, decided]);

    useEffect(() => {
        if (!decided || over || history.length === 0) return;
        saveCurrentGame(snapshot());
    }, [history, decided, over, boardPeeks, logOpens, illegalAttempts]);

    async function submitTyped() {
        const game = gameRef.current;
        if (!engineRef.current || thinking || status) return;

        const text = input.trim();
        if (!text) return;

        try {
            game.move(text);
        } catch {
            setIllegalAttempts((n) => n + 1);
            setError(`"${text}" isn't legal here.`);
            return;
        }

        setInput('');
        setError(null);
        syncFromGame();
        if (checkGameOver()) return;
        await engineReply();
    }

    function onPieceDrop({
        sourceSquare,
        targetSquare,
    }: {
        sourceSquare: string;
        targetSquare: string | null;
    }) {
        const game = gameRef.current;
        if (!engineRef.current || thinking || status || !targetSquare) return false;

        try {
            game.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
        } catch {
            return false;
        }

        syncFromGame();
        if (!checkGameOver()) void engineReply();
        return true;
    }

    function peek() {
        if (boardOpen) {
            if (peeksUnlimited) setBoardOpen(false);
            return;
        }
        if (!peeksUnlimited && peeksLeft <= 0) return;

        setBoardPeeks((p) => [...p, gameRef.current.history().length]);
        setBoardOpen(true);

        if (!peeksUnlimited) {
            if (peekTimer.current) clearTimeout(peekTimer.current);
            peekTimer.current = setTimeout(() => setBoardOpen(false), PEEK_MS);
        }
    }

    function toggleLog() {
        setLogOpen((open) => {
            if (!open) setLogOpens((p) => [...p, gameRef.current.history().length]);
            return !open;
        });
    }

    function resign() {
        if (status) return;
        finish('resigned', 'You resigned the game.');
    }

    function newGame() {
        gameRef.current = new Chess();
        logged.current = false;
        startedAt.current = Date.now();
        if (peekTimer.current) clearTimeout(peekTimer.current);
        setStatus(null);
        setOutcome(null);
        setError(null);
        setInput('');
        setBoardOpen(false);
        setLogOpen(false);
        setBoardPeeks([]);
        setLogOpens([]);
        setIllegalAttempts(0);
        syncFromGame();

        const engine = engineRef.current;
        if (!engine) return;
        void (async () => {
            await engine.newGame();
            if (myColor === 'b') await engineReply();
        })();
    }

    function acceptResume() {
        const saved = resumable;
        if (!saved) return;
        const game = new Chess();
        game.loadPgn(saved.pgn);
        gameRef.current = game;
        startedAt.current = saved.startedAt;
        setBoardPeeks(saved.boardPeeks);
        setLogOpens(saved.logOpens);
        setIllegalAttempts(saved.illegalAttempts);
        syncFromGame();
        setResumable(null);
        setDecided(true);
    }

    function discardResume() {
        const saved = resumable;
        if (saved) {
            const game = new Chess();
            game.loadPgn(saved.pgn);
            saveVersusAttempt(
                buildVersusAttempt(saved, 'abandoned', game.history().length, saved.pgn),
            );
        }
        clearCurrentGame();
        setResumable(null);
        setDecided(true);
    }

    const pairs: [string, string | undefined][] = [];
    for (let i = 0; i < history.length; i += 2) {
        pairs.push([history[i], history[i + 1]]);
    }

    const engineJustMoved = history.length > 0 && gameRef.current.turn() === myColor;
    const lastMove = history.length > 0 ? history[history.length - 1] : null;
    const lastMoveNumber = Math.ceil(history.length / 2);
    if (resumable) {
        const saved = new Chess();
        saved.loadPgn(resumable.pgn);
        return (
            <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
                <div className="animate-rise flex flex-col items-center gap-2">
                    <p className="font-display text-3xl text-parchment">Unfinished Game</p>
                    <p className="font-mono text-sm text-muted">
                        {Math.ceil(saved.history().length / 2)} moves in · {resumable.mode} ·{' '}
                        {resumable.engineElo ?? 'beginner'}
                    </p>
                </div>
                <div className="animate-rise flex flex-col gap-3 sm:flex-row" style={{ animationDelay: '90ms' }}>
                    <button
                        onClick={acceptResume}
                        className="h-12 rounded-md bg-brass px-8 font-mono text-sm font-bold text-navy transition hover:opacity-90"
                    >
                        Continue
                    </button>
                    <button
                        onClick={discardResume}
                        className="h-12 rounded-md border border-slate bg-surface px-8 font-mono text-sm text-parchment transition hover:border-rust hover:text-rust"
                    >
                        Start New
                    </button>
                </div>
            </main>
        );
    }

    return (
        <main className="flex min-h-screen flex-col px-4 py-4">
            <header className="mx-auto mb-4 flex w-full max-w-2xl items-center justify-between">
                <Link
                    href="/versus/setup"
                    className="flex h-11 items-center rounded-md border border-slate bg-surface px-4 font-mono text-sm text-parchment transition hover:border-brass hover:text-brass"
                >
                    ← Setup
                </Link>
                <p className="font-mono text-xs uppercase tracking-wide text-brass">
                    {mode} · {engineKey}
                    {mode === 'blindfold' && !peeksUnlimited && ` · ${Math.max(0, peeksLeft)} peeks left`}
                </p>
            </header>

            <div className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col">
                <div
                    className={`mx-auto flex w-full flex-1 flex-col items-center justify-center transition-all duration-500 ${mode === 'play' ? 'max-w-3xl gap-3' : 'max-w-md gap-5'
                        } ${over ? 'pointer-events-none blur-md brightness-75' : ''}`}
                >
                    {boardVisible && (
                        <div
                            className="animate-fade"
                            style={{ width: mode === 'play' ? PLAY_BOARD_SIZE : PEEK_BOARD_SIZE }}
                        >
                            <ChessboardProvider
                                options={{
                                    id: 'versus-board',
                                    position: fen,
                                    boardOrientation: side,
                                    allowDragging: mode === 'play' && !thinking && !over,
                                    showAnimations: true,
                                    animationDurationInMs: 200,
                                    onPieceDrop,
                                    lightSquareStyle: { backgroundColor: 'var(--color-parchment)' },
                                    darkSquareStyle: { backgroundColor: 'var(--color-slate)' },
                                    lightSquareNotationStyle: { color: 'var(--color-slate)' },
                                    darkSquareNotationStyle: { color: 'var(--color-parchment)' },
                                    boardStyle: { borderRadius: '4px', boxShadow: '0 10px 30px rgba(0,0,0,0.35)' },
                                }}
                            >
                                <Chessboard />
                            </ChessboardProvider>
                        </div>
                    )}

                    {logOpen && (
                        <div className="animate-fade max-h-48 w-full overflow-y-auto rounded-md border border-slate bg-surface p-4">
                            {pairs.length === 0 ? (
                                <p className="font-mono text-sm text-muted">No moves yet.</p>
                            ) : (
                                <ol className="space-y-1">
                                    {pairs.map(([w, b], i) => (
                                        <li key={i} className="flex gap-3 font-mono text-sm text-parchment">
                                            <span className="w-8 text-right text-muted">{i + 1}.</span>
                                            <span className="w-16">{w}</span>
                                            <span className="w-16">{b ?? ''}</span>
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </div>
                    )}

                    <div
                        className={`flex flex-col items-center justify-center gap-1 ${mode === 'play' ? 'min-h-[3rem]' : 'min-h-[6rem]'
                            }`}
                    >
                        {!ready ? (
                            <p className="font-mono text-sm text-muted">Loading engine…</p>
                        ) : thinking ? (
                            <p className="font-mono text-sm text-muted">Thinking…</p>
                        ) : engineJustMoved && lastMove ? (
                            <>
                                <p className="font-mono text-xs uppercase tracking-wide text-muted">Engine plays</p>
                                <p className="font-mono text-4xl font-semibold text-brass">
                                    <span className="text-muted">{lastMoveNumber}…</span> {lastMove}
                                </p>
                            </>
                        ) : (
                            <p className="font-mono text-sm text-muted">
                                Your move. You are {side === 'white' ? 'White' : 'Black'}.
                            </p>
                        )}
                    </div>

                    {mode === 'blindfold' && (
                        <>
                            <div className="flex w-full gap-3">
                                <input
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && submitTyped()}
                                    disabled={!ready || thinking}
                                    autoFocus
                                    spellCheck={false}
                                    autoComplete="off"
                                    className="h-12 flex-1 rounded-md border border-slate bg-surface px-4 text-center font-mono text-lg text-parchment caret-brass focus:border-brass focus:outline-none disabled:opacity-40"
                                />
                                <button
                                    onClick={submitTyped}
                                    disabled={!ready || thinking}
                                    className="h-12 rounded-md bg-brass px-6 font-mono text-sm font-bold text-navy transition hover:opacity-90 disabled:opacity-40"
                                >
                                    Play
                                </button>
                            </div>

                            <div className="flex min-h-[1.25rem] items-center">
                                {error && <p className="font-mono text-sm text-rust">{error}</p>}
                            </div>
                        </>
                    )}

                    <div className="flex flex-wrap justify-center gap-3">
                        {mode === 'blindfold' && (
                            <button
                                onClick={toggleLog}
                                className="h-11 rounded-md border border-slate bg-surface px-5 font-mono text-xs uppercase tracking-wide text-muted transition hover:border-brass hover:text-brass"
                            >
                                {logOpen ? 'Hide log' : 'Show log'}
                            </button>
                        )}

                        {mode === 'blindfold' && (peeksUnlimited || peekAllowance > 0) && (
                            <button
                                onClick={peek}
                                disabled={!peeksUnlimited && peeksLeft <= 0 && !boardOpen}
                                className="h-11 rounded-md border border-slate bg-surface px-5 font-mono text-xs uppercase tracking-wide text-muted transition hover:border-brass hover:text-brass disabled:opacity-30"
                            >
                                {boardOpen && peeksUnlimited ? 'Hide board' : 'Peek board'}
                                {!peeksUnlimited && (
                                    <span className="ml-2 text-brass">{Math.max(0, peeksLeft)}</span>
                                )}
                            </button>
                        )}

                        <button
                            onClick={resign}
                            className="h-11 rounded-md border border-slate bg-surface px-5 font-mono text-xs uppercase tracking-wide text-muted transition hover:border-rust hover:text-rust"
                        >
                            Resign
                        </button>
                    </div>
                </div>

                {over && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 px-4">
                        <div className="animate-drop flex flex-col items-center gap-2">
                            <p
                                className={`font-display text-5xl font-semibold sm:text-6xl ${outcome === 'win'
                                    ? 'text-brass'
                                    : outcome === 'draw'
                                        ? 'text-parchment'
                                        : 'text-rust'
                                    }`}
                            >
                                {OUTCOME_HEADLINE[outcome]}
                            </p>
                            <p className="font-mono text-sm text-muted">{status}</p>
                        </div>

                        <div
                            className="animate-drop flex flex-col gap-3 sm:flex-row"
                            style={{ animationDelay: '140ms' }}
                        >
                            <button
                                onClick={newGame}
                                className="h-12 rounded-md bg-brass px-8 font-mono text-sm font-bold text-navy transition hover:opacity-90"
                            >
                                Rematch
                            </button>
                            <Link
                                href="/versus/setup"
                                className="flex h-12 items-center justify-center rounded-md border border-slate bg-surface px-8 font-mono text-sm text-parchment transition hover:border-brass hover:text-brass"
                            >
                                Change settings
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}

export default function VersusPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-navy" />}>
            <VersusGame />
        </Suspense>
    );
}