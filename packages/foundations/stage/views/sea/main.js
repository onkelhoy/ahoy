import { Camera, GameEngine } from "@papit/game-engine";
import { MeshBuilder } from "@papit/game-mesh";
import { BoardView, Model, Stage, Thing, Tile } from "@ahoy/stage";

const engine = new GameEngine({ name: "main", query: "canvas", type: "webgpu", contextSetting: { alpha: "opaque" } });
const layer = engine.layers.main;
const view = new BoardView(layer.element, { ontap: (x, z) => {
    const tile = stage.tiles.reduce((a, b) => Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b);
    turning.set(tile, tile.turn < .5 ? 1 : 0);
} });
layer.camera = new Camera({ fov: .52, near: .5, far: 260, controllers: [view] });
const stage = window.stage = new Stage(layer, view), turning = new Map();
view.look({ far: 14 });

for (let r = -5; r <= 5; r++) for (let q = Math.max(-5, -r - 5); q <= Math.min(5, 5 - r); q++) {
    const tile = new Tile(Math.sqrt(3) * (q + r / 2), 1.5 * r);
    tile.turn = (q * 7 + r * 13) % 3 === 0 ? 0 : 1;
    tile.water = ["open", "open", "wind", "shallows", "coast"][Math.abs(q * 5 + r * 3) % 5];
    stage.tiles.push(tile);
}
const post = new Model(new MeshBuilder().cylinder("#d8d4c8", { scale: [.3, 1.2, .3] }, 12).cylinder("#a8412f", { at: [0, .5, 0], scale: [.31, .3, .31] }, 12).sphere([1, .8, .45, 0], { at: [0, 1.3, 0], scale: .1 }, 2).build());
stage.things.push(new Thing(post).at(0, 0, 0), new Thing(post).at(3.4, 0, -3));
stage.lamps.push({ x: 0, y: 1.3, z: 0, angle: 0, colour: [1, .78, .45], power: 1 }, { x: 3.4, y: 1.3, z: -3, angle: 2, colour: [1, .78, .45], power: 1 });
await stage.prepare();
engine.add(stage);
engine.loop((_, dt) => {
    for (const lamp of stage.lamps) lamp.angle += dt * .6;
    for (const [tile, to] of turning) { tile.turn += Math.sign(to - tile.turn) * dt * 1.4; if (Math.abs(tile.turn - to) < .03) { tile.turn = to; turning.delete(tile); } }
});
document.querySelector("form").addEventListener("input", ({ target }) => { stage.mood[target.name] = Number(target.value); });
document.querySelector("button").addEventListener("click", () => { stage.flash = 1; });
window.ready = true;
