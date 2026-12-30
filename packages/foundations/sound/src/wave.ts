export const RATE = 32000;
export type Wave = (time: number, noise: number) => number;

/** Samples of a sum. A loop runs over into its own start, so it has no seam. */
export function render(seconds: number, wave: Wave, loop = false): Float32Array<ArrayBuffer> {
    const fade = loop ? Math.min(1.2, seconds / 4) : 0, length = Math.floor(seconds * RATE), extra = Math.floor(fade * RATE), raw = new Float32Array(length + extra);
    for (let i = 0; i < raw.length; i++) raw[i] = wave(i / RATE, Math.random() * 2 - 1);
    for (let i = 0; i < extra; i++) raw[i] = raw[i] * Math.sqrt(i / extra) + raw[length + i] * Math.sqrt(1 - i / extra);
    const out = raw.slice(0, length);
    let peak = .001;
    for (const value of out) peak = Math.max(peak, Math.abs(value));
    for (let i = 0; i < length; i++) out[i] /= peak;
    return out;
}

/** One pole low pass, `amount` 0..1 of the way per sample. */
export function low(amount: number) {
    let value = 0;
    return (input: number) => value += (input - value) * amount;
}
export const sin = (hertz: number, time: number) => Math.sin(time * hertz * Math.PI * 2);
export const decay = (time: number, speed: number) => time < 0 ? 0 : Math.exp(-time * speed);
export const swell = (time: number, up: number, whole: number) => time < 0 || time > whole ? 0 : time < up ? time / up : 1 - (time - up) / (whole - up);
export const hertz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);
