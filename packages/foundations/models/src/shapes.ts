import { MeshBuilder, type Colour, type Point } from "@papit/game-mesh";
import type { Random } from "@papit/random";

/** Colour that shines by itself, for windows and lamps. */
export const lit = (r: number, g: number, b: number): Colour => [r, g, b, 0];
export const WINDOW = lit(1, .74, .38);

/** A round beam from one point to another. */
export function tube(b: MeshBuilder, from: Point, to: Point, low: number, high: number, colour: Colour, sides = 6) {
    const d = to.map((value, k) => value - from[k]), l = Math.hypot(...d) || 1, [x, y, z] = d.map(value => value / l);
    const u: Point = Math.abs(y) > .9 ? [1, 0, 0] : [z, 0, -x], ul = Math.hypot(...u) || 1;
    for (let k = 0; k < 3; k++) u[k] /= ul;
    const v: Point = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
    const at = (p: Point, r: number, i: number): Point => { const a = i / sides * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; };
    for (let i = 0; i < sides; i++)
    {
        b.quad(at(from, low, i), at(from, low, i + 1), at(to, high, i + 1), at(to, high, i), colour);
        b.triangle(to, at(to, high, i), at(to, high, i + 1), colour);
    }
    return b;
}

/** One rib of a hull: half its width at the deck and at the water, and where the deck and the keel are. */
export type Rib = { z: number; deck: number; water: number; top: number; keel: number };

/** A hull through its ribs. `paint` gives the colour at a height, `rail` how far the side goes over the deck. */
export function hull(b: MeshBuilder, ribs: Rib[], paint: (y: number, z: number) => Colour, deck: Colour, rail = .025) {
    const side = ({ z, deck: d, water, top, keel }: Rib, s: number): Point[] => [[0, keel, z], [s * water * .75, keel * .75, z], [s * water, 0, z], [s * (water + d) / 2, top * .45, z], [s * d, top, z], [s * d, top + rail, z]];
    for (let i = 1; i < ribs.length; i++) for (const s of [-1, 1])
    {
        const a = side(ribs[i - 1], s), c = side(ribs[i], s);
        for (let k = 1; k < a.length; k++)
        {
            const colour = paint((a[k - 1][1] + a[k][1]) / 2, (ribs[i].z + ribs[i - 1].z) / 2);
            if (s > 0) b.quad(a[k - 1], c[k - 1], c[k], a[k], colour); else b.quad(c[k - 1], a[k - 1], a[k], c[k], colour);
        }
        const p = ribs[i - 1], q = ribs[i], l: Point = [s * p.deck, p.top, p.z], m: Point = [s * q.deck, q.top, q.z], n: Point = [0, q.top, q.z], o: Point = [0, p.top, p.z];
        if (s > 0) b.quad(o, l, m, n, deck); else b.quad(l, o, n, m, deck);
    }
    // the stern is flat
    const back = ribs[0], l = side(back, -1), r = side(back, 1);
    for (let k = 1; k < l.length; k++) b.quad(l[k - 1], r[k - 1], r[k], l[k], paint((l[k - 1][1] + l[k][1]) / 2, back.z));
    return b;
}

/** A gabled house, its ridge along z before it turns. */
export function house(b: MeshBuilder, [x, y, z]: Point, w: number, h: number, d: number, yaw: number, wall: Colour, roof: Colour, windows = true) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = (px: number, py: number, pz: number): Point => [x + px * c + pz * s, y + py, z - px * s + pz * c];
    const a = w / 2, e = d / 2, top = h + w * .62, o = .012;
    b.quad(p(-a, 0, e), p(a, 0, e), p(a, h, e), p(-a, h, e), wall).quad(p(a, 0, -e), p(-a, 0, -e), p(-a, h, -e), p(a, h, -e), wall);
    b.quad(p(a, 0, e), p(a, 0, -e), p(a, h, -e), p(a, h, e), wall).quad(p(-a, 0, -e), p(-a, 0, e), p(-a, h, e), p(-a, h, -e), wall);
    b.triangle(p(-a, h, e), p(a, h, e), p(0, top, e), wall).triangle(p(a, h, -e), p(-a, h, -e), p(0, top, -e), wall);
    for (const g of [-1, 1])
    {
        const low = p(g * (a + o), h - o, e + o), low2 = p(g * (a + o), h - o, -e - o), up = p(0, top + o, e + o), up2 = p(0, top + o, -e - o);
        if (g > 0) b.quad(low, low2, up2, up, roof); else b.quad(low2, low, up, up2, roof);
    }
    if (!windows) return b;
    const pane = Math.min(.028, w * .16);
    for (const f of [-1, 1])
    {
        for (const px of [-w * .22, w * .22]) b.box(WINDOW, { at: p(px, h * .55, f * e), yaw, scale: [pane, pane * 1.3, .008] });
        for (let k = 0, n = Math.max(1, Math.round(d / .1)); k < n; k++) b.box(WINDOW, { at: p(f * a, h * .55, (k + .5) / n * d - e), yaw, scale: [.008, pane * 1.3, pane] });
    }
    return b;
}

/** Rock out of the sea: rings that get narrower, rough by chance, dark and wet at the foot. */
export function rock(b: MeshBuilder, random: Random, [x, y, z]: Point, radius: number, height: number, { flat = 0, sides = 11, snow = 0, moss = .5 } = {}) {
    const rings = 5, seeds = Array.from({ length: sides }, () => random.float(.72, 1.12)), rows: Point[][] = [];
    for (let i = 0; i <= rings; i++)
    {
        const t = i / rings, r = radius * (flat ? 1 - (1 - flat) * t : Math.pow(1 - t, .75));
        rows.push(seeds.map((seed, k) => {
            const a = k / sides * Math.PI * 2, wide = Math.max(.002, r) * seed * random.float(.9, 1.1);
            return [x + Math.cos(a) * wide, y - .16 + (height + .16) * Math.min(1, t * random.float(.9, 1.1)), z - Math.sin(a) * wide];
        }));
    }
    const top: Point = [x, y + height * (flat ? 1.02 : 1.08), z];
    const shade = (p: Point, up: number): Colour => {
        const g = random.float(-.03, .03), h = p[1] - y;
        if (h < .04) return [.16 + g, .19 + g, .2 + g];
        if (snow && h > height * (1 - snow) && up > .35) return [.78 + g, .81 + g, .83 + g];
        if (up > .72 && random.next() < moss) return [.29 + g, .34 + g, .27 + g];
        return [.36 + g, .38 + g, .39 + g];
    };
    const face = (a: Point, c: Point, d: Point) => {
        const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = n[1] / (Math.hypot(...n) || 1);
        b.triangle(a, c, d, shade([(a[0] + c[0] + d[0]) / 3, (a[1] + c[1] + d[1]) / 3, 0], up));
    };
    for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++)
    {
        const j = (k + 1) % sides;
        face(rows[i][k], rows[i][j], rows[i + 1][j]);
        face(rows[i][k], rows[i + 1][j], rows[i + 1][k]);
    }
    for (let k = 0; k < sides; k++) face(rows[rings][k], rows[rings][(k + 1) % sides], top);
    return b;
}
