import { Camera, GameEngine } from "@papit/game-engine";
import { library, loadAnimals } from "@ahoy/models";
import { BoardView, Stage, Thing, Tile } from "@ahoy/stage";

const engine = new GameEngine({ name: "main", query: "canvas", type: "webgpu", contextSetting: { alpha: "opaque" } });
const layer = engine.layers.main, view = new BoardView(layer.element);
layer.camera = new Camera({ fov: .52, near: .5, far: 260, controllers: [view] });
const stage = window.stage = new Stage(layer, view), floating = [], animals = await loadAnimals();
Object.assign(stage.mood, { mist: .1, dusk: .1 }); Object.assign(stage.now, stage.mood);

const kraken = new Thing(library.kraken());
const arms = Array.from({ length: 8 }, (_, i) => { const arm = new Thing(library.tentacle()), a = i / 8 * Math.PI * 2; arm.at(Math.sin(a) * .42, -.1, Math.cos(a) * .42).yaw = a - Math.PI / 2; arm.scale = 1.1; arm.sy = 1.5; return arm; });
kraken.add(...arms);
const shelf = [
    ...[0, 1, 2].map(i => new Thing(library.steamship(i, i, i === 0))), new Thing(library.pirateship()),
    new Thing(library.port(1, 0).model), new Thing(library.yard(1).model), new Thing(library.lighthouse(1).model), new Thing(library.lighthouse(2).model),
    new Thing(library.skerry(1)), new Thing(library.shoal(1)), new Thing(library.bottle()), new Thing(library.chest()),
    new Thing(library.wreck()), new Thing(library.raft()), new Thing(library.buoy()), kraken,
    new Thing(animals.megalodon), new Thing(animals.shark), new Thing(animals.whale), new Thing(animals.dolphin),
];
const land = new Set([4, 5, 6, 7, 8, 9]);
shelf.forEach((thing, i) => {
    const row = Math.floor(i / 4), x = Math.sqrt(3) * (i % 4 - 1.5 + (row % 2) / 2), z = (row - 2) * 1.5, tile = new Tile(x, z);
    tile.water = land.has(i) ? "coast" : "open";
    stage.tiles.push(tile);
    stage.things.push(thing.at(x, 0, z));
    thing.yaw = land.has(i) ? 0 : 1.1;
    if (!land.has(i)) floating.push([thing, x, z]);
});
view.look({ far: 13 });
await stage.prepare();
engine.add(stage);
engine.loop(() => {
    for (const [thing, x, z] of floating) stage.float(thing, x, z);
    arms.forEach((arm, i) => arm.bend("tentacle", 2.4 + Math.sin(stage.time * .8 + i) * .5, stage.time * 1.6 + i * 2));
    shelf[16].bend("fish", .12, -stage.time * 4, 2); shelf[17].bend("fish", .05, -stage.time * 7, 6);
    shelf[18].bend("whale", .1, -stage.time * 2, 1.6); shelf[19].bend("whale", .04, -stage.time * 7, 6);
});
window.ready = true;
