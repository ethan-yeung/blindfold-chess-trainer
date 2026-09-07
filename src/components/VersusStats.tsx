'use client';

import { useState, useEffect } from 'react';
import { loadVersusAttempts, clearVersusAttempts } from '@/lib/versus-history';
import { computeVersusStats, type VersusStats } from '@/lib/versus-stats';
import Modal from '@/components/Modal';

function pct(n: number): string {
    return `${Math.round(n * 100)}%`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (
        <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{label}</p>
            <p className="font-display text-2xl text-parchment">{value}</p>
            {hint && <p className="font-mono text-xs text-muted">{hint}</p>}
        </div>
    );
}

export default function VersusStatsPanel() {
    const [stats, setStats] = useState<VersusStats | null>(null);
    const [infoOpen, setInfoOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);

    useEffect(() => {
        setStats(computeVersusStats(loadVersusAttempts()));
    }, []);

    function reset() {
        if (!confirming) {
            setConfirming(true);
            return;
        }
        clearVersusAttempts();
        setStats(computeVersusStats([]));
        setConfirming(false);
    }

    if (!stats) return null;

    if (stats.total === 0) {
        return (
            <div className="rounded-lg bg-surface p-6 text-center" style={{ animationDelay: '210ms' }}>
                <p className="font-mono text-sm text-muted">No engine games yet.</p>
            </div>
        );
    }

    const maxBucketGames = Math.max(...stats.buckets.map((b) => b.games), 1);

    return (
        <section className="flex flex-col gap-4" style={{ animationDelay: '210ms' }}>
            <div className="flex items-center justify-between">
                <h2 className="font-display text-xl text-parchment">Versus engine</h2>
                <button
                    onClick={() => setInfoOpen(true)}
                    aria-label="About these stats"
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-slate bg-surface font-mono text-sm text-parchment transition hover:border-brass hover:text-brass"
                >
                    ?
                </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                    label="Win rate"
                    value={pct(stats.winRate)}
                    hint={`${stats.wins}W · ${stats.losses}L · ${stats.draws}D`}
                />
                <Stat
                    label="Games"
                    value={String(stats.completed)}
                    hint={stats.abandoned > 0 ? `${stats.abandoned} abandoned` : undefined}
                />
                <Stat
                    label="Peeks per game"
                    value={stats.peeksPerGame.toFixed(1)}
                    hint={
                        stats.firstPeekPly !== null
                            ? `first at move ${Math.round(stats.firstPeekPly / 2)}`
                            : 'never peeked'
                    }
                />
                <Stat
                    label="Longest clean"
                    value={stats.longestClean > 0 ? `${Math.ceil(stats.longestClean / 2)}` : '—'}
                    hint="moves, no peeks"
                />
            </div>

            <div className="rounded-lg bg-surface p-5">
                <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    By engine strength
                </p>
                <div className="flex flex-col gap-3">
                    {stats.buckets.map((b) => (
                        <div key={b.key} className="flex items-center gap-3">
                            <span className="w-20 shrink-0 font-mono text-xs text-parchment">{b.label}</span>
                            <div className="h-6 flex-1 overflow-hidden rounded bg-navy">
                                <div
                                    className="h-full rounded transition-all duration-500"
                                    style={{
                                        width: `${(b.games / maxBucketGames) * 100}%`,
                                        backgroundColor: 'var(--color-brass)',
                                        opacity: 0.35 + b.winRate * 0.65,
                                    }}
                                />
                            </div>
                            <span className="w-28 shrink-0 text-right font-mono text-xs text-muted">
                                {pct(b.winRate)} of {b.games}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap gap-3">
                <div className="flex-1 rounded-lg bg-surface px-4 py-3">
                    <span className="font-mono text-xs text-muted">Pure blindfold games </span>
                    <span className="font-mono text-xs text-brass">{stats.pureBlindfoldGames}</span>
                </div>
                <div className="flex-1 rounded-lg bg-surface px-4 py-3">
                    <span className="font-mono text-xs text-muted">Illegal moves per game </span>
                    <span className="font-mono text-xs text-brass">{stats.illegalPerGame.toFixed(1)}</span>
                </div>
            </div>

            <button
                onClick={reset}
                onBlur={() => setConfirming(false)}
                className={`h-11 self-start rounded-md border px-5 font-mono text-xs uppercase tracking-wide transition ${confirming
                    ? 'border-rust bg-rust text-navy'
                    : 'border-slate bg-surface text-muted hover:border-rust hover:text-rust'
                    }`}
            >
                {confirming ? 'Tap again to confirm' : 'Reset versus stats'}
            </button>

            <Modal open={infoOpen} onClose={() => setInfoOpen(false)} title="Versus stats">
                <div className="space-y-4 text-sm text-muted">
                    <p>
                        <span className="text-parchment">Win rate</span> counts finished games only. Resignations count as their own result and games you abandoned are excluded from every rate, though they still show in the total.
                    </p>
                    <p>
                        <span className="text-parchment">Peeks per game</span> is your total board peeks divided by games played, and the hint shows the average move number where you first broke. Peeking late is a better sign than peeking often.
                    </p>
                    <p>
                        <span className="text-parchment">Longest clean</span> is the most moves you&apos;ve finished a game in without looking at the board once. This is the number to watch.
                    </p>
                    <p>
                        <span className="text-parchment">Illegal moves per game</span> counts typed moves the position wouldn&apos;t allow. High numbers mean the board in your head has drifted from the real one.
                    </p>
                    <p>
                        <span className="text-parchment">By engine strength</span> shows bar length as games played and bar brightness as win rate, so a long dim bar means lots of losses at that level.
                    </p>
                </div>
            </Modal>
        </section>
    );
}