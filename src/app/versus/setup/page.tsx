'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Modal from '@/components/Modal';

const PEEK_OPTIONS = ['unlimited', 5, 3, 1, 'none'] as const;

const ENGINE_OPTIONS = [
    { key: 'beginner', label: 'Beginner', desc: 'weakest' },
    { key: '1320', label: '1320', desc: 'intermediate' },
    { key: '1600', label: '1600', desc: 'solid' },
    { key: '1900', label: '1900', desc: 'strong' },
    { key: '2200', label: '2200', desc: 'expert' },
    { key: 'max', label: 'Max', desc: 'no mercy' },
] as const;

function Section({
    label,
    delay,
    children,
}: {
    label: string;
    delay: number;
    children: React.ReactNode;
}) {
    return (
        <div className="animate-fade flex w-full flex-col" style={{ animationDelay: `${delay}ms` }}>
            <p className="mb-3 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-parchment sm:text-xs">
                {label}
            </p>
            {children}
        </div>
    );
}

export default function VersusSetupPage() {
    const router = useRouter();
    const [mode, setMode] = useState<'play' | 'blindfold'>('blindfold');
    const [peeks, setPeeks] = useState<(typeof PEEK_OPTIONS)[number]>('unlimited');
    const [engine, setEngine] = useState<string>('1600');
    const [side, setSide] = useState<'white' | 'black'>('white');
    const [infoOpen, setInfoOpen] = useState(false);

    function handleStart() {
        const params = new URLSearchParams({ mode, engine, side });
        if (mode === 'blindfold') params.set('peeks', String(peeks));
        router.push(`/versus?${params.toString()}`);
    }

    const base = (selected: boolean) =>
        `rounded-md font-mono text-[11px] transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-parchment sm:text-xs ${selected
            ? 'bg-brass text-navy ring-2 ring-parchment/70 ring-offset-2 ring-offset-navy'
            : 'bg-surface text-parchment/80 hover:text-parchment hover:ring-2 hover:ring-brass/50'
        }`;
    const tile = (selected: boolean) =>
        `flex h-full min-h-[2.75rem] flex-col items-center justify-center px-2 py-2 sm:min-h-[3.5rem] sm:px-3 ${base(selected)}`;
    const toggle = (selected: boolean) => `flex-1 px-3 py-2.5 sm:py-3 ${base(selected)}`;

    return (
        <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
            <button
                onClick={() => setInfoOpen(true)}
                aria-label="About these settings"
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-md border border-slate bg-surface font-mono text-lg text-parchment transition hover:border-brass hover:text-brass focus:outline-none focus-visible:ring-2 focus-visible:ring-brass sm:right-6 sm:top-6"
            >
                ?
            </button>

            <h1
                className="animate-fade font-display text-3xl font-semibold tracking-tight text-parchment sm:text-5xl"
                style={{ animationDelay: '0ms' }}
            >
                Versus Engine
            </h1>
            <p
                className="animate-fade mt-3 max-w-xl font-body text-sm text-muted sm:mt-4 sm:text-lg"
                style={{ animationDelay: '90ms' }}
            >
                Play Stockfish — on the board or in your head.
            </p>

            <div className="mt-10 flex w-full max-w-md flex-col gap-6 text-left sm:mt-12">
                <Section label="Mode" delay={150}>
                    <div className="flex gap-2">
                        <button onClick={() => setMode('play')} className={toggle(mode === 'play')}>
                            Play
                        </button>
                        <button onClick={() => setMode('blindfold')} className={toggle(mode === 'blindfold')}>
                            Blindfold
                        </button>
                    </div>
                </Section>

                {mode === 'blindfold' && (
                    <Section label="Board peeks" delay={190}>
                        <div className="grid grid-cols-5 gap-2">
                            {PEEK_OPTIONS.map((p) => (
                                <button key={String(p)} onClick={() => setPeeks(p)} className={tile(peeks === p)}>
                                    <span className="font-semibold">
                                        {p === 'unlimited' ? '∞' : p === 'none' ? '0' : p}
                                    </span>
                                    <span className={`text-[9px] sm:text-[10px] ${peeks === p ? 'text-navy/70' : 'text-muted'}`}>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </Section>
                )}

                <Section label="Engine strength" delay={230}>
                    <div className="grid grid-cols-3 gap-2">
                        {ENGINE_OPTIONS.map((e) => (
                            <button key={e.key} onClick={() => setEngine(e.key)} className={tile(engine === e.key)}>
                                <span className="font-semibold">{e.label}</span>
                                <span className={`text-[10px] sm:text-xs ${engine === e.key ? 'text-navy/70' : 'text-muted'}`}>
                                    {e.desc}
                                </span>
                            </button>
                        ))}
                    </div>
                </Section>

                <Section label="Side" delay={270}>
                    <div className="flex gap-2">
                        <button onClick={() => setSide('white')} className={toggle(side === 'white')}>
                            White
                        </button>
                        <button onClick={() => setSide('black')} className={toggle(side === 'black')}>
                            Black
                        </button>
                    </div>
                </Section>
            </div>

            <button
                onClick={handleStart}
                className="animate-fade mt-10 flex h-12 w-full max-w-xs items-center justify-center rounded-md bg-brass px-8 font-mono text-sm font-bold text-navy transition duration-200 hover:shadow-lg hover:shadow-brass/20 hover:ring-2 hover:ring-brass/60 hover:ring-offset-2 hover:ring-offset-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-parchment sm:mt-12"
                style={{ animationDelay: '310ms' }}
            >
                Start Game
            </button>
            <Link
                href="/"
                className="animate-fade mt-3 inline-flex h-12 w-full max-w-xs items-center justify-center rounded-md border border-slate bg-surface px-6 font-mono text-sm text-parchment transition hover:border-brass hover:text-brass focus:outline-none focus-visible:ring-2 focus-visible:ring-brass sm:mt-4"
                style={{ animationDelay: '350ms' }}
            >
                ← Home
            </Link>

            <Modal open={infoOpen} onClose={() => setInfoOpen(false)} title="Versus settings">
                <div className="space-y-4 text-sm text-muted">
                    <p>
                        <span className="text-parchment">Mode.</span> Normal is a normal game, drag or click pieces on a visible board. Blindfold hides the board and you type your moves in algebraic notation.
                    </p>
                    <p>
                        <span className="text-parchment">Board Peeks.</span> How many times you can look at the board during a blindfold game. 
                    </p>
                    <p>
                        <span className="text-parchment">Engine strength. </span> Stockfish&apos;s elo rating. 
                    </p>
                    <p>
                        <span className="text-parchment">Side.</span> Which colour you play as.
                    </p>
                    <p className="text-xs">Every game is saved with your peek count, so you view your stats after the game.</p>
                </div>
            </Modal>
        </main>
    );
}