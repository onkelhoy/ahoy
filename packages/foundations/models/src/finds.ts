import { MeshBuilder, type Colour, type Point } from "@papit/game-mesh";

import { hull, lit, tube } from "./shapes";

const GLASS: Colour = "#3f6355";

export function bottle() {
    const b = new MeshBuilder();
    tube(b, [0, 0, -.2], [0, .05, .1], .085, .085, GLASS, 12); tube(b, [0, .05, .1], [0, .075, .2], .085, .03, GLASS, 12); tube(b, [0, .075, .2], [0, .095, .32], .03, .028, GLASS, 10);
    tube(b, [0, .093, .31], [0, .103, .37], .024, .024, "#9a7a4c", 8); tube(b, [0, .03, -.12], [0, .055, .08], .05, .05, lit(.93, .88, .7), 8);
    return b.build();
}

export function chest() {
    const b = new MeshBuilder(), wood = "#6f4a2c", iron = "#b08a3e";
    b.box(wood, { at: [0, .07, 0], scale: [.38, .2, .25] });
    for (const x of [-.13, .13]) b.box(iron, { at: [x, .07, 0], scale: [.03, .21, .26] });
    // the lid stands open
    b.box(wood, { at: [0, .25, -.15], pitch: -1.1, scale: [.38, .05, .25] });
    for (let i = 0; i < 16; i++) b.cylinder(lit(1, .76, .28), { at: [Math.sin(i * 2.4) * .14, .165 + (i % 4) * .012, Math.cos(i * 3.1) * .08], roll: i, scale: [.05, .01, .05] }, 8);
    for (const [x, z] of [[-.3, .1], [.32, -.02]]) b.box("#8f7452", { at: [x, .0, z], yaw: x * 4, scale: [.3, .03, .06] });
    return b.build();
}

/** What's left of somebody else. */
export function wreck() {
    const b = new MeshBuilder();
    const inner = new MeshBuilder();
    hull(inner, [{ z: -.02, deck: .16, water: .14, top: .14, keel: -.1 }, { z: .2, deck: .14, water: .11, top: .16, keel: -.1 }, { z: .42, deck: .08, water: .05, top: .19, keel: -.06 }, { z: .56, deck: .005, water: .003, top: .22, keel: 0 }], () => "#3a332c", "#5b4a3a");
    b.add(inner, { at: [0, .06, -.1], pitch: -.75, roll: .35 });
    tube(b, [-.1, -.1, .1], [-.34, .5, .24], .02, .012, "#5c4632", 6);
    b.quad([-.22, .2, .17], [-.33, .46, .235], [-.1, .3, .4], [-.12, .16, .33], "#77706a").quad([-.33, .46, .235], [-.22, .2, .17], [-.12, .16, .33], [-.1, .3, .4], "#77706a");
    for (const [x, z, y] of [[.32, .24, 1], [.2, .42, 2.2], [-.38, -.14, .4]]) b.box("#7d6344", { at: [x, .01, z], yaw: y, scale: [.26, .03, .05] });
    tube(b, [.36, -.02, -.05], [.36, .08, -.05], .05, .05, "#6b4e33", 9);
    return b.build();
}

/** Someone in oilskins, about to be very cold. Their feet are at 0. */
export function sailor(coat: Colour = "#c9952f") {
    const b = new MeshBuilder();
    for (const s of [-1, 1]) { tube(b, [s * .022, 0, 0], [s * .02, .075, 0], .016, .018, "#23292c", 6); tube(b, [s * .042, .135, 0], [s * .08, .2, .02], .013, .011, coat, 6); b.sphere("#c79a7c", { at: [s * .082, .206, .02], scale: .012 }, 1); }
    tube(b, [0, .065, 0], [0, .15, 0], .042, .03, coat, 9);
    b.sphere("#c79a7c", { at: [0, .176, 0], scale: .024 }, 1);
    b.cone(coat, { at: [0, .184, -.004], scale: [1, .035, 1] }, 9, .036);
    return b.build();
}

export function raft() {
    const b = new MeshBuilder();
    for (let i = 0; i < 5; i++) tube(b, [-.16 + i * .08, 0, -.22], [-.16 + i * .08, 0, .22 - (i % 2) * .05], .034, .034, i % 2 ? "#7d6344" : "#6b5136", 7);
    for (const z of [-.14, .13]) b.box("#8f7452", { at: [0, .035, z], scale: [.4, .015, .035] });
    tube(b, [.12, .02, -.12], [.13, .42, -.12], .01, .008, "#5c4632", 5);
    b.quad([.13, .4, -.12], [.13, .27, -.12], [.13, .28, .06], [.13, .38, .04], "#c9c5b6").quad([.13, .27, -.12], [.13, .4, -.12], [.13, .38, .04], [.13, .28, .06], "#c9c5b6");
    b.add(sailor("#8a4a34"), { at: [-.04, .035, .03], yaw: .6 });
    return b.build();
}

/** Where the lamp of a buoy is. */
export const BUOY_LAMP: Point = [0, .5, 0];
export function buoy() {
    const b = new MeshBuilder(), red = "#a5352b", steel = "#7e8588", dark = "#2c3438";
    tube(b, [0, -.12, 0], [0, .08, 0], .16, .16, red, 16); tube(b, [0, .08, 0], [0, .12, 0], .16, .1, red, 16); tube(b, [0, .015, 0], [0, .04, 0], .165, .165, dark, 16);
    for (let i = 0; i < 4; i++)
    {
        const a = (i + .5) / 4 * Math.PI * 2, n = (i + 1.5) / 4 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        tube(b, [c * .1, .1, s * .1], [c * .045, .44, s * .045], .008, .006, red, 5);
        tube(b, [c * .075, .24, s * .075], [Math.cos(n) * .075, .24, Math.sin(n) * .075], .005, .005, red, 4);
    }
    tube(b, [0, .36, 0], [0, .27, 0], .022, .05, "#a8843c", 12); tube(b, [0, .43, 0], [0, .46, 0], .055, .055, dark, 12);
    b.sphere(lit(1, .8, .45), { at: BUOY_LAMP, scale: [.022, .03, .022] }, 1); tube(b, [0, .53, 0], [0, .55, 0], .03, .008, steel, 10);
    return b.build();
}

export function cannonball() { return new MeshBuilder().sphere("#1c2023", { scale: .035 }, 1).build(); }

export function gullBody() {
    const b = new MeshBuilder();
    return b.sphere(([, , z]) => z < -.7 ? "#4a5054" : "#dfe2e0", { scale: [.024, .022, .075] }, 1).sphere("#e6e8e6", { at: [0, .012, .072], scale: .02 }, 1).cone("#d99a35", { at: [0, .01, .088], pitch: Math.PI / 2, scale: [1, .024, 1] }, 5, .008).build();
}
/** The one toward +x, turn it round z to flap. */
export function gullWing() {
    const b = new MeshBuilder(), p: Point[] = [[0, 0, .035], [.1, .012, .045], [.2, 0, 0], [.21, 0, -.02], [.1, .01, -.02], [0, 0, -.03]];
    for (const [i, j, k, c] of [[0, 1, 4, "#c3c9ca"], [0, 4, 5, "#b3babd"], [1, 2, 4, "#c3c9ca"], [2, 3, 4, "#2f3437"]] as [number, number, number, Colour][]) b.triangle(p[i], p[j], p[k], c).triangle(p[i], p[k], p[j], c);
    return b.build();
}
