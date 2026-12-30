import { decay, hertz, low, RATE, sin } from "./wave";

/**
 * Songs made in code, until there are real ones: put a file at `asset/music/<name>.mp3` and name it in `files`.
 * Every voice is written into the same loop, notes ring over the end into the start.
 */
class Loop {
    readonly data: Float32Array<ArrayBuffer>;
    constructor(readonly seconds: number) { this.data = new Float32Array(Math.floor(seconds * RATE)); }

    /** A note from `at`, `voice` gets seconds since it began. */
    play(at: number, length: number, loud: number, voice: (t: number) => number) {
        const { data } = this, from = Math.floor(at * RATE), count = Math.floor(length * RATE);
        for (let i = 0; i < count; i++) data[(from + i) % data.length] += voice(i / RATE) * loud;
        return this;
    }

    done() {
        // a little room, so it doesn't sound like a machine
        const { data } = this;
        for (const [gap, much] of [[.037, .3], [.083, .24], [.171, .2], [.311, .14]]) { const by = Math.floor(gap * RATE), dry = data.slice(); for (let i = 0; i < data.length; i++) data[i] += dry[(i - by + data.length) % data.length] * much; }
        const middle = data.reduce((sum, value) => sum + value, 0) / data.length;
        for (let i = 0; i < data.length; i++) data[i] -= middle;
        let peak = .001;
        for (const value of data) peak = Math.max(peak, Math.abs(value));
        for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] / peak * 1.3) * .8;
        return data;
    }
}

const TAU = Math.PI * 2;
/** Low strings, many bows at once. */
const strings = (note: number, length: number, attack = .5, bright = .1) => {
    const pitch = hertz(note), bow = low(bright);
    return (t: number) => {
        let sum = 0;
        for (const off of [-.004, 0, .0045]) sum += (t * pitch * (1 + off) % 1) * 2 - 1;
        return bow(sum) * Math.min(1, t / attack) * Math.min(1, (length - t) / Math.min(.6, length / 2)) * (1 + .06 * sin(5.2, t));
    };
};
const box = (note: number) => { const pitch = hertz(note); return (t: number) => (Math.sin(t * pitch * TAU) + Math.sin(t * pitch * 3 * TAU) * .25 * decay(t, 5) + Math.sin(t * pitch * 5.4 * TAU) * .1 * decay(t, 12)) * decay(t, 2.2) * Math.min(1, t * 200); };
/** An old squeezebox. */
const reed = (note: number, length: number) => { const pitch = hertz(note), soft = low(.25); return (t: number) => soft(((t * pitch % 1) < .4 ? 1 : -1) + ((t * pitch * 1.006 % 1) < .4 ? 1 : -1)) * Math.min(1, t * 9) * Math.min(1, (length - t) * 8) * (1 + .1 * sin(5.5, t)); };
const drum = (pitch: number, speed: number) => { const skin = low(.12); return (t: number) => Math.sin((pitch * t + 14 * (1 - decay(t, 24))) * TAU) * decay(t, speed) + skin(Math.random() * 2 - 1) * decay(t, 34) * .8; };
const brass = (note: number, length: number) => { const pitch = hertz(note), lip = low(.09); return (t: number) => lip(((t * pitch % 1) * 2 - 1) + ((t * pitch * 1.003 % 1) * 2 - 1)) * Math.min(1, t * 7) * Math.min(1, (length - t) * 4); };

/** Slow and grey, a music box somewhere in the fog. */
function menu() {
    const song = new Loop(38.4), beat = .8, chords = [[38, 45, 53, 57], [34, 46, 50, 58], [41, 45, 48, 57], [36, 43, 52, 55], [38, 45, 53, 57], [31, 43, 50, 58], [33, 45, 49, 52], [38, 45, 50, 57]];
    chords.forEach((chord, i) => chord.forEach((note, k) => song.play(i * 6 * beat, 6 * beat + .8, k ? .2 : .42, strings(note, 6 * beat + .8, 1.4, .05))));
    const tune = [[0, 81], [2, 77], [3, 76], [5, 74], [6, 77], [9, 70], [12, 72], [14, 69], [15, 67], [17, 69], [18, 72], [21, 76], [24, 81], [26, 77], [27, 76], [29, 74], [30, 79], [33, 74], [36, 73], [38, 76], [39, 73], [42, 74]];
    for (const [at, note] of tune) song.play(at * beat, 3, .34, box(note));
    return song.done();
}

/** Open sea: a waltz on a squeezebox that hardly dares. */
function sea() {
    const song = new Loop(43.2), beat = .6, chords = [[38, 57, 62, 65], [38, 57, 62, 65], [36, 55, 60, 64], [36, 55, 60, 64], [34, 53, 58, 62], [34, 53, 58, 62], [33, 52, 57, 61], [33, 52, 57, 61], [38, 57, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64], [43, 55, 58, 62], [34, 53, 58, 62], [31, 55, 58, 62], [33, 52, 57, 61], [38, 57, 62, 65]];
    for (let bar = 0; bar < 24; bar++)
    {
        const [base, ...upper] = chords[bar % 16];
        song.play(bar * 3 * beat, 3 * beat + .3, .3, strings(base, 3 * beat + .3, .25, .05));
        for (const k of [1, 2]) for (const note of upper) song.play((bar * 3 + k) * beat, .34, .045, reed(note, .34));
    }
    const tune = [[0, 74, 2], [2, 77, 1], [3, 76, 2], [5, 74, 1], [6, 72, 3], [9, 67, 3], [12, 70, 2], [14, 74, 1], [15, 72, 2], [17, 70, 1], [18, 69, 5], [24, 74, 2], [26, 77, 1], [27, 81, 3], [30, 79, 2], [32, 76, 1], [33, 74, 3], [36, 70, 2], [38, 74, 1], [39, 79, 2], [41, 77, 1], [42, 76, 3], [45, 74, 3]] as const;
    for (const [at, note, long] of tune) song.play(at * beat, long * beat, .13, reed(note, long * beat));
    return song.done();
}

/** Something under the ship: heavy drums, low brass, five in a bar. */
function kraken() {
    const song = new Loop(20), beat = .25;
    for (let bar = 0; bar < 8; bar++) for (const [k, loud, pitch] of [[0, 1, 46], [3, .6, 58], [4, .5, 62], [6, .9, 46], [8, .7, 58]] as const) song.play((bar * 10 + k) * beat, .9, loud * .9, drum(pitch, 5));
    const line = [26, 27, 26, 32, 26, 27, 33, 32];
    line.forEach((note, i) => { song.play(i * 2.5, 2.4, .5, brass(note, 2.4)).play(i * 2.5, 2.4, .28, brass(note + 12, 2.4)).play(i * 2.5 + 1.25, 1, .3, brass(note + 18, 1)); });
    for (let i = 0; i < 80; i++) song.play(i * beat, .22, .1 + (i % 10 === 0 ? .08 : 0), strings([50, 51, 50, 56, 50, 51, 57, 56][Math.floor(i / 10)] + (i % 2 ? 12 : 0), .22, .02, .3));
    for (let i = 0; i < 4; i++) for (const note of [62, 63, 69]) song.play(i * 5 + 2.5, 2.5, .09, strings(note, 2.5, 2, .2));
    return song.done();
}

/** Two notes, far apart. Then closer. Our own two, not those of any film. */
function megalodon() {
    const song = new Loop(24), low1 = 28, low2 = 30;
    let at = 0, gap = 1.7, i = 0;
    while (at < 22.4)
    {
        const note = i % 2 ? low1 : low2, long = Math.min(.55, gap * .8), loud = .5 + at / 24 * .5;
        song.play(at, long + .1, loud, strings(note, long + .1, .02, .16)).play(at, long + .1, loud * .7, brass(note - 12 + 12, long + .1)).play(at, .5, loud * .5, drum(40, 7));
        if (at > 12 && i % 4 === 3) song.play(at, .5, .3, brass(note + 13, .5));
        i++;
        at += gap;
        gap = Math.max(.235, gap * .915);
    }
    for (const note of [70, 71, 76]) song.play(19, 4.5, .08, strings(note, 4.5, 3.5, .3));
    return song.done();
}

/** Boarders. Fast fiddle over a stamping foot. */
function pirates() {
    const song = new Loop(19.2), beat = .2, run = [62, 65, 69, 74, 73, 69, 62, 64, 65, 64, 62, 57, 60, 64, 67, 72, 70, 67, 60, 62, 64, 62, 60, 55];
    for (let i = 0; i < 96; i++)
    {
        const lift = i >= 48 ? 12 : 0;
        song.play(i * beat, .19, .2, strings(run[i % 24] + lift, .19, .01, .35));
        if (i % 6 === 0) song.play(i * beat, .6, .9, drum(52, 8)).play(i * beat, .7, .4, strings((i % 24 < 12 ? 38 : 36), .7, .02, .12));
        if (i % 6 === 3 || i % 12 === 10) song.play(i * beat, .3, .45, drum(120, 18));
    }
    return song.done();
}

/** Harbour lights, and your name on the front page. */
function home() {
    const song = new Loop(19.2), beat = .4, chords = [[38, 57, 62, 66], [43, 59, 62, 67], [33, 57, 61, 64], [38, 57, 62, 66]];
    for (let bar = 0; bar < 12; bar++) { const chord = chords[bar % 4]; chord.forEach((note, k) => song.play(bar * 1.6, 1.7, k ? .1 : .3, k ? reed(note, 1.5) : strings(note, 1.7, .1, .08))); song.play(bar * 1.6, .5, .5, drum(60, 9)).play(bar * 1.6 + .8, .3, .25, drum(130, 18)); }
    const tune = [74, 78, 81, 78, 79, 83, 81, 79, 76, 73, 76, 81, 78, 74, 74, 0];
    for (let i = 0; i < 48; i++) if (tune[i % 16]) song.play(i * beat, .5, .2, reed(tune[i % 16], .42));
    return song.done();
}

export const SONGS = { menu, sea, kraken, megalodon, pirates, home };
export type Song = keyof typeof SONGS;
