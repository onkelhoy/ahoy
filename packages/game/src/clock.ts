type Run = { at: number; seconds: number; step: (t: number) => void; done: () => void };

/** Things that take a while. They run on the drawing loop, and are over at once when nobody is looking. */
export class Clock {
    /** times the normal speed */
    pace = 1;
    /** nothing takes time: another game is about to start */
    skip = false;
    private readonly runs = new Set<Run>();

    /** `step` gets 0..1, the last one is 1. */
    run(seconds: number, step: (t: number) => void = () => undefined): Promise<void> {
        if (this.skip || document.hidden || seconds <= 0) { step(1); return Promise.resolve(); }
        return new Promise(done => { step(0); this.runs.add({ at: 0, seconds, step, done }); });
    }
    wait(seconds: number) { return this.run(seconds); }

    update(dt: number) {
        for (const run of this.runs)
        {
            run.at += dt * this.pace / run.seconds;
            run.step(Math.min(1, run.at));
            if (run.at >= 1) { this.runs.delete(run); run.done(); }
        }
    }

    /** All of it is over now. */
    hurry() { for (const run of [...this.runs]) { this.runs.delete(run); run.step(1); run.done(); } }
}

export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The short way round. */
export const turnTo = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
