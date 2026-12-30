import { library, FUNNEL, type Animals } from "@ahoy/models";
import { cellAt, DIRECTIONS, distance, indexOf, isHarbour, isWater, placeOf, step, toWorld, type Captain, type Find, type Game, type Hex } from "@ahoy/rules";
import { Thing, Tile, type BoardView, type Stage, type Water } from "@ahoy/stage";

import { mix, smooth, turnTo, type Clock } from "./clock";
import { Wildlife } from "./wildlife";

const LAMP: [number, number, number] = [1, .77, .44], WARM: [number, number, number] = [1, .55, .18];
const WATER: Partial<Record<Find, Water>> = { wind: "wind", shallows: "shallows" };
export type Mark = readonly [r: number, g: number, b: number, strength: number];
type Spot = { x: number; z: number; yaw: number };

/** A ship on the water, of a captain or of pirates. */
export class Ship {
    x = 0; z = 0; yaw = 0;
    /** 0 afloat, 1 under */
    sunk = 0;
    /** how hard she's hit: smoke and a list */
    hurt = 0;
    /** 0..1, for the smoke and the wake */
    moving = 0;
    private puff = 0;
    constructor(readonly thing: Thing, readonly pirate = false) { }

    place({ x, z, yaw }: Spot) { this.x = x; this.z = z; this.yaw = yaw; }

    update(stage: Stage, dt: number) {
        const { thing } = this;
        thing.yaw = this.yaw;
        stage.float(thing, this.x, this.z, .42);
        thing.y -= this.sunk * .95;
        thing.roll += this.hurt * .11 + this.sunk * .9;
        thing.pitch += this.sunk * .55;
        thing.visible = this.sunk < 1;
        this.puff += dt * (this.pirate ? 0 : 3 + this.moving * 9 + this.hurt * 6);
        if (!thing.visible) return;
        while (this.puff > 1)
        {
            this.puff--;
            const grey = this.hurt > 1 ? .1 : .34;
            stage.particles.emit({ at: thing.point(...FUNNEL), velocity: [.12, .3, -.06], colour: [grey, grey, grey * 1.05], alpha: this.hurt > 1 ? .55 : .3, size: .05, grow: .13, life: 2.2, drag: .3, ease: .15 });
            if (this.hurt > 1 && Math.random() < .5) stage.particles.emit({ kind: "glow", at: thing.point(Math.random() * .1 - .05, .2, .12), velocity: [0, .25, 0], colour: WARM, alpha: .8, size: .07, life: .45 });
        }
        if (this.moving > .2 && Math.random() < dt * 40) stage.particles.emit({ kind: "ring", at: [this.x - Math.sin(this.yaw) * .4, .1, this.z - Math.cos(this.yaw) * .4], colour: [.8, .87, .88], alpha: .28, size: .08, grow: .3, life: 1.3 });
        if (this.sunk > 0 && Math.random() < dt * 30) stage.particles.emit({ at: [this.x + Math.random() * .5 - .25, .1, this.z + Math.random() * .5 - .25], velocity: [0, .3, 0], colour: [.8, .87, .9], alpha: .5, size: .1, grow: .2, life: .8 });
    }
}

/** The kraken: a head and eight arms that come up out of the water. */
class Kraken {
    readonly thing = new Thing();
    private readonly head = new Thing(library.kraken());
    private readonly arms = Array.from({ length: 8 }, (_, i) => { const arm = new Thing(library.tentacle()), a = i / 8 * Math.PI * 2; arm.at(Math.sin(a) * .5, -.12, Math.cos(a) * .5).yaw = a - Math.PI / 2; return arm; });
    /** 0 under water, 1 up */
    up = 0;
    /** arms reach out */
    rage = 0;
    x = 0; z = 0;
    constructor() { this.thing.add(this.head, ...this.arms); }

    update(stage: Stage) {
        const { up, rage, thing } = this, time = stage.time;
        thing.visible = up > .01;
        if (!thing.visible) return;
        thing.at(this.x, stage.water(this.x, this.z) - (1 - up) * 2.3, this.z);
        this.head.y = Math.sin(time * .9) * .05 + rage * .22 - .1;
        this.head.yaw = Math.sin(time * .3) * .5;
        this.arms.forEach((arm, i) => {
            const own = Math.sin(time * .7 + i * 1.7);
            arm.bend("tentacle", 2.1 + own * .7 - rage * 1.9, time * (1.5 + rage * 2.5) + i * 2);
            arm.scale = 1.05 + rage * .35;
            arm.sy = 1.35 + rage * 1.1 + own * .12;
        });
        if (Math.random() < .25 * up) { const a = Math.random() * 6.28; stage.particles.emit({ at: [this.x + Math.sin(a) * .7, .1, this.z + Math.cos(a) * .7], velocity: [Math.sin(a) * .1, .25, Math.cos(a) * .1], colour: [.75, .83, .85], alpha: .35, size: .08, grow: .2, life: .8 }); }
    }
}

/** The megalodon: a fin going round, and then all of it. */
class Megalodon {
    readonly thing: Thing;
    up = 0;
    /** set while an attack moves it */
    held = false;
    x = 0; z = 0;
    constructor({ megalodon }: Animals) { this.thing = new Thing(megalodon); }

    update(stage: Stage) {
        const { thing } = this, time = stage.time;
        thing.visible = this.up > .01;
        thing.bend("fish", this.held ? .22 : .13, -time * (this.held ? 11 : 4), 2);
        if (this.held || !thing.visible) return;
        const a = time * .55;
        thing.at(this.x + Math.sin(a) * .34, stage.water(this.x, this.z) - .3 - (1 - this.up) * .9, this.z + Math.cos(a) * .34);
        thing.yaw = a + Math.PI / 2;
        thing.pitch = 0;
        thing.roll = -.12;
        if (Math.random() < .3) stage.particles.emit({ kind: "ring", at: [thing.x, .1, thing.z], colour: [.8, .87, .88], alpha: .2, size: .07, grow: .32, life: 1.1 });
    }
}

/** Everything on the board, as it is now, and the ways it can move. It doesn't know the rules, it's told. */
export class World {
    game: Game | null = null;
    ships: Ship[] = [];
    readonly pirates = new Map<number, Ship>();
    readonly kraken = new Kraken();
    readonly megalodon: Megalodon;
    /** colours on the rims of tiles, by index */
    marks = new Map<number, Mark>();
    wildlife: Wildlife | null = null;
    /** where the smoke of chimneys comes from */
    private chimneys: [number, number, number][] = [];
    private readonly finds = new Map<number, Thing>();
    private readonly shown = new Map<number, Find>();
    private readonly berths = new Map<number, Spot>();
    private spinning = new Set<number>();
    private smoke = 0;

    constructor(readonly stage: Stage, readonly view: BoardView, readonly clock: Clock, private readonly animals: Animals) { this.megalodon = new Megalodon(animals); }

    // ------------------------------------------------------------------ setting up

    build(game: Game) {
        const { stage, view } = this;
        this.game = game;
        for (const list of [stage.tiles, stage.things, stage.lamps]) list.length = 0;
        for (const map of [this.finds, this.shown, this.berths, this.pirates, this.marks]) map.clear();
        this.chimneys = [];
        const ports = game.cells.filter(({ ground }) => ground === "port");
        for (const port of ports) { const [x, z] = toWorld(port), coast = new Thing(library.mainland(port.place)).at(x, 0, z); coast.yaw = Math.atan2(-x, -z); stage.things.push(coast); }
        game.cells.forEach((cell, i) => {
            const [x, z] = toWorld(cell), tile = new Tile(x, z), seed = cell.place + 1;
            stage.tiles.push(tile);
            tile.water = isWater(cell) && !isHarbour(cell) ? "open" : "coast";
            const add = (thing: Thing) => { stage.things.push(thing.at(x, 0, z)); return thing; };
            const chimney = (thing: Thing, points: readonly (readonly number[])[]) => { const s = Math.sin(thing.yaw), c = Math.cos(thing.yaw); for (const [px, py, pz] of points) this.chimneys.push([thing.x + (px * c + pz * s) * thing.sx, py * thing.sy, thing.z + (pz * c - px * s) * thing.sx]); };
            if (cell.ground === "port" || cell.ground === "yard")
            {
                // the quay looks at the most water
                const open = DIRECTIONS.map((_, k) => step(cell, k)).filter(hex => { const other = cellAt(game, hex); return other && isWater(other) && !isHarbour(other); });
                const side = cell.ground === "port" ? open.sort((a, b) => distance(a, { q: 0, r: 0 }) - distance(b, { q: 0, r: 0 }) || Math.abs(a.q + a.r) - Math.abs(b.q + b.r))[0] : open.sort((a, b) => Math.hypot(...toWorld(a)) - Math.hypot(...toWorld(b)))[0] ?? step(cell, 5), [sx, sz] = toWorld(side), yaw = Math.atan2(sx - x, sz - z);
                const { model, smoke } = cell.ground === "port" ? library.port(seed, cell.place) : library.yard(seed), thing = add(new Thing(model));
                // set back, so a ship at the quay is on this tile and not on the next one
                const port = cell.ground === "port", back = port ? .55 : .2, quay = port ? .55 : .62;
                thing.at(x - Math.sin(yaw) * back, 0, z - Math.cos(yaw) * back).yaw = yaw;
                if (!port) thing.scale = .8;
                chimney(thing, [smoke]);
                this.berths.set(i, { x: x + Math.sin(yaw) * quay, z: z + Math.cos(yaw) * quay, yaw: yaw + Math.PI / 2 });
            }
            else if (cell.ground === "light")
            {
                const { model, lamp } = library.lighthouse(seed);
                add(new Thing(model));
                stage.lamps[cell.place] = { x: x + lamp[0], y: lamp[1], z: z + lamp[2], angle: cell.place * 1.3, colour: LAMP, power: .5 };
            }
            else if (cell.ground === "rock" && ports.every(port => distance(port, cell) > 1)) add(new Thing(library.skerry(i))).yaw = i;
        });
        // the mainland, further off than you can go
        for (let i = 0; i < 9; i++)
        {
            const a = i / 9 * Math.PI * 2 + .3, far = game.radius * 1.75 + 21 + (i * 7) % 5, thing = new Thing(library.mountain(i)).at(Math.sin(a) * far, -.3, Math.cos(a) * far);
            thing.yaw = a;
            thing.scale = 1.3;
            stage.things.push(thing);
        }
        this.ships = game.captains.map(() => new Ship(new Thing()));
        stage.things.push(...this.ships.map(({ thing }) => thing), this.kraken.thing, this.megalodon.thing);
        this.wildlife = new Wildlife(stage, this.animals, game, [...this.berths.values()]);
        view.reach = game.radius * 1.75;
        view.max = 22 + game.radius * 3.4;
        this.sync(game);
    }

    /** Everything where the game says it is, at once. */
    sync(game: Game) {
        this.game = game;
        const { stage } = this;
        game.cells.forEach((cell, i) => {
            const tile = stage.tiles[i];
            if (!this.spinning.has(i)) tile.turn = cell.tile && !cell.up ? 0 : 1;
            this.lay(i, cell.up ? cell.tile : null);
        });
        game.captains.forEach((captain, i) => {
            const ship = this.ships[i];
            this.repaint(i, captain);
            ship.place(this.berth(game, captain, i, ship.yaw));
            ship.sunk = 0;
        });
        for (const id of this.pirates.keys()) if (!game.pirates.some(pirate => pirate.id === id)) this.drop(id);
        for (const pirate of game.pirates) { const [x, z] = toWorld(pirate), ship = this.pirate(pirate.id); ship.place({ x, z, yaw: ship.yaw || pirate.id * 1.9 }); ship.sunk = 0; }
        for (const [beast, at] of [[this.kraken, game.kraken], [this.megalodon, game.megalodon]] as const) { beast.up = at ? 1 : 0; if (at) [beast.x, beast.z] = toWorld(at); }
        this.megalodon.held = false;
        this.kraken.rage = 0;
    }

    private repaint(i: number, captain: Captain) {
        const ship = this.ships[i], holes = Math.max(0, captain.hullMax - captain.hull);
        ship.thing.model = library.steamship(captain.colour, Math.min(2, holes), captain.loaded);
        ship.hurt = Math.min(2, holes) * (captain.hull === 1 ? 1 : .5);
    }

    /** Where a ship lies: at the quay, two of them one behind the other, or in the middle of its tile. */
    private berth(game: Game, captain: Captain, i: number, yaw: number): Spot {
        const [x, z] = toWorld(captain), spot = this.berths.get(indexOf(game, captain));
        if (!spot) return { x, z, yaw };
        const before = game.captains.filter((other, k) => k < i && other.q === captain.q && other.r === captain.r).length;
        return { x: spot.x + Math.sin(spot.yaw - Math.PI / 2) * before * .34, z: spot.z + Math.cos(spot.yaw - Math.PI / 2) * before * .34, yaw: spot.yaw };
    }

    private pirate(id: number) {
        let ship = this.pirates.get(id);
        if (!ship) { ship = new Ship(new Thing(library.pirateship()), true); this.pirates.set(id, ship); this.stage.things.push(ship.thing); }
        return ship;
    }
    private drop(id: number) {
        const ship = this.pirates.get(id);
        if (!ship) return;
        this.stage.things.splice(this.stage.things.indexOf(ship.thing), 1);
        this.pirates.delete(id);
    }

    /** What floats on a tile that's turned up. */
    private lay(i: number, find: Find | null) {
        if ((this.shown.get(i) ?? "open") === (find ?? "open")) return;
        const { stage } = this, old = this.finds.get(i), tile = stage.tiles[i];
        if (old) { stage.things.splice(stage.things.indexOf(old), 1); this.finds.delete(i); }
        if (!find || find === "open") { this.shown.delete(i); if (this.game?.cells[i].tile) tile.water = "open"; return; }
        this.shown.set(i, find);
        tile.water = WATER[find] ?? "open";
        const make: Partial<Record<Find, () => Thing>> = {
            shallows: () => new Thing(library.shoal(i)), bottle: () => new Thing(library.bottle()), chest: () => new Thing(library.chest()), wreck: () => new Thing(library.wreck()),
            castaway: () => new Thing(library.raft()), pirates: () => new Thing(library.pirateship()), megalodon: () => new Thing(this.animals.shark),
            kraken: () => new Thing().add(...[0, 1, 2].map(k => { const arm = new Thing(library.tentacle()).at(Math.sin(k * 2.1) * .3, -.25, Math.cos(k * 2.1) * .3); arm.yaw = k * 2.1; arm.scale = .8; return arm; })),
        };
        const thing = make[find]?.();
        if (!thing) return;
        thing.at(tile.x, 0, tile.z).yaw = i * 1.7;
        this.finds.set(i, thing);
        stage.things.push(thing);
    }

    // ------------------------------------------------------------------ every frame

    update(dt: number) {
        const { stage, game } = this;
        if (!game) return;
        for (const ship of [...this.ships, ...this.pirates.values()]) ship.update(stage, dt);
        this.kraken.update(stage);
        this.megalodon.update(stage);
        for (const [i, thing] of this.finds)
        {
            const { x, z } = stage.tiles[i], find = this.shown.get(i);
            if (find === "shallows") continue;
            if (find === "megalodon") { const a = stage.time * .8 + i; thing.bend("fish", .05, -stage.time * 7, 6); thing.at(x + Math.sin(a) * .4, stage.water(x, z) - .1, z + Math.cos(a) * .4).yaw = a + Math.PI / 2; }
            else stage.float(thing, x, z, .25, find === "kraken" ? .1 : 0);
            if (find === "kraken") thing.parts.forEach((arm, k) => arm.bend("tentacle", 2.2 + Math.sin(stage.time + k) * .6, stage.time * 1.4 + k * 2));
        }
        const pulse = .72 + .28 * Math.sin(stage.time * 4);
        stage.tiles.forEach((tile, i) => { const mark = this.marks.get(i); if (mark) { tile.glow[0] = mark[0]; tile.glow[1] = mark[1]; tile.glow[2] = mark[2]; } tile.glow[3] += ((mark ? mark[3] * pulse : 0) - tile.glow[3]) * Math.min(1, dt * 12); });
        for (const lamp of stage.lamps) if (lamp && !this.turningLamps.has(lamp)) lamp.angle += dt * .32;
        game.cells.forEach(({ ground, place }) => { const lamp = ground === "light" ? stage.lamps[place] : null; if (lamp && !this.turningLamps.has(lamp)) lamp.power += ((game.dark === place ? 0 : .5) - lamp.power) * Math.min(1, dt * 2); });
        // fog lies on its tile, chimneys smoke
        this.smoke += dt * 9;
        while (this.smoke > 1)
        {
            this.smoke--;
            const chimney = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
            if (chimney) stage.particles.emit({ at: chimney, velocity: [.08, .16, -.04], colour: [.5, .52, .54], alpha: .22, size: .03, grow: .07, life: 3, ease: .3 });
        }
        for (const [i, find] of this.shown) if (find === "fog" && Math.random() < dt * 5) { const { x, z } = stage.tiles[i], a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * .75; stage.particles.emit({ at: [x + Math.sin(a) * r, .12 + Math.random() * .22, z + Math.cos(a) * r], velocity: [.04, .01, .02], colour: [.78, .82, .84], alpha: .34, size: .34, grow: .05, life: 5, ease: 1.4 }); }
        this.wildlife?.update(dt, this.view.focus);
    }
    private readonly turningLamps = new Set<object>();

    // ------------------------------------------------------------------ moving

    /** Turns tiles over, one after the other. */
    async flip(before: Game, cells: number[], up: boolean, from: Hex, heard: () => void) {
        const { stage, clock } = this, sorted = [...cells].sort((a, b) => distance(before.cells[a], from) - distance(before.cells[b], from));
        await Promise.all(sorted.map(async (i, k) => {
            const tile = stage.tiles[i], { tile: find } = before.cells[i];
            this.spinning.add(i);
            await clock.wait(k * .09);
            heard();
            if (!up) this.lay(i, null);
            for (let p = 0; p < 7; p++) { const a = p / 7 * 6.28; stage.particles.emit({ at: [tile.x + Math.sin(a) * .6, .1, tile.z + Math.cos(a) * .6], velocity: [Math.sin(a) * .35, .22, Math.cos(a) * .35], colour: [.72, .78, .8], alpha: .4, size: .22, grow: .35, life: 1.3, drag: 1 }); }
            if (up && find) tile.water = WATER[find] ?? "open";
            await clock.run(.75, t => { tile.turn = up ? smooth(t) : 1 - smooth(t); });
            this.spinning.delete(i);
            if (!up || !find) return;
            this.lay(i, find);
            const thing = this.finds.get(i);
            if (thing && find !== "kraken") void clock.run(.45, t => { thing.scale = smooth(t) * (1 + .25 * Math.sin(t * Math.PI)); });
        }));
    }

    /** The lamp swings round to where it shines. `null`: all the way round. */
    async shine(place: number, angle: number | null) {
        const lamp = this.stage.lamps[place];
        if (!lamp) return;
        this.turningLamps.add(lamp);
        const from = lamp.angle, to = angle === null ? from + Math.PI * 2 : turnTo(from, angle);
        await this.clock.run(angle === null ? 1.3 : .8, t => { lamp.angle = mix(from, to, smooth(t)); lamp.power = mix(.5, 1.7, smooth(Math.min(1, t * 2))); });
        void this.clock.wait(1.6).then(() => this.turningLamps.delete(lamp));
    }

    async sail(game: Game, i: number, to: Hex, how: "sail" | "back" | "tow") {
        const ship = this.ships[i], from = { x: ship.x, z: ship.z, yaw: ship.yaw }, there = this.berth(game, { ...game.captains[i], ...to }, i, NaN), far = Math.hypot(there.x - from.x, there.z - from.z);
        if (far < .02) return;
        const course = Math.atan2(there.x - from.x, there.z - from.z) + (how === "back" ? Math.PI : 0), heading = turnTo(from.yaw, course), quay = Number.isNaN(there.yaw) ? null : [there.yaw, there.yaw + Math.PI].map(yaw => turnTo(heading, yaw)).sort((a, b) => Math.abs(a - heading) - Math.abs(b - heading))[0];
        await this.clock.run(Math.min(2.6, .55 + far * .32), t => {
            const s = smooth(t);
            ship.x = mix(from.x, there.x, s);
            ship.z = mix(from.z, there.z, s);
            ship.yaw = mix(from.yaw, heading, smooth(Math.min(1, t * 2.4)));
            if (quay !== null && t > .7) ship.yaw = mix(heading, quay, smooth((t - .7) / .3));
            ship.moving = Math.sin(t * Math.PI);
        });
        ship.moving = 0;
    }

    /** Up out of the water, or down and gone. */
    async rise(which: "kraken" | "megalodon", up: boolean, at?: Hex) {
        const beast = this[which], from = beast.up;
        if (at) [beast.x, beast.z] = toWorld(at);
        this.splash(beast.x, beast.z, 26);
        await this.clock.run(up ? 1.5 : 1, t => { beast.up = mix(from, up ? 1 : 0, smooth(t)); });
    }

    async swim(which: "kraken" | "megalodon", to: Hex, dive: boolean) {
        const beast = this[which], [x, z] = toWorld(to), from = { x: beast.x, z: beast.z };
        if (dive) { await this.rise(which, false); return this.rise(which, true, to); }
        await this.clock.run(1, t => { beast.x = mix(from.x, x, smooth(t)); beast.z = mix(from.z, z, smooth(t)); beast.up = 1 - .5 * Math.sin(t * Math.PI); });
    }

    async attack(which: "kraken" | "megalodon", i: number, hit: () => void) {
        const { clock, megalodon, kraken } = this, ship = this.ships[i];
        if (which === "kraken")
        {
            const { x, z } = kraken, near = Math.hypot(ship.x - x, ship.z - z);
            await clock.run(.9, t => { kraken.rage = smooth(t); if (near > .8) { kraken.x = mix(x, ship.x, smooth(t) * .45); kraken.z = mix(z, ship.z, smooth(t) * .45); } });
            hit();
            this.splash(ship.x, ship.z, 40);
            await clock.run(1.1, t => { ship.sunk = Math.sin(t * Math.PI) * .28; });
            void clock.run(1, t => { kraken.rage = 1 - smooth(t); kraken.x = mix(kraken.x, x, t); kraken.z = mix(kraken.z, z, t); });
            return;
        }
        const { thing } = megalodon, away = Math.atan2(ship.x - megalodon.x, ship.z - megalodon.z) || 1.2, start = [ship.x - Math.sin(away) * 2.1, ship.z - Math.cos(away) * 2.1], end = [ship.x + Math.sin(away) * 1.7, ship.z + Math.cos(away) * 1.7];
        megalodon.up = 1;
        megalodon.held = true;
        let struck = false;
        thing.yaw = away;
        thing.roll = 0;
        await clock.run(1.7, t => {
            const s = t < .35 ? t * .8 : mix(.28, 1, (t - .35) / .65), leap = Math.max(0, Math.sin((t - .3) / .7 * Math.PI));
            thing.at(mix(start[0], end[0], s), -.42 + leap * 1.15, mix(start[1], end[1], s));
            thing.pitch = t > .3 ? -Math.cos((t - .3) / .7 * Math.PI) * .75 : 0;
            if (t > .52 && !struck) { struck = true; hit(); this.splash(ship.x, ship.z, 46); }
            ship.sunk = t > .52 ? Math.sin((t - .52) / .48 * Math.PI) * .3 : 0;
        });
        this.splash(end[0], end[1], 30);
        await clock.run(.6, t => { megalodon.up = 1 - t; });
        megalodon.held = false;
        void clock.run(1, t => { megalodon.up = t; });
    }

    async shoot(from: { x: number; z: number }, to: { x: number; z: number }, hit: boolean) {
        const { stage, clock } = this, ball = new Thing(library.cannonball()), side = hit ? 0 : .7, yaw = Math.atan2(to.x - from.x, to.z - from.z);
        for (let i = 0; i < 16; i++) stage.particles.emit({ at: [from.x + Math.sin(yaw) * .3, .32, from.z + Math.cos(yaw) * .3], velocity: [Math.sin(yaw) * (1 + Math.random()) + Math.random() - .5, .3 * Math.random(), Math.cos(yaw) * (1 + Math.random()) + Math.random() - .5], colour: [.72, .72, .7], alpha: .55, size: .1, grow: .4, life: 1.5, drag: 2.4 });
        stage.particles.emit({ kind: "glow", at: [from.x + Math.sin(yaw) * .35, .34, from.z + Math.cos(yaw) * .35], colour: WARM, size: .5, life: .22 });
        ball.scale = 1.6;
        stage.things.push(ball);
        const end = [to.x + Math.cos(yaw) * side, to.z - Math.sin(yaw) * side];
        await clock.run(.65, t => { ball.at(mix(from.x, end[0], t), .35 + Math.sin(t * Math.PI) * 1.1, mix(from.z, end[1], t)); });
        stage.things.splice(stage.things.indexOf(ball), 1);
        if (hit) for (let i = 0; i < 26; i++) stage.particles.emit({ kind: i % 2 ? "glow" : "puff", at: [end[0], .3, end[1]], velocity: [Math.random() * 1.6 - .8, Math.random() * 1.5, Math.random() * 1.6 - .8], colour: i % 2 ? WARM : [.16, .16, .17], alpha: .75, size: .12, grow: .3, life: .5 + Math.random(), drag: 1.5 });
        else this.splash(end[0], end[1], 18);
    }

    async founder(ship: Ship) { await this.clock.run(2.4, t => { ship.sunk = t * t; }); }
    async sinkPirate(id: number) { const ship = this.pirates.get(id); if (ship) { await this.founder(ship); this.drop(id); } }

    /** Pirates come out of the mist, up to a ship. */
    async approach(id: number, i: number, at: Hex) {
        if (id < 0) return this.clock.wait(.6);
        const [x, z] = toWorld(at), ship = this.pirate(id), own = this.ships[i], from = { x: ship.x || x * 1.12, z: ship.z || z * 1.12 };
        await this.clock.run(1.2, t => { const s = smooth(t); ship.x = mix(from.x, x, s); ship.z = mix(from.z, z, s); ship.yaw = turnTo(ship.yaw, Math.atan2(own.x - ship.x, own.z - ship.z) + Math.PI / 2 * s); ship.moving = 1 - t; });
        ship.moving = 0;
    }

    async prowl(id: number, to: Hex, dive: boolean) {
        const ship = this.pirates.get(id), [x, z] = toWorld(to);
        if (!ship) return;
        const from = { x: ship.x, z: ship.z }, course = turnTo(ship.yaw, Math.atan2(x - from.x, z - from.z)), yaw = ship.yaw;
        if (dive)
        {
            // off into a bank of fog, and out of another one
            const fog = () => { for (let i = 0; i < 18; i++) this.stage.particles.emit({ at: [ship.x + Math.random() - .5, .15 + Math.random() * .7, ship.z + Math.random() - .5], colour: [.72, .77, .8], alpha: .5, size: .45, grow: .2, life: 1.8, ease: .3 }); };
            fog();
            await this.clock.wait(.5);
            ship.place({ x, z, yaw: course });
            fog();
            return;
        }
        await this.clock.run(1.1, t => { const s = smooth(t); ship.x = mix(from.x, x, s); ship.z = mix(from.z, z, s); ship.yaw = mix(yaw, course, Math.min(1, s * 2)); ship.moving = Math.sin(t * Math.PI); });
        ship.moving = 0;
    }

    /** Someone in the water. `end` shark: they don't come back. */
    async swimmer(i: number, end: "saved" | "shark") {
        const { stage, clock } = this, ship = this.ships[i], sailor = new Thing(library.sailor()), x = ship.x + Math.cos(ship.yaw) * .55, z = ship.z - Math.sin(ship.yaw) * .55;
        sailor.scale = 1.5;
        stage.things.push(sailor);
        this.splash(x, z, 10);
        const bob = (px: number, pz: number, down = 0) => { sailor.at(px, stage.water(px, pz) - .07 - down, pz); sailor.roll = Math.sin(stage.time * 9) * .3; };
        if (end === "saved") { await clock.run(1.6, t => bob(mix(x, ship.x, t * .7), mix(z, ship.z, t * .7))); }
        else
        {
            const shark = new Thing(this.animals.shark), a = ship.yaw + 1.2;
            stage.things.push(shark);
            await clock.run(1.9, t => {
                bob(x, z, t > .82 ? (t - .82) * 4 : 0);
                const far = (1 - t) * 3 - .25;
                shark.at(x + Math.sin(a) * far, -.1 + (t > .75 ? Math.sin((t - .75) * 4 * Math.PI) * .22 : 0), z + Math.cos(a) * far).yaw = a + Math.PI;
                shark.pitch = t > .75 ? -.5 + (t - .75) * 4 : 0;
                shark.bend("fish", .07, -stage.time * 12, 6);
            });
            this.splash(x, z, 24);
            stage.things.splice(stage.things.indexOf(shark), 1);
        }
        stage.things.splice(stage.things.indexOf(sailor), 1);
    }

    /** Small lights that rise: something good. */
    sparkle(x: number, z: number, colour: [number, number, number] = LAMP) { for (let i = 0; i < 22; i++) this.stage.particles.emit({ kind: "glow", at: [x + Math.random() * .7 - .35, .2, z + Math.random() * .7 - .35], velocity: [0, .5 + Math.random() * .6, 0], colour, alpha: .9, size: .06, life: 1 + Math.random() * .6, drag: .6 }); }

    splash(x: number, z: number, much: number) {
        const { particles } = this.stage;
        for (let i = 0; i < much; i++) { const a = Math.random() * 6.28, r = Math.random() * .4; particles.emit({ at: [x + Math.sin(a) * r, .1, z + Math.cos(a) * r], velocity: [Math.sin(a) * .7, 1 + Math.random() * 1.6, Math.cos(a) * .7], colour: [.8, .87, .9], alpha: .55, size: .07 + Math.random() * .07, grow: .12, life: .9, gravity: 3.6 }); }
        for (let i = 0; i < 3; i++) particles.emit({ kind: "ring", at: [x, .1, z], colour: [.85, .9, .92], alpha: .5, size: .2 + i * .2, grow: .9, life: 1.4 });
    }

    port(place: number) { return toWorld(placeOf(this.game!, "port", place)); }
}
