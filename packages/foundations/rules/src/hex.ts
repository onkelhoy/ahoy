/** A hexagon with a corner up: `q` to the east, `r` to the south east. */
export type Hex = { q: number; r: number };

/** East, then counter clockwise. */
export const DIRECTIONS: readonly Hex[] = [{ q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 }, { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 }];

export const distance = (a: Hex, b: Hex) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
export const same = (a: Hex, b: Hex) => a.q === b.q && a.r === b.r;
export const step = ({ q, r }: Hex, direction: number, times = 1): Hex => {
    const by = DIRECTIONS[((direction % 6) + 6) % 6];
    return { q: q + by.q * times, r: r + by.r * times };
};

const WIDE = Math.sqrt(3);
/** Middle of a hexagon on the ground, its corners are 1 away. */
export const toWorld = ({ q, r }: Hex): [x: number, z: number] => [WIDE * (q + r / 2), 1.5 * r];

/** The hexagon that point is in. */
export function fromWorld(x: number, z: number): Hex {
    const r = z / 1.5, q = x / WIDE - r / 2, s = -q - r;
    let a = Math.round(q), b = Math.round(r);
    const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s);
    if (da > db && da > dc) a = -b - c;
    else if (db > dc) b = -a - c;
    return { q: a, r: b };
}
