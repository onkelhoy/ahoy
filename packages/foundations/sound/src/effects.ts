import { decay, low, RATE, render, sin, swell, type Wave } from "./wave";

/** A steam horn: reeds that aren't quite in tune, blown up slowly. */
function horn(seconds: number, notes: number[], breath = .1): () => Float32Array<ArrayBuffer> {
    return () => {
        const soft = low(.07), hiss = low(.2);
        return render(seconds, (t, n) => {
            const on = Math.min(1, t * 3.2) * Math.min(1, Math.max(0, seconds - .7 - t) * 3 + decay(t - seconds + .7, 5)), sag = 1 - .03 * decay(t, 6) - .012 * Math.max(0, t - seconds + 1);
            const reeds = notes.reduce((sum, note, i) => sum + (((t * note * sag) % 1) * 2 - 1) / (1 + i * .4) + sin(note * .5 * sag, t) * .5, 0);
            return (soft(reeds) + hiss(n) * breath * (.5 + decay(t, 3))) * on;
        });
    };
}

const bell = (pitch: number, seconds = 4.5) => () => {
    const edge = low(.5);
    return render(seconds, (t, n) => ([[.5, .5, .9], [1, 1, 1.1], [1.19, .6, 1.5], [1.5, .3, 2.1], [2.01, .5, 2.4], [2.74, .22, 4], [3.76, .12, 6]] as const).reduce((sum, [ratio, loud, speed]) => sum + sin(pitch * ratio, t) * loud * decay(t, speed), 0) * Math.min(1, t * 400) + edge(n) * decay(t, 90) * .3);
};

const gull = (calls: number, pitch: number) => () => {
    let phase = 0;
    return render(calls * .42 + .3, t => {
        const call = Math.floor(t / .42), at = t - call * .42;
        if (call >= calls || at > .34) return 0;
        const bend = at < .07 ? at / .07 : 1 - (at - .07) * 1.5;
        phase += pitch * (.72 + bend * .42) * (1 - call * .025) / RATE * Math.PI * 2;
        return (Math.sin(phase) + Math.sin(phase * 2) * .7 + Math.sin(phase * 3) * .45 + Math.sin(phase * 4.02) * .2) * swell(at, .03, .34) * (1 - call * .1);
    });
};

const splash = (seconds: number, body: number) => () => {
    const a = low(.22), b = low(body);
    return render(seconds, (t, n) => a(n) * decay(t, 5 / seconds) * Math.min(1, t * 60) + b(n) * 6 * decay(t, 9 / seconds) + sin(70 - t * 20, t) * decay(t, 9) * .5);
};

/** Wood or steel under strain. */
const groan = (seconds: number, base: number, bend: number) => () => {
    const soft = low(.09), rough = low(.02), turns = [0, 0, 0, 0];
    return render(seconds, (t, n) => {
        const at = t / seconds, body = Math.sin(at * Math.PI) ** 2 * (.7 + .3 * sin(.9, t)), pitch = base * (1 + bend * Math.sin(at * Math.PI * .9));
        return soft([1, 1.52, 2.31, 3.17].reduce((sum, ratio, i) => sum + Math.sin(turns[i] += pitch * ratio / RATE * Math.PI * 2) * [1, .55, .3, .12][i], 0) * (.75 + rough(n) * 5)) * body;
    });
};

const roar = (seconds: number, base: number) => () => {
    const throat = low(.06), air = low(.12);
    let phase = 0;
    return render(seconds, (t, n) => {
        const at = t / seconds, body = Math.min(1, t * 5) * Math.pow(1 - at, 1.3);
        phase += base * (1.5 - at * .8 + .1 * sin(6.5, t)) / RATE;
        return throat(((phase % 1) * 2 - 1) * 1.6 + ((phase * 1.51 % 1) * 2 - 1) + n * 1.5) * body * (.65 + .35 * sin(23, t)) + air(n) * body * .5;
    });
};

const chime = (notes: number[], gap: number) => () => render(notes.length * gap + .9, t => notes.reduce((sum, note, i) => { const at = t - i * gap; return sum + (sin(note, at) + sin(note * 2.01, at) * .4 + sin(note * 3.9, at) * .12) * decay(at, 6) * (at > 0 ? Math.min(1, at * 300) : 0); }, 0));

/** Words nobody can make out: voices of a town on the wind. */
const crowd = () => {
    const talkers = Array.from({ length: 9 }, () => ({ pitch: 95 + Math.random() * 130, pace: 2.4 + Math.random() * 2.2, seed: Math.random() * 50, formant: 420 + Math.random() * 500, phase: 0, loud: .5 + Math.random() }));
    const far = low(.16), hum = low(.02);
    return render(8, (t, n) => far(talkers.reduce((sum, talker) => {
        const beat = sin(talker.pace, t + talker.seed), pause = sin(.13 + talker.pace * .02, t + talker.seed) > -.15 ? 1 : 0, open = Math.max(0, beat) ** 1.5 * pause;
        talker.phase += talker.pitch * (1 + .12 * sin(talker.pace * .37, t + talker.seed)) / RATE * Math.PI * 2;
        const voice = Math.sin(talker.phase) + Math.sin(talker.phase * 2) * .6 + Math.sin(talker.phase * 3) * .5;
        return sum + voice * open * (.6 + .4 * Math.sin(t * talker.formant * (1 + beat * .2))) * talker.loud;
    }, 0)) + hum(n) * 1.5, true);
};

/** Hammers and a saw in a yard. */
const work = () => {
    const wood = low(.3);
    return render(9, (t, n) => [0, .55, 1.1, 3.4, 3.95, 4.5, 5.05, 7.2, 7.75].reduce((sum, at) => { const d = t - at; return sum + (d < 0 ? 0 : (sin(1180, d) + sin(2790, d) * .5 + sin(4310, d) * .25) * decay(d, 14) + wood(n) * decay(d, 60)); }, 0) * .7 + wood(n) * Math.max(0, sin(1.7, t)) * swell(t - 5.6, .3, 1.5) * .5, true);
};

const wind = (gust: number) => () => {
    const a = low(.03), b = low(.012), c = low(.09);
    return render(12, (t, n) => { const g = .55 + .45 * sin(2 / 12, t) * sin(5 / 12, t + 1); return a(n) * 3 * g + b(n) * 4 + c(n) * gust * g * (.6 + .4 * sin(7 / 12, t)); }, true);
};

type Maker = () => Float32Array<ArrayBuffer>;
const make = (seconds: number, wave: () => Wave, loop = false): Maker => () => render(seconds, wave(), loop);

/** Everything that isn't music, each made when it's needed. */
export const EFFECTS: Record<string, Maker> = {
    // six ships, six voices
    "horn-0": horn(3.4, [73.4, 110.3]), "horn-1": horn(3.8, [65.4, 98.3]), "horn-2": horn(3.2, [82.4, 123.8]), "horn-3": horn(3.6, [69.3, 87.6]), "horn-4": horn(3.3, [77.8, 116.8]), "horn-5": horn(3.9, [61.7, 92.8]),
    "fog-horn": horn(5.5, [49, 58.4], .05), "bell": bell(560), "ship-bell": bell(1180, 2.6),
    "gull-1": gull(3, 1650), "gull-2": gull(5, 1820), "gull-3": gull(1, 1480),
    "splash": splash(1.5, .02), "plop": splash(.45, .05), "crash": make(2.6, () => { const a = low(.35), b = low(.05); return (t, n) => a(n) * (decay(t, 7) + .5 * decay(t - .16, 9) + .4 * decay(t - .4, 12)) + b(n) * 5 * decay(t, 3) + (sin(86, t) + sin(131, t) * .6) * decay(t, 4); }),
    "groan": groan(4.5, 92, .22), "creak": groan(2.4, 210, .35),
    "sea": make(12, () => { const a = low(.05), b = low(.015), c = low(.3); return (t, n) => a(n) * (1 + .6 * sin(2 / 12, t)) + b(n) * 2.4 + c(n) * .07 * (1 + sin(3 / 12, t + 2)); }, true),
    "wind": wind(.12), "gale": wind(1.1),
    "rain": make(6, () => { const a = low(.6), b = low(.08); return (_, n) => (a(n) - b(n)) * .6 + (Math.random() > .9985 ? n * 1.6 : 0); }, true),
    "engine": make(4, () => { const a = low(.05), b = low(.3); return (t, n) => { const at = t * 2.5 % 1, stroke = decay(at, 8) + .6 * decay((at + .5) % 1, 10); return a(sin(46, t) * stroke * 2 + n * stroke * 1.6) + b(n) * stroke * .12 + sin(92, t) * stroke * .16; }; }, true),
    "thunder": make(6, () => { const a = low(.03), b = low(.012), c = low(.25); return (t, n) => c(n) * decay(t, 6) * .8 + a(n) * 5 * decay(t, 1.1) * (.7 + .3 * sin(3.1, t)) + b(n) * 9 * swell(t, .5, 6); }),
    "cannon": make(2.6, () => { const a = low(.2), b = low(.03); return (t, n) => a(n) * decay(t, 11) * 1.4 + b(n) * 7 * decay(t, 3) + sin(62 - t * 12, t) * decay(t, 6) * 1.4; }),
    "roar": roar(3.4, 52), "growl": roar(2.2, 34),
    "bite": make(1.1, () => { const crunch = low(.3); return (t, n) => crunch(n) * (decay(t, 22) + .8 * decay(t - .17, 26) + .6 * decay(t - .36, 24)) * 1.6 + sin(48, t) * decay(t, 5); }),
    "shout": make(1.1, () => { let phase = 0; const mouth = low(.3); return t => { phase += (330 + 150 * Math.sin(Math.min(1, t * 1.4) * 2.4) + 9 * sin(6, t)) / RATE * Math.PI * 2; return mouth(Math.sin(phase) + Math.sin(phase * 2) * .8 + Math.sin(phase * 3) * .7 + Math.sin(phase * 5) * .3) * swell(t, .06, 1); }; }),
    "whale": make(5, () => { let phase = 0; return t => { phase += (118 + 60 * Math.sin(t * 1.3) + 30 * Math.sin(t * 3.1)) / RATE * Math.PI * 2; return (Math.sin(phase) + Math.sin(phase * 2) * .3) * Math.sin(t / 5 * Math.PI) ** 2; }; }),
    "blow": make(1.6, () => { const a = low(.4), b = low(.06); return (t, n) => (a(n) - b(n)) * swell(t, .08, 1.5); }),
    "flip": make(.5, () => { const a = low(.12), b = low(.5); return (t, n) => a(n) * Math.sin(Math.min(1, t / .3) * Math.PI) ** 2 + (b(n) * .5 + sin(210, t - .3)) * decay(t - .3, 40); }),
    "die": make(1, () => { const a = low(.45); const hits = [0, .11, .2, .33, .42, .55, .63, .74]; return (t, n) => hits.reduce((sum, at, i) => sum + (a(n) + sin(900 + i * 70, t - at)) * decay(t - at, 70) * (1 - i * .09), 0); }),
    "hammer": make(1.5, () => { const a = low(.4); return (t, n) => [0, .32, .64].reduce((sum, at) => sum + (sin(1220, t - at) * .7 + sin(2860, t - at) * .4 + a(n)) * decay(t - at, 18), 0); }),
    "coins": chime([1568, 1976, 2349, 2093], .06), "good": chime([523, 659, 784], .11), "bad": chime([311, 247, 185], .16), "turn": chime([587, 880], .13), "tap": chime([740], .05), "lamp": chime([392, 588, 784, 1176], .05),
    "crowd": crowd, "work": work,
};
