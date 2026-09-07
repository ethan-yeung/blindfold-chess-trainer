const ENGINE_PATH = '/engine/stockfish-18-lite-single.js';
const DEBUG = false;

type Waiter = {
  match: (line: string) => boolean;
  resolve: (line: string) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class Engine {
  private worker: Worker;
  private waiters: Waiter[] = [];

  private constructor(worker: Worker) {
    this.worker = worker;
    this.worker.addEventListener('message', this.onMessage);
  }

 
  static async create(): Promise<Engine> {
    const engine = new Engine(new Worker(ENGINE_PATH));
    engine.send('uci');
    await engine.waitFor((l) => l.startsWith('uciok'), 30000);
    return engine;
  }

  private onMessage = (e: MessageEvent) => {
    const line = String(e.data).trim();
    if (DEBUG) console.log('[sf]', line);

    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if (w.match(line)) {
        this.waiters.splice(i, 1);
        clearTimeout(w.timer);
        w.resolve(line);
      }
    }
  };

  private send(cmd: string) {
    if (DEBUG) console.log('[sf] >', cmd);
    this.worker.postMessage(cmd);
  }

  private waitFor(match: (line: string) => boolean, timeoutMs = 15000): Promise<string> {
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        match,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new Error('Engine timed out'));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }


  async setStrength(elo: number | null): Promise<void> {
    if (elo === null) {
      this.send('setoption name UCI_LimitStrength value false');
      this.send('setoption name Skill Level value 0');
    } else {
      const clamped = Math.min(3190, Math.max(1320, Math.round(elo)));
      this.send('setoption name UCI_LimitStrength value true');
      this.send(`setoption name UCI_Elo value ${clamped}`);
    }
    this.send('isready');
    await this.waitFor((l) => l.startsWith('readyok'));
  }

  async newGame(): Promise<void> {
    this.send('ucinewgame');
    this.send('isready');
    await this.waitFor((l) => l.startsWith('readyok'));
  }

 
  async bestMove(fen: string, movetimeMs = 800): Promise<string | null> {
    this.send(`position fen ${fen}`);
    this.send(`go movetime ${movetimeMs}`);
    const line = await this.waitFor((l) => l.startsWith('bestmove'), movetimeMs + 15000);
    const move = line.split(/\s+/)[1];
    return !move || move === '(none)' ? null : move;
  }

  dispose() {
    this.worker.removeEventListener('message', this.onMessage);
    this.worker.terminate();
    for (const w of this.waiters) clearTimeout(w.timer);
    this.waiters = [];
  }
}