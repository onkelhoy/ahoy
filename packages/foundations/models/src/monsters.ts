import { loadGLTF, MeshBuilder, type Colour, type Mesh, type Point } from "@papit/game-mesh";

import { lit } from "./shapes";

const SKIN: Colour = "#5c3338", BELLY: Colour = "#a88580", DARK: Colour = "#3a2027";

/** One arm, a unit high and straight up. The stage curls it: `bend("tentacle", …)`. Suckers toward +x. */
export function tentacle() {
    const b = new MeshBuilder(), rows = 26, sides = 9, radius = (t: number) => .085 * Math.pow(1 - t, .8) + .006;
    const at = (row: number, i: number): Point => { const t = row / rows, a = i / sides * Math.PI * 2, r = radius(t); return [Math.cos(a) * r * .85, t, Math.sin(a) * r]; };
    for (let row = 0; row < rows; row++) for (let i = 0; i < sides; i++)
    {
        const colour = Math.cos((i + .5) / sides * Math.PI * 2) > .55 ? BELLY : (row * 7 + i * 3) % 5 === 0 ? DARK : SKIN;
        b.quad(at(row, i + 1), at(row, i), at(row + 1, i), at(row + 1, i + 1), colour);
    }
    for (let row = 1; row < rows - 2; row++) for (const s of [-1, 1])
    {
        const t = row / rows, r = radius(t);
        b.sphere("#d9b9aa", { at: [r * .74, t, s * r * .42], scale: [r * .22, r * .24, r * .24] }, 0);
    }
    return b.build();
}

/** The head: a mantle, heavy brows and two eyes that are looking at you. Front is +z. */
export function kraken() {
    const b = new MeshBuilder();
    const wart = ([x, y, z]: Point): Colour => Math.sin(x * 13) * Math.sin(y * 11) * Math.sin(z * 12) > .25 ? DARK : z > .3 && y < -.2 ? BELLY : SKIN;
    b.sphere(wart, { at: [0, .34, -.12], pitch: -.35, scale: [.3, .44, .32] }, 3);
    b.sphere(wart, { at: [0, .1, .06], scale: [.34, .2, .3] }, 2);
    for (const s of [-1, 1])
    {
        b.sphere(SKIN, { at: [s * .19, .2, .2], scale: [.095, .085, .085] }, 2);
        b.sphere(lit(1, .72, .2), { at: [s * .205, .205, .252], scale: [.055, .05, .04] }, 2);
        b.box("#050505", { at: [s * .21, .205, .292], roll: s * .25, scale: [.045, .014, .01] });
        b.sphere(DARK, { at: [s * .185, .268, .235], roll: s * -.5, scale: [.1, .028, .07] }, 1);
        for (let i = 0; i < 4; i++) b.cone("#8f5a50", { at: [s * (.1 + i * .05), .62 - i * .1, -.14], roll: s * -(.3 + i * .25), scale: [1, .09, 1] }, 6, .022);
    }
    return b.build();
}

/** A file as one mesh around its middle, `long` units from nose to tail. Its nose is toward +z. */
export async function animal(url: string, long: number, paint: (part: number, point: Point, normal: Point) => Colour): Promise<Mesh> {
    const gltf = await loadGLTF(url), b = new MeshBuilder(), parts = gltf.meshes.flatMap(({ primitives }) => primitives);
    let low = Infinity, high = -Infinity;
    for (const { positions } of parts) for (let i = 2; i < positions.length; i += 3) { low = Math.min(low, positions[i]); high = Math.max(high, positions[i]); }
    const scale = long / (high - low), middle = (low + high) / 2;
    parts.forEach(({ positions, normals, indices }, part) => {
        const count = indices?.length ?? positions.length / 3, at = (k: number): Point => { const i = (indices ? indices[k] : k) * 3; return [positions[i] * scale, positions[i + 1] * scale, (positions[i + 2] - middle) * scale]; };
        for (let k = 0; k < count; k += 3)
        {
            const i = (indices ? indices[k] : k) * 3, [a, c, d] = [at(k), at(k + 1), at(k + 2)];
            b.triangle(a, c, d, paint(part, [(a[0] + c[0] + d[0]) / 3, (a[1] + c[1] + d[1]) / 3, (a[2] + c[2] + d[2]) / 3], [normals[i], normals[i + 1], normals[i + 2]]));
        }
    });
    return b.build();
}

/** Old, scarred, and it hasn't blinked in two million years. */
export async function megalodon(url: string) {
    const mesh = await animal(url, 2.6, (part, [x, y, z]) => part ? "#8d8f8a" : y > .18 ? "#232d33" : y > .02 ? "#2e3a41" : "#46535a");
    return mesh;
}
export const shark = (url: string) => animal(url, .85, part => part ? "#b9bfbf" : "#4d5a61");
export const whale = (url: string) => animal(url, 2.9, (part, [, y]) => part ? "#9aa3a5" : y > .1 ? "#2c363c" : "#37434a");
export const dolphin = (url: string) => animal(url, .7, part => part ? "#b7c0c2" : "#596a74");
