import { MeshBuilder, type Colour, type Point } from "@papit/game-mesh";

import { hull, lit, tube, WINDOW, type Rib } from "./shapes";

/** The six shipping lines: their funnel, and a lighter one for text and maps. */
export const COLOURS = [
    { name: "red", paint: "#a63a2c", light: "#d8705e" },
    { name: "blue", paint: "#2f5f86", light: "#7fb0d4" },
    { name: "yellow", paint: "#c9952f", light: "#e6bd62" },
    { name: "green", paint: "#3f7154", light: "#83b797" },
    { name: "white", paint: "#cfd0c8", light: "#eceae0" },
    { name: "violet", paint: "#6b4a72", light: "#b490bb" },
] as const;

const BLACK = "#1c2124", WHITE = "#cdcdc4", WOOD = "#7d6750", STEEL = "#4b5357";

const STEAMER: Rib[] = [
    { z: -.62, deck: .085, water: .03, top: .17, keel: -.06 }, { z: -.54, deck: .13, water: .09, top: .155, keel: -.1 }, { z: -.36, deck: .155, water: .14, top: .14, keel: -.12 },
    { z: 0, deck: .16, water: .155, top: .13, keel: -.12 }, { z: .3, deck: .15, water: .135, top: .145, keel: -.12 }, { z: .5, deck: .105, water: .075, top: .18, keel: -.11 }, { z: .62, deck: .045, water: .02, top: .215, keel: -.08 }, { z: .68, deck: .004, water: .002, top: .23, keel: -.02 },
];

/** Where the funnel lets its smoke out, and where the lantern hangs. */
export const FUNNEL: Point = [0, .52, -.08], LANTERN: Point = [0, .5, .36];

/** A coal steamer of about 1910, bow toward +z. `holes`: 0 whole, 1 hurt, 2 nearly gone. */
export function steamship(colour: number, holes = 0, loaded = false) {
    const b = new MeshBuilder(), { paint } = COLOURS[colour], broken = holes > 1;
    hull(b, STEAMER, y => y < .012 ? "#7a2f26" : y < .1 ? BLACK : y > .15 && y < .2 ? BLACK : BLACK, WOOD);
    // the line of the company along the side
    for (const s of [-1, 1]) for (let i = 1; i < STEAMER.length - 2; i++)
    {
        const p = STEAMER[i], q = STEAMER[i + 1], y = .1, out = (r: Rib) => s * ((r.water + r.deck) / 2 + .021);
        tube(b, [out(p), y, p.z], [out(q), y + (q.top - p.top) * .5, q.z], .007, .007, WHITE, 4);
    }
    // raised bow and stern
    b.box(WOOD, { at: [0, .195, .52], scale: [.15, .02, .14] }).box(WHITE, { at: [0, .185, -.52], scale: [.2, .06, .15] }).box(WOOD, { at: [0, .218, -.52], scale: [.22, .012, .17] });
    // the house in the middle, two storeys and the bridge
    b.box(WHITE, { at: [0, .185, -.06], scale: [.22, .1, .34] }).box("#8d8a80", { at: [0, .24, -.06], scale: [.25, .012, .37] });
    b.box(WHITE, { at: [0, .28, -.02], scale: [.17, .075, .22] }).box("#8d8a80", { at: [0, .322, -.02], scale: [.2, .01, .25] });
    b.box("#8a6a48", { at: [0, .355, .055], scale: [.15, .058, .07] }).box("#5b5f5e", { at: [0, .39, .055], scale: [.24, .01, .09] });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box(WINDOW, { at: [s * .111, .195, -.19 + i * .065], scale: [.004, .022, .022] });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.box(WINDOW, { at: [s * .086, .287, -.09 + i * .06], scale: [.004, .024, .026] });
    for (const x of [-.045, 0, .045]) b.box(WINDOW, { at: [x, .36, .091], scale: [.032, .026, .004] });
    // funnel
    tube(b, [0, .32, -.08], [0, .52, -.1], .052, .048, paint, 14);
    tube(b, [0, .47, -.095], [0, .525, -.1005], .051, .05, BLACK, 14);
    tube(b, [0, .4, -.088], [0, .425, -.0905], .0525, .052, WHITE, 14);
    for (const s of [-1, 1]) tube(b, [s * .075, .24, .12], [s * .075, .285, .12], .013, .013, WHITE, 8).sphere("#a24b34", { at: [s * .075, .292, .128], scale: .02 }, 1);
    // hatches and what's on them
    for (const z of [.24, .37, -.36]) b.box("#5a5348", { at: [0, .155, z], scale: [.13, .03, .09] });
    if (loaded) for (const [x, y, z, w, c] of [[-.035, .19, .24, .055, "#9a7a4c"], [.03, .185, .25, .05, "#7e6340"], [0, .19, .37, .06, "#8c6d45"], [.04, .185, .345, .04, "#a4895c"], [-.02, .225, .245, .042, "#ad9160"], [-.03, .19, -.36, .055, "#8a6b42"], [.035, .185, -.37, .045, "#a4895c"]] as [number, number, number, number, Colour][]) b.box(c, { at: [x, y, z], yaw: x * 9, scale: [w, w * .85, w] });
    // masts, booms and stays
    const mast = (z: number, high: number, snapped = false) => {
        const top = snapped ? .3 : high;
        tube(b, [0, .15, z], [0, top, z], .011, .007, "#6b5136", 6);
        if (snapped) return void tube(b, [.0, .3, z], [.24, .18, z + .12], .008, .005, "#6b5136", 6);
        for (const s of [-1, 1]) { tube(b, [0, .24, z], [s * .1, .36, z + .13 * Math.sign(z)], .005, .004, "#6b5136", 4); tube(b, [0, top - .03, z], [s * .14, .16, z - .06], .002, .002, STEEL, 3); }
        b.box("#6b5136", { at: [0, top - .09, z], scale: [.13, .006, .006] });
    };
    mast(.36, .62, broken);
    mast(-.36, .56);
    tube(b, [0, broken ? .3 : .6, .36], [0, .23, .66], .002, .002, STEEL, 3);
    tube(b, [0, .54, -.36], [0, .24, -.6], .002, .002, STEEL, 3);
    if (!broken) b.sphere(lit(1, .85, .55), { at: [0, .5, .375], scale: .014 }, 1);
    b.sphere(lit(.9, .2, .15), { at: [-.128, .36, .05], scale: .011 }, 1).sphere(lit(.2, .85, .45), { at: [.128, .36, .05], scale: .011 }, 1);
    // lifeboats
    for (const [s, z] of [[-1, -.12], [1, -.12], [-1, .02], [1, .02]] as const)
    {
        if (holes && s > 0 && z < 0) { tube(b, [.125, .25, z], [.16, .19, z], .004, .004, STEEL, 4); continue; }
        b.sphere("#d6d2c2", { at: [s * .125, .268, z], scale: [.022, .02, .052] }, 1).box("#8a8f8a", { at: [s * .125, .282, z], scale: [.034, .008, .08] });
    }
    // railings
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) tube(b, [s * .152, .15, -.45 + i * .16], [s * .152, .2, -.45 + i * .16], .003, .003, WHITE, 3);
    // the gun on the bow
    tube(b, [0, .215, .5], [0, .235, .5], .022, .018, STEEL, 8); tube(b, [0, .24, .48], [0, .25, .59], .013, .009, "#30363a", 8);
    // flag
    tube(b, [0, .22, -.6], [0, .36, -.64], .004, .003, "#6b5136", 4);
    b.quad([0, .35, -.637], [0, .29, -.62], [0, .285, -.74], [0, .345, -.75], paint).quad([0, .29, -.62], [0, .35, -.637], [0, .345, -.75], [0, .285, -.74], paint);
    if (holes) wounds(b, holes);
    return b.build();
}

/** Torn plates with boards nailed over them. */
function wounds(b: MeshBuilder, holes: number) {
    const tear = (s: number, z: number, y: number, r: number) => {
        const x = s * .162;
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, c = (i + 1) / 7 * Math.PI * 2, u = r * (.7 + (i * 37 % 10) / 20), v = r * (.7 + ((i + 1) % 7 * 37 % 10) / 20); const p: Point = [x, y, z], q: Point = [x, y + Math.sin(a) * u, z + Math.cos(a) * u], t: Point = [x, y + Math.sin(c) * v, z + Math.cos(c) * v]; b.triangle(p, q, t, "#050708"); }
        for (const [dy, roll] of [[-.012, .3], [.014, -.22]]) b.box("#8f7452", { at: [x + s * .004, y + dy, z], pitch: roll, scale: [.006, .014, r * 2.6] });
    };
    tear(1, .12, .055, .045); tear(-1, -.22, .06, .04);
    if (holes < 2) return;
    tear(-1, .16, .05, .055); tear(1, -.28, .06, .05);
    b.box("#15181a", { at: [.05, .243, -.16], yaw: .4, scale: [.11, .008, .12] }).box("#8f7452", { at: [-.06, .175, .3], yaw: .8, roll: .3, scale: [.02, .01, .2] });
}

const SCHOONER: Rib[] = [
    { z: -.6, deck: .11, water: .04, top: .24, keel: -.05 }, { z: -.48, deck: .135, water: .09, top: .2, keel: -.1 }, { z: -.2, deck: .15, water: .135, top: .14, keel: -.12 },
    { z: .15, deck: .145, water: .13, top: .135, keel: -.12 }, { z: .4, deck: .1, water: .075, top: .17, keel: -.1 }, { z: .56, deck: .03, water: .015, top: .21, keel: -.05 }, { z: .62, deck: .004, water: .002, top: .225, keel: 0 },
];

/** An old schooner that steam left behind, and the wrong crew took over. */
export function pirateship() {
    const b = new MeshBuilder(), dark = "#2c2522", sail: Colour = "#4a3f3d", worn: Colour = "#5c4f4b", pole = "#3d3028";
    hull(b, SCHOONER, y => y < .012 ? "#23312f" : y > .1 && y < .17 ? "#5a2a24" : dark, "#5b4a3a", .035);
    b.box(dark, { at: [0, .2, -.5], scale: [.22, .09, .18] }).box("#5b4a3a", { at: [0, .25, -.5], scale: [.25, .012, .2] });
    for (const x of [-.06, 0, .06]) b.box(WINDOW, { at: [x, .205, -.606], scale: [.032, .035, .006] });
    tube(b, [0, .2, .5], [0, .33, .92], .014, .006, pole, 6);
    const torn = (points: Point[], colour: Colour) => { for (let i = 1; i < points.length - 1; i++) b.triangle(points[0], points[i], points[i + 1], colour).triangle(points[0], points[i + 1], points[i], colour); };
    for (const [z, h] of [[.18, .92], [-.24, 1]] as const)
    {
        tube(b, [0, .12, z], [0, h, z - .03], .015, .008, pole, 7);
        tube(b, [0, .27, z - .02], [.04, .27, z - .36], .008, .006, pole, 5);
        tube(b, [0, h * .78, z - .025], [.05, h * .93, z - .24], .007, .005, pole, 5);
        // gaff sails full of holes
        torn([[0, .28, z - .03], [.05, h * .78, z - .035], [.075, h * .92, z - .235], [.06, h * .7, z - .27], [.08, h * .62, z - .24], [.06, h * .5, z - .32], [.04, .285, z - .35], [.05, .34, z - .24], [.03, .28, z - .2]], z > 0 ? worn : sail);
        for (const s of [-1, 1]) tube(b, [0, h * .8, z], [s * .14, .16, z - .06], .003, .003, "#1b1716", 3);
    }
    torn([[0, .85, .17], [.03, .36, .84], [.05, .42, .5], [.02, .34, .3]], sail);
    torn([[0, .62, .17], [.03, .28, .6], [.04, .3, .4], [.02, .26, .24]], worn);
    // the flag, with a small pale skull
    b.quad([0, 1.0, -.27], [0, .9, -.27], [.02, .89, -.45], [.02, .99, -.46], "#0b0c0d").quad([0, .9, -.27], [0, 1.0, -.27], [.02, .99, -.46], [.02, .89, -.45], "#0b0c0d");
    b.sphere("#cfcabb", { at: [.01, .95, -.36], scale: [.009, .021, .02] }, 1);
    for (const s of [-1, 1]) for (const z of [-.15, 0, .15]) tube(b, [s * .12, .125, z], [s * .19, .13, z], .013, .012, "#1a1d1f", 7);
    b.sphere(lit(.9, .35, .15), { at: [0, .33, -.6], scale: .022 }, 1);
    return b.build();
}
