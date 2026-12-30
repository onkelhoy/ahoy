import type { Mesh } from "@papit/game-mesh";
import { Model } from "@ahoy/stage";

import * as finds from "./finds";
import * as land from "./land";
import * as monsters from "./monsters";
import * as ships from "./ships";

const kept = new Map<string, unknown>();
function keep<T>(key: string, make: () => T): T {
    if (!kept.has(key)) kept.set(key, make());
    return kept.get(key) as T;
}
const model = (key: string, make: () => Mesh, casts = true) => keep(key, () => new Model(make(), casts));

/** Every model, made the first time you ask for it. */
export const library = {
    steamship: (colour: number, holes = 0, loaded = false) => model(`ship ${colour} ${holes} ${loaded}`, () => ships.steamship(colour, holes, loaded)),
    pirateship: () => model("pirates", ships.pirateship),
    lighthouse: (seed: number) => keep(`light ${seed}`, () => { const { mesh, lamp } = land.lighthouse(seed); return { model: new Model(mesh), lamp }; }),
    port: (seed: number, colour: number) => keep(`port ${seed} ${colour}`, () => { const { mesh, smoke } = land.port(seed, colour); return { model: new Model(mesh), smoke }; }),
    yard: (seed: number) => keep(`yard ${seed}`, () => { const { mesh, smoke } = land.yard(seed); return { model: new Model(mesh), smoke }; }),
    skerry: (seed: number) => model(`skerry ${seed}`, () => land.skerry(seed)),
    shoal: (seed: number) => model(`shoal ${seed}`, () => land.shoal(seed)),
    mainland: (seed: number) => model(`coast ${seed}`, () => land.mainland(seed)),
    mountain: (seed: number) => model(`mountain ${seed}`, () => land.mountain(seed), false),
    bottle: () => model("bottle", finds.bottle), chest: () => model("chest", finds.chest), wreck: () => model("wreck", finds.wreck), raft: () => model("raft", finds.raft),
    sailor: () => model("sailor", () => finds.sailor()), buoy: () => model("buoy", finds.buoy), cannonball: () => model("ball", finds.cannonball),
    gullBody: () => model("gull", finds.gullBody), gullWing: () => model("wing", finds.gullWing),
    tentacle: () => model("tentacle", monsters.tentacle), kraken: () => model("kraken", monsters.kraken),
};

export type Animals = Record<"megalodon" | "shark" | "whale" | "dolphin", Model>;
/** The ones that come from a file. `folder` is where the files are. */
export function loadAnimals(folder = "/models"): Promise<Animals> {
    return keep("animals", async () => {
        const [megalodon, shark, whale, dolphin] = await Promise.all([monsters.megalodon(`${folder}/shark.glb`), monsters.shark(`${folder}/shark.glb`), monsters.whale(`${folder}/whale.glb`), monsters.dolphin(`${folder}/dolphin.glb`)]);
        return { megalodon: new Model(megalodon), shark: new Model(shark), whale: new Model(whale), dolphin: new Model(dolphin) };
    });
}
