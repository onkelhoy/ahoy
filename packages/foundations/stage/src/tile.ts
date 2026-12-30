/** What the water of a tile looks like. */
export type Water = "open" | "wind" | "shallows" | "coast";
const WATERS: Record<Water, number> = { open: 0, wind: 1, shallows: 3, coast: 6 };

/** float32 values per tile on the GPU */
export const TILE = 8;

/** One hexagon of the board. */
export class Tile {
    water: Water = "open";
    /** 0 lies face down, 1 is water */
    turn = 1;
    /** colour of the light on its rim, and how strong */
    readonly glow = new Float32Array(4);

    constructor(readonly x: number, readonly z: number) { }

    write(out: Float32Array, offset: number) {
        out[offset] = this.x; out[offset + 1] = this.z; out[offset + 2] = this.turn; out[offset + 3] = WATERS[this.water];
        out.set(this.glow, offset + 4);
    }
}

/** Place, face (0 water, 1 side, 2 back) and normal of a hexagon tile with its corners `size` away. Seven values each. */
export function tileMesh(size = .975, thick = .15, rows = 7): Float32Array<ArrayBuffer> {
    const out: number[] = [], half = thick / 2;
    const corner = (i: number, r = size) => [Math.sin(i / 6 * Math.PI * 2) * r, Math.cos(i / 6 * Math.PI * 2) * r];
    const add = (x: number, y: number, z: number, face: number, nx: number, ny: number, nz: number) => out.push(x, y, z, face, nx, ny, nz);
    for (let i = 0; i < 6; i++)
    {
        const a = corner(i), b = corner(i + 1);
        // the water has points enough for the waves
        const at = (row: number, along: number) => [(a[0] * (row - along) + b[0] * along) / rows, (a[1] * (row - along) + b[1] * along) / rows];
        for (let row = 0; row < rows; row++) for (let k = 0; k <= row; k++)
        {
            for (const [x, z] of [at(row, k), at(row + 1, k), at(row + 1, k + 1)]) add(x, half, z, 0, 0, 1, 0);
            if (k < row) for (const [x, z] of [at(row, k), at(row + 1, k + 1), at(row, k + 1)]) add(x, half, z, 0, 0, 1, 0);
        }
        // the rim is worn off a little
        const c = corner(i, size * .97), d = corner(i + 1, size * .97), nx = (a[0] + b[0]) / 2, nz = (a[1] + b[1]) / 2, l = Math.hypot(nx, nz), low = -half + .025;
        for (const [x, z] of [[0, 0], d, c]) add(x, -half, z, 2, 0, -1, 0);
        for (const [p, y] of [[a, half], [a, low], [b, half], [b, half], [a, low], [b, low]] as const) add(p[0], y, p[1], 1, nx / l, 0, nz / l);
        for (const [p, y] of [[a, low], [c, -half], [b, low], [b, low], [c, -half], [d, -half]] as const) add(p[0], y, p[1], 1, nx / l * .7, -.7, nz / l * .7);
    }
    return new Float32Array(out);
}
