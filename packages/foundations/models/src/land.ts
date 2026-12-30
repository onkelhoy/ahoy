import { MeshBuilder, type Colour, type Point } from "@papit/game-mesh";
import { Random } from "@papit/random";

import { COLOURS } from "./ships";
import { house, lit, rock, tube, WINDOW } from "./shapes";

const WALLS: Colour[] = ["#7a2f28", "#8b6b3a", "#5d6a68", "#a19c8d", "#46545c", "#6e3b2f", "#c2bfb2"], ROOFS: Colour[] = ["#34393b", "#2b2f33", "#4b3a34", "#3d4548"];

/** How high the lamp of a lighthouse is. */
export const LIGHT = 1.36;

export function lighthouse(seed: number) {
    const b = new MeshBuilder(), random = new Random(`light ${seed}`), x = random.float(-.1, .1), z = random.float(-.12, .05), foot = .3;
    rock(b, random, [0, 0, 0], .68, foot, { flat: .62, sides: 13 });
    rock(b, random, [-.42, 0, .3], .24, .16); rock(b, random, [.5, 0, -.24], .2, .2);
    const band: Colour = random.pick(["#a63a2c", "#2b3236", "#a63a2c", "#35566b"])!, stone: Colour = "#d0cec3", low = .165, high = .105, h = .86;
    for (let i = 0; i < 5; i++)
    {
        const a = i / 5, c = (i + 1) / 5;
        tube(b, [x, foot - .04 + a * h, z], [x, foot - .04 + c * h, z], low + (high - low) * a, low + (high - low) * c, i % 2 ? band : stone, 16);
    }
    const top = foot - .04 + h;
    for (let i = 0; i < 3; i++) b.box(WINDOW, { at: [x + (low - .02 * i) * .98 * Math.sin(i * 2), foot + .18 + i * .24, z + (low - .02 * i) * .98 * Math.cos(i * 2)], yaw: i * 2, scale: [.035, .055, .02] });
    tube(b, [x, top, z], [x, top + .03, z], .16, .16, "#2a3033", 16);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; tube(b, [x + Math.cos(a) * .15, top + .03, z + Math.sin(a) * .15], [x + Math.cos(a) * .15, top + .09, z + Math.sin(a) * .15], .004, .004, "#2a3033", 3); }
    tube(b, [x, top + .03, z], [x, top + .2, z], .075, .075, lit(1, .86, .56), 12);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tube(b, [x + Math.cos(a) * .08, top + .03, z + Math.sin(a) * .08], [x + Math.cos(a) * .08, top + .2, z + Math.sin(a) * .08], .007, .007, "#2a3033", 4); }
    b.cone(band, { at: [x, top + .2, z], scale: [1, .13, 1] }, 14, .115);
    b.sphere("#2a3033", { at: [x, top + .34, z], scale: .018 }, 1);
    house(b, [x + .3, foot - .03, z + .16], .16, .11, .24, random.float(-.5, .5), random.pick(WALLS)!, ROOFS[0]);
    tube(b, [-.2, .02, .62], [-.2, .2, .42], .02, .02, "#5c4b39", 5);
    return { mesh: b.build(), lamp: [x, top + .115, z] as Point };
}

/** A shipping town: quay, gabled houses, a church, warehouses in the colour of the line. */
export function port(seed: number, colour: number) {
    const b = new MeshBuilder(), random = new Random(`port ${seed}`), { paint } = COLOURS[colour];
    rock(b, random, [0, 0, -.12], .82, .2, { flat: .82, sides: 14, moss: .7 });
    // the quay is on the side of the sea, +z
    b.box("#6d6a63", { at: [0, .06, .5], scale: [1.16, .2, .26] }).box("#83807a", { at: [0, .165, .5], scale: [1.2, .02, .3] });
    for (let i = 0; i < 7; i++) tube(b, [-.55 + i * .18, -.1, .67], [-.55 + i * .18, .23, .67], .02, .018, "#4a3b2d", 6);
    for (const x of [-.36, .4]) { b.box("#5c4b39", { at: [x, .1, .78], scale: [.12, .025, .34] }); for (const s of [-1, 1]) for (const z of [.68, .9]) tube(b, [x + s * .05, -.1, z], [x + s * .05, .15, z], .013, .012, "#4a3b2d", 5); }
    // warehouses
    house(b, [-.36, .17, .43], .22, .19, .2, Math.PI / 2, paint, "#2f3437");
    house(b, [-.08, .17, .42], .2, .23, .18, 0, "#7b4a36", "#33393b");
    house(b, [.13, .17, .42], .18, .2, .17, 0, WALLS[3], "#4b3a34");
    crane(b, [.43, .17, .5], .4, -.5);
    // up the hill
    for (let i = 0; i < 15; i++)
    {
        const row = Math.floor(i / 5), px = -.5 + (i % 5) * .24 + random.float(-.03, .03), pz = .2 - row * .22 + random.float(-.03, .03);
        if (Math.hypot(px, pz + .12) > .68 || (row === 1 && i % 5 === 2)) continue;
        house(b, [px, .17 + row * .035, pz], random.float(.12, .16), random.float(.1, .19), random.float(.13, .19), random.pick([0, Math.PI / 2])! + random.float(-.15, .15), random.pick(WALLS)!, random.pick(ROOFS)!);
    }
    house(b, [0, .2, -.06], .17, .2, .3, 0, "#d3d1c6", "#2f3437");
    b.box("#d3d1c6", { at: [0, .42, .12], scale: [.12, .46, .12] }).cone("#33454a", { at: [0, .65, .12], yaw: Math.PI / 4, scale: [1, .42, 1] }, 4, .1).box(WINDOW, { at: [0, .56, .181], scale: [.03, .06, .004] });
    tube(b, [-.12, .3, -.5], [-.12, .68, -.5], .045, .032, "#6e4436", 9);
    for (const [x, z] of [[.55, .62], [-.55, .62]]) { tube(b, [x, .17, z], [x, .36, z], .008, .007, "#23292c", 5); b.sphere(lit(1, .8, .5), { at: [x, .375, z], scale: .02 }, 1); }
    tube(b, [.27, .17, .6], [.27, .56, .6], .009, .006, "#c8c5b8", 5);
    b.quad([.27, .55, .6], [.27, .45, .6], [.45, .44, .6], [.45, .54, .6], paint).quad([.27, .45, .6], [.27, .55, .6], [.45, .54, .6], [.45, .44, .6], paint);
    barrels(b, random, [[-.1, .18, .6], [-.04, .18, .58], [.05, .18, .61], [-.5, .18, .6]]);
    return { mesh: b.build(), smoke: [-.12, .7, -.5] as Point };
}

function crane(b: MeshBuilder, [x, y, z]: Point, h: number, yaw: number) {
    const c = Math.cos(yaw), s = Math.sin(yaw), iron: Colour = "#3a4347";
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(b, [x + dx * .06, y, z + dz * .06], [x, y + h, z], .009, .007, iron, 4);
    b.box("#73492f", { at: [x, y + h, z], yaw, scale: [.08, .07, .1] });
    const tip: Point = [x + s * .42, y + h + .24, z + c * .42];
    tube(b, [x, y + h, z], tip, .012, .006, iron, 4);
    tube(b, [x - s * .07, y + h + .13, z - c * .07], tip, .003, .003, "#22282a", 3);
    tube(b, tip, [tip[0], y + h * .35, tip[2]], .003, .003, "#22282a", 3);
    b.box("#8a6b42", { at: [tip[0], y + h * .32, tip[2]], scale: .06 });
}

function barrels(b: MeshBuilder, random: Random, places: Point[]) {
    for (const [x, y, z] of places) tube(b, [x, y, z], [x, y + .055, z], .024, .024, random.pick(["#6b4e33", "#7c5a3a", "#4e4438"])!, 8);
}

/** A slip with a ship half built, a shed, a crane and lots of tar. */
export function yard(seed: number) {
    const b = new MeshBuilder(), random = new Random(`yard ${seed}`);
    rock(b, random, [-.08, 0, -.14], .74, .18, { flat: .8, sides: 13 });
    rock(b, random, [-.5, 0, .3], .22, .15);
    b.box("#5f5a51", { at: [0, .05, .36], scale: [.95, .18, .26] }).box("#6f5b45", { at: [0, .148, .36], scale: [1, .02, .3] });
    // the slip and the ribs on it
    b.box("#5c4b39", { at: [.3, .1, .3], pitch: .24, scale: [.3, .03, .95] });
    for (let i = 0; i < 7; i++)
    {
        const pz = -.02 + i * .1, w = .12 * Math.sin((i + 1.2) / 8.2 * Math.PI) + .02, y = .235 - pz * .24;
        for (const s of [-1, 1]) tube(b, [.3, y, pz], [.3 + s * w, y + .06, pz], .009, .008, "#8f7452", 4), tube(b, [.3 + s * w, y + .06, pz], [.3 + s * w * 1.15, y + .19, pz], .008, .007, "#8f7452", 4);
    }
    tube(b, [.3, .24, -.06], [.3, .08, .62], .014, .014, "#7d6344", 5);
    house(b, [-.26, .16, -.06], .34, .2, .42, 0, "#5a4a3d", "#2f3437");
    house(b, [.02, .16, -.42], .2, .13, .22, 1.2, random.pick(WALLS)!, ROOFS[2]);
    tube(b, [-.3, .3, -.18], [-.3, .72, -.18], .04, .032, "#6e4436", 8);
    crane(b, [-.32, .16, .38], .46, 1.1);
    barrels(b, random, [[-.05, .16, .4], [0, .16, .43], [.05, .16, .39], [-.02, .16, .33]]);
    for (let i = 0; i < 5; i++) b.box("#8f7452", { at: [.02 + (i % 3) * .035, .165 + Math.floor(i / 3) * .03, .1], scale: [.03, .025, .34] });
    tube(b, [.5, .16, .42], [.5, .36, .42], .008, .007, "#23292c", 5); b.sphere(lit(1, .8, .5), { at: [.5, .375, .42], scale: .02 }, 1);
    return { mesh: b.build(), smoke: [-.3, .74, -.18] as Point };
}

export function skerry(seed: number) {
    const b = new MeshBuilder(), random = new Random(`skerry ${seed}`);
    rock(b, random, [0, 0, 0], random.float(.45, .6), random.float(.35, .75), { moss: .3 });
    for (let i = 0; i < 4; i++) { const a = random.float(0, 6.28); rock(b, random, [Math.cos(a) * .5, 0, Math.sin(a) * .5], random.float(.12, .24), random.float(.1, .3), { sides: 8 }); }
    return b.build();
}

/** Teeth just out of the water. */
export function shoal(seed: number) {
    const b = new MeshBuilder(), random = new Random(`shoal ${seed}`);
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + random.float(0, .6), r = .16 + i * .055; rock(b, random, [Math.cos(a) * r, 0, Math.sin(a) * r], random.float(.1, .2), random.float(.1, .34), { sides: 7, moss: .1 }); }
    return b.build();
}

/** The coast behind a port, in the same place as the port and turned the same way: hills, a wood, some farms, and mountains. */
export function mainland(seed: number) {
    const b = new MeshBuilder(), random = new Random(`coast ${seed}`);
    // the shore bends round the board
    const shore = (x: number) => -1.75 + Math.abs(x) * .56, hill = (x: number, back: number, r: number, h: number, options = {}) => rock(b, random, [x, -.05, shore(x) - back], r, h, { sides: 13, moss: .85, ...options });
    hill(0, 0, 1.25, .42, { flat: .75 });
    for (const side of [-1, 1])
    {
        hill(side * 1.5, 0, 1.02, .34, { flat: .75 });
        for (let i = 0; i < 4; i++) hill(side * (3.3 + i * 1.7), .75 + random.float(0, .5), random.float(1.1, 1.5), random.float(.3, .6), { flat: .5 });
        for (let i = 0; i < 4; i++) hill(side * (1 + i * 2.4), 2.2 + random.float(0, .8), random.float(1.8, 2.3), random.float(.7, 1.4), { flat: .25 });
        for (let i = 0; i < 3; i++) hill(side * (1.4 + i * 3.4), 5.6 + random.float(0, 1), random.float(2.6, 3.3), random.float(2, 3.6), { snow: .35, moss: .5 });
    }
    for (let i = 0; i < 90; i++)
    {
        const x = random.float(-8.5, 8.5), z = shore(x) - random.float(.1, 1.9), s = random.float(.12, .24), y = .2 + random.float(0, .14);
        if (Math.abs(x) < .8 && z > -2.1) continue;
        tube(b, [x, y - .15, z], [x, y + s * .5, z], .016, .014, "#3b3028", 4);
        tube(b, [x, y + s * .3, z], [x, y + s * 1.7, z], s * .42, .003, random.pick(["#2c4038", "#34483b", "#273a35"])!, 6);
    }
    for (let i = 0; i < 9; i++) { const x = random.float(1, 6.5) * (i % 2 ? 1 : -1); house(b, [x, .3, shore(x) + random.float(-.1, .5)], .15, .11, .19, random.float(-.6, .6), random.pick(WALLS)!, random.pick(ROOFS)!); }
    return b.build();
}

/** Snow on the mainland, behind the mist. */
export function mountain(seed: number) {
    const b = new MeshBuilder(), random = new Random(`mountain ${seed}`);
    for (let i = 0; i < 5; i++) rock(b, random, [(i - 2) * 2.3 + random.float(-.6, .6), 0, random.float(-1, 1)], random.float(1.8, 3), random.float(1.8, 4.6), { sides: 12, snow: .45, moss: .5 });
    return b.build();
}
