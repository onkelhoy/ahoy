import { BUOY_LAMP, library, type Animals } from "@ahoy/models";
import { placeOf, toWorld, type Game } from "@ahoy/rules";
import { Thing, type Stage } from "@ahoy/stage";

type Gull = { thing: Thing; left: Thing; right: Thing; x: number; z: number; r: number; y: number; at: number; speed: number };
type Leap = { thing: Thing; x: number; z: number; yaw: number; wait: number; at: number; long: number; high: number; kind: "dolphin" | "whale" };
export type Heard = (name: string, at: { x: number; y: number; z: number }, volume?: number) => void;

/** Everything alive that has no part in the game, and the buoys. */
export class Wildlife {
    /** told what makes a noise */
    heard: Heard = () => undefined;
    private readonly gulls: Gull[] = [];
    private readonly leaps: Leap[] = [];
    private readonly buoys: { thing: Thing; x: number; z: number; ring: number }[] = [];
    private readonly sharks: { thing: Thing; x: number; z: number; r: number; at: number }[] = [];
    private readonly edge: number;
    private cry = 4;

    constructor(private readonly stage: Stage, animals: Animals, game: Game, harbours: { x: number; z: number; yaw: number }[]) {
        const add = (thing: Thing) => { stage.things.push(thing); return thing; };
        this.edge = game.radius * 1.62;
        harbours.forEach(({ x, z }, i) => {
            for (let k = 0; k < (i < 6 ? 2 : 1); k++)
            {
                const left = new Thing(library.gullWing()), right = new Thing(library.gullWing());
                right.sx = -1;
                this.gulls.push({ thing: add(new Thing(library.gullBody()).add(left, right)), left, right, x, z, r: .8 + ((i * 7 + k * 3) % 5) * .22, y: 1.25 + ((i + k * 2) % 4) * .28, at: i * 2 + k * 3, speed: (.5 + (i % 3) * .12) * (k ? -1 : 1) });
            }
        });
        // a bell buoy off every port, on a corner between the tiles
        for (let i = 0; i < 6; i++) { const [x, z] = toWorld(placeOf(game, "port", i)), far = Math.hypot(x, z) || 1, out = (far - 1.732) / far; this.buoys.push({ thing: add(new Thing(library.buoy())), x: x * out + z / far, z: z * out - x / far, ring: i * 1.7 + 2 }); }
        for (const [kind, count] of [["dolphin", 3], ["whale", 1]] as const) for (let i = 0; i < count; i++) this.leaps.push({ thing: add(new Thing(animals[kind])), x: 0, z: 0, yaw: 0, wait: kind === "whale" ? 9 : 5 + i * .35, at: -1, long: kind === "whale" ? 7 : 1.5, high: kind === "whale" ? .12 : .55, kind });
        for (let i = 0; i < 2; i++) this.sharks.push({ thing: add(new Thing(animals.shark)), x: Math.sin((i * 3 + 1) * Math.PI / 3) * (this.edge + 1.5), z: Math.cos((i * 3 + 1) * Math.PI / 3) * (this.edge + 1.5), r: .9 + i * .4, at: i * 3 });
    }

    update(dt: number, focus: { x: number; z: number }) {
        const { stage } = this, { time, now } = stage;
        for (const gull of this.gulls)
        {
            gull.at += dt * gull.speed;
            const { thing, at, r, speed } = gull, flap = Math.sin(time * 9 + at * 5) * (Math.sin(time * .7 + at) > 0 ? .55 : .08);
            thing.at(gull.x + Math.sin(at) * r, gull.y + Math.sin(at * 2.3) * .16 - now.storm * .3, gull.z + Math.cos(at) * r);
            thing.yaw = at + Math.PI / 2 * Math.sign(speed);
            thing.roll = -.3 * Math.sign(speed);
            gull.left.roll = flap;
            gull.right.roll = -flap;
        }
        this.cry -= dt;
        if (this.cry < 0 && this.gulls.length)
        {
            const { thing: { x, y, z } } = this.gulls.reduce((a, b) => Math.hypot(a.thing.x - focus.x, a.thing.z - focus.z) < Math.hypot(b.thing.x - focus.x, b.thing.z - focus.z) ? a : b);
            this.heard(`gull-${1 + Math.floor(Math.random() * 3)}`, { x, y, z }, .5);
            this.cry = 5 + Math.random() * 11;
        }
        for (const buoy of this.buoys)
        {
            stage.float(buoy.thing, buoy.x, buoy.z, .3, .03);
            buoy.thing.pitch *= 2.2;
            buoy.thing.roll *= 2.2;
            buoy.ring -= dt * (1 + now.storm * 1.5);
            if (buoy.ring < 0) { buoy.ring = 6 + Math.random() * 4; this.heard("bell", { x: buoy.x, y: .5, z: buoy.z }, .4); stage.particles.emit({ kind: "glow", at: buoy.thing.point(...BUOY_LAMP as [number, number, number]), colour: [1, .3, .2], alpha: .9, size: .28, life: .9 }); }
        }
        for (const shark of this.sharks)
        {
            shark.at += dt * .5;
            shark.thing.bend("fish", .05, -time * 7, 6);
            const x = shark.x + Math.sin(shark.at) * shark.r, z = shark.z + Math.cos(shark.at) * shark.r;
            shark.thing.at(x, stage.water(x, z) - .1, z).yaw = shark.at + Math.PI / 2;
        }
        for (const leap of this.leaps) this.leap(leap, dt);
    }

    private leap(leap: Leap, dt: number) {
        const { stage } = this, { thing, kind } = leap, whale = kind === "whale";
        if (leap.at < 0)
        {
            thing.visible = false;
            leap.wait -= dt;
            if (leap.wait > 0) return;
            const lead = this.leaps[0], along = kind === "dolphin" && leap !== lead && lead.at >= 0;
            // outside the board, in the open sea between two coasts
            const a = along ? 0 : Math.floor(Math.random() * 6) * Math.PI / 3 + Math.random() * .2 - .1, far = this.edge + (whale ? 2.5 : 1);
            leap.x = along ? lead.x + Math.random() * .8 : Math.sin(a) * far;
            leap.z = along ? lead.z + Math.random() * .8 : Math.cos(a) * far;
            leap.yaw = along ? lead.yaw : a + Math.PI / 2;
            leap.at = 0;
            if (!whale) this.ring(leap.x, leap.z);
            if (whale) this.heard("whale", { x: leap.x, y: 0, z: leap.z }, .6);
        }
        const before = leap.at;
        leap.at += dt / leap.long;
        const t = leap.at, move = (t - .5) * (whale ? 3 : 1.5);
        thing.visible = true;
        thing.bend("whale", whale ? .1 : .04, -stage.time * (whale ? 2 : 8), whale ? 1.6 : 6);
        thing.at(leap.x + Math.sin(leap.yaw) * move, whale ? -.62 + Math.sin(t * Math.PI) * .66 : -.3 + Math.sin(t * Math.PI) * (.3 + leap.high), leap.z + Math.cos(leap.yaw) * move).yaw = leap.yaw;
        thing.pitch = whale ? -Math.cos(t * Math.PI) * .12 : -Math.cos(t * Math.PI) * .85;
        if (whale && before < .45 && t >= .45)
        {
            for (let i = 0; i < 26; i++) stage.particles.emit({ at: [thing.x + Math.sin(leap.yaw) * .9, .25, thing.z + Math.cos(leap.yaw) * .9], velocity: [Math.random() * .3 - .15, 1.2 + Math.random() * .9, Math.random() * .3 - .15], colour: [.82, .87, .9], alpha: .4, size: .08, grow: .28, life: 1.5, gravity: 1.4 });
            this.heard("blow", { x: thing.x, y: 0, z: thing.z }, .7);
        }
        if (t < 1) return;
        if (!whale) { this.ring(thing.x, thing.z); this.heard("plop", { x: thing.x, y: 0, z: thing.z }, .5); }
        leap.at = -1;
        leap.wait = whale ? 24 + Math.random() * 30 : leap === this.leaps[0] ? 7 + Math.random() * 12 : this.leaps[0].wait + .3 + Math.random() * .5;
    }

    private ring(x: number, z: number) { for (let i = 0; i < 2; i++) this.stage.particles.emit({ kind: "ring", at: [x, .06, z], colour: [.85, .9, .92], alpha: .4, size: .1 + i * .12, grow: .5, life: 1.2 }); }
}
