import { cellAt, current, distance, PORTS, step, toWorld, YARD_NAMES, type Beam, type Game, type Happening, type Hex, type Weather } from "@ahoy/rules";
import type { Song, Sound } from "@ahoy/sound";
import { ORDERS } from "@ahoy/order-card";
import type { BoardView, Mood, Stage } from "@ahoy/stage";

import type { Clock } from "./clock";
import type { World } from "./world";

const MOODS: Record<Weather, Mood> = { calm: { mist: .34, rain: 0, storm: 0, dusk: .15 }, mist: { mist: .8, rain: 0, storm: 0, dusk: .3 }, rain: { mist: .5, rain: .75, storm: .25, dusk: .4 }, storm: { mist: .5, rain: 1, storm: 1, dusk: .75 } };
const WEATHER: Record<Weather, string> = { calm: "The sky clears", mist: "Mist rolls in", rain: "Rain", storm: "Storm. Hold on to something." };
export type Tone = "" | "good" | "bad";
export type Told = { say(text: string, tone?: Tone): void; roll(die: number, beam?: Beam): Promise<void>; explain(icon: "kraken" | "chum" | "pirates" | "aground", title: string, text: string): Promise<void> };
/** Told whoever it happens to. The rest is only told when it's about you. */
const LOUD = new Set<Happening["type"]>(["lit", "loaded", "home", "weather", "sunk", "surfaced", "wrecked"]);

/** Shows what happened, one thing after the other. */
export class Director {
    /** whose eyes these are, -1 for nobody's */
    me = -1;
    private readonly heardLast = new Map<string, number>();

    constructor(private readonly world: World, private readonly stage: Stage, private readonly view: BoardView, private readonly clock: Clock, private readonly sound: Sound, private readonly told: Told) { }

    private name(game: Game, i: number) { return i === this.me ? "You" : game.captains[i].name; }
    /** "You lose" or "Ingrid loses". */
    private does(game: Game, i: number, mine: string, theirs: string) { return `${this.name(game, i)} ${i === this.me ? mine : theirs}`; }
    private hear(name: string, hex?: Hex | null, volume = 1, rate = 1) {
        const at = hex ? toWorld(hex) : null;
        this.sound.play(name, { volume, rate, at: at ? { x: at[0], y: .3, z: at[1] } : undefined });
    }
    private hearOnce(name: string, hex: Hex, gap: number, volume = 1) {
        const now = performance.now();
        if (now - (this.heardLast.get(name) ?? 0) < gap) return;
        this.heardLast.set(name, now);
        this.hear(name, hex, volume, .92 + Math.random() * .16);
    }

    /** There, unless you're looking round yourself. */
    look(hex: Hex, near = false, far?: number) {
        if (this.view.idle < 3.5 || this.view.holding) return;
        const [x, z] = toWorld(hex), tall = innerHeight > innerWidth ? 1.45 : 1;
        this.view.look({ x, z: z + .6, far: (far ?? (near ? 10 : 14.5)) * tall, pace: 2.4 });
    }

    weather(weather: Weather) { Object.assign(this.stage.mood, MOODS[weather]); }

    /** The song that fits. */
    song(game: Game): Song {
        const own = game.captains[this.me] ?? current(game);
        if (game.winners) return "home";
        if (game.asks[0]?.kind === "pirates") return "pirates";
        const near = (hex: Hex | null) => !!hex && distance(hex, own) <= 2;
        return near(game.kraken) ? "kraken" : near(game.megalodon) ? "megalodon" : game.pirates.some(near) ? "pirates" : "sea";
    }

    async play(before: Game, after: Game, out: Happening[]) {
        const own = after.captains[this.me], sea = out.some(({ type }) => type === "round");
        let told = false;
        for (const [i, happening] of out.entries())
        {
            // far off, nobody has to wait for it
            if (own && (happening.type === "swam" || happening.type === "prowled") && distance(happening.to, own) > 5) { void this.show(happening, before, after); continue; }
            if (sea && !told && own && (happening.type === "attack" || happening.type === "swam" || happening.type === "pirates")) { told = true; this.told.say("The round is over, now the sea moves"); await this.clock.wait(.9); }
            await this.show(happening, before, after);
            await this.why(out, i, before);
        }
    }

    /** After a blow to your own ship: what it was, why, and what it cost. */
    private async why(out: Happening[], i: number, before: Game) {
        const { me } = this, event = out[i], cost = (from: number) => {
            const lines: string[] = [];
            for (const next of out.slice(from))
            {
                if (!("captain" in next) || next.captain !== me) continue;
                if (next.type === "hull" && next.change < 0) lines.push(`A hole in the hull, ${next.hull} left.`);
                if (next.type === "crew" && next.change < 0) lines.push("One of your crew is gone.");
                if (next.type === "coins" && next.change < 0) lines.push(`${-next.change} coins lost.`);
                if (next.type === "wrecked") lines.push("She sank. You're towed to the nearest shipyard and sit out a turn.");
            }
            return lines.join("\n") || "You got away with it, this time.";
        };
        if (!("captain" in event) || event.captain !== me) return;
        // once everything of it was seen
        const last = !out.slice(i + 1).some(next => "captain" in next && next.captain === me && ["hull", "crew", "coins", "wrecked", "sailed"].includes(next.type));
        if (!last) return;
        const from = out.findIndex(other => (other.type === "attack" || other.type === "boarded") && other.captain === me), blow = out[from];
        if (!blow) return;
        if (blow.type === "boarded") return this.told.explain("pirates", "The pirates came aboard", `You didn't get away.\n${cost(from)}`);
        if (blow.type !== "attack") return;
        const kraken = blow.monster === "kraken", tile = out.some(other => other.type === "found" && other.captain === me && other.what === blow.monster);
        const reason = tile ? "You sailed onto a dark tile, and it was waiting under it. Light shows you what's there first." : kraken ? "You were beside it when the round ended." : "It was beside you when the round ended.";
        return this.told.explain(kraken ? "kraken" : "chum", kraken ? "The kraken got hold of you" : "The megalodon bit you", `${reason}\n${cost(from)}`);
    }

    private heardBy(event: Happening) {
        const mine = "captain" in event && event.captain === this.me;
        return { say: (text: string, tone?: Tone) => { if (mine || LOUD.has(event.type)) this.told.say(text, tone); }, roll: this.told.roll };
    }

    private async show(event: Happening, before: Game, game: Game): Promise<unknown> {
        const { world, clock } = this, told = this.heardBy(event);
        switch (event.type)
        {
            case "turn": {
                const captain = game.captains[event.captain];
                this.look(captain);
                if (event.captain === this.me) { this.hear("turn", null, .5); told.say("Your turn", "good"); }
                return clock.wait(.35);
            }
            case "round": return;
            case "rolled": {
                this.hear("die", null, .6);
                await told.roll(event.die, event.beam);
                if (event.captain === this.me && event.steps) { const more = event.steps - event.die; told.say(`${event.die} on the die${more > 0 ? `, and ${more} extra` : ""}: ${event.steps} ${event.steps === 1 ? "step" : "steps"}`); }
                return clock.wait(event.captain === this.me ? .1 : .4);
            }
            case "lit": {
                const tower = game.cells.find(({ ground, place }) => ground === "light" && place === event.at)!, round = event.beam === "dark";
                this.look(tower);
                this.hear("lamp", tower, .8);
                if (event.up) { const [x, z] = toWorld(tower), aim = event.cells.map(i => toWorld(game.cells[i])).reduce(([a, b], [c, d]) => [a + c - x, b + d - z], [0, 0]); await world.shine(event.at, round ? null : event.beam === "line" || event.beam === "both" ? angleOf(tower, step(tower, event.direction)) : Math.atan2(aim[0], aim[1])); }
                else told.say("A light goes out", "bad");
                await world.flip(before, event.cells, event.up, tower, () => this.hearOnce("flip", tower, 60, .5));
                return clock.wait(.3);
            }
            case "turned": {
                const first = game.cells[event.cells[0]];
                return world.flip(before, event.cells, event.up, current(before), () => this.hearOnce("flip", first, 60, .5));
            }
            case "sailed": {
                const { captain, how, to } = event;
                this.look(to, captain === this.me);
                if (how === "tow") told.say(`${this.name(game, captain)} ${captain === this.me ? "are" : "is"} towed in, to a shipyard, with half the coins`, "bad");
                if (cellAt(before, event.from)?.ground === "port" || cellAt(before, event.from)?.ground === "yard") this.hear(`horn-${game.captains[captain].colour}`, event.from, .75);
                return world.sail(game, captain, to, how);
            }
            case "found": return this.found(event, game);
            case "aground": {
                const mine = event.captain === this.me;
                if (mine) { this.hear("die", null, .6); await told.roll(event.roll); }
                this.hear("groan", game.captains[event.captain], .8);
                // with a second throw in hand the question comes back, with the die
                if (mine && game.asks[0]?.kind !== "aground") return this.told.explain("aground", `You rolled ${event.roll}`, ["", "She slides off, back where you came from. No more steps this turn.", "Stuck fast. You can't sail next turn, but you still roll the light and may give an order.", "A hole in the hull. Next turn you sail on. Mend it at a shipyard or with a patch before you come home."][event.roll]);
                told.say(event.roll === 1 ? "Aground, and she slides back" : event.roll === 2 ? "Aground, and stuck fast" : "Over the rocks, with a hole in her", event.roll === 1 ? "" : "bad");
                return clock.wait(.9);
            }
            case "stuck": told.say(this.does(game, event.captain, "sit this one out", "sits this one out"), "bad"); return clock.wait(.6);
            case "hull": {
                const at = game.captains[event.captain], ship = world.ships[event.captain];
                if (event.change < 0) { this.hear("crash", at, .8); world.splash(ship.x, ship.z, 22); ship.hurt = Math.min(2, ship.hurt + 1); told.say(event.hull ? `${event.captain === this.me ? "Your" : `${at.name}'s`} hull is down to ${event.hull}` : "She's going down", "bad"); }
                else { this.hear("hammer", at, .6); world.sparkle(ship.x, ship.z, [.6, .9, .75]); }
                return clock.wait(.6);
            }
            case "crew": {
                const { captain, how, change } = event, at = game.captains[captain];
                if (how === "rescued") { told.say("Pulled out, cold and swearing", "good"); return world.swimmer(captain, "saved"); }
                if (change > 0) { this.hear("ship-bell", at, .5); return clock.wait(.2); }
                this.hear("shout", at, .7);
                if (how === "pirates") { told.say(`The pirates take one of ${captain === this.me ? "your" : `${at.name}'s`} crew`, "bad"); return clock.wait(.9); }
                told.say(how === "storm" ? "The sharks were quicker" : "One of the crew is gone", "bad");
                await Promise.all([world.swimmer(captain, "shark"), clock.wait(1.6).then(() => this.hear("bite", at, .9))]);
                return;
            }
            case "coins": {
                if (event.change < 0) { this.hear("bad", null, event.captain === this.me ? .4 : .15); return; }
                const ship = world.ships[event.captain];
                this.hear("coins", null, event.captain === this.me ? .7 : .25);
                world.sparkle(ship.x, ship.z);
                told.say(`${this.does(game, event.captain, "get", "gets")} ${event.change} coins`, event.captain === this.me ? "good" : "");
                return clock.wait(.5);
            }
            case "overboard": this.hear("splash", game.captains[event.captain], .8); this.hear("shout", game.captains[event.captain], .8); told.say("Man overboard!", "bad"); return clock.wait(.7);
            case "surfaced": {
                this.look(event.at, true);
                this.hear(event.monster === "kraken" ? "roar" : "growl", event.at);
                this.hear("splash", event.at);
                told.say(event.monster === "kraken" ? "The kraken surfaces" : "Something large, with a fin", "bad");
                void this.sound.music(event.monster, .8);
                await world.rise(event.monster, true, event.at);
                return clock.wait(.5);
            }
            case "swam": {
                if (event.dive) { this.hear("splash", event.from, .6); }
                return world.swim(event.monster, event.to, event.dive);
            }
            case "attack": {
                const at = game.captains[event.captain];
                this.look(at, true, 8.5);
                void this.sound.music(event.monster, .6);
                told.say(event.monster === "kraken" ? `It has hold of ${event.captain === this.me ? "your ship" : `${at.name}'s ship`}` : "It comes up from below", "bad");
                return world.attack(event.monster, event.captain, () => { this.hear(event.monster === "kraken" ? "roar" : "bite", at); this.hear("crash", at, .8); });
            }
            case "pirates": {
                this.look(event.at, true);
                this.hear("ship-bell", event.at, .8, .7);
                void this.sound.music("pirates", .8);
                told.say(event.pirate < 0 ? "Pirates, waiting on the quay" : "Black sails", "bad");
                return world.approach(event.pirate, event.captain, event.at);
            }
            case "prowled": return world.prowl(event.pirate, event.to, event.dive);
            case "fired": {
                const from = world.ships[event.captain], target = world.pirates.get(event.pirate), [x, z] = toWorld(event.at);
                this.hear("cannon", game.captains[event.captain]);
                await world.shoot(from, target ?? { x, z }, event.hit);
                this.hear(event.hit ? "crash" : "splash", event.at);
                told.say(event.hit ? "A hit!" : "Missed", event.hit ? "good" : "bad");
                return clock.wait(.3);
            }
            case "sunk": this.hear("groan", event.at, .8, .8); told.say("The pirates go down", "good"); return world.sinkPirate(event.pirate);
            case "boarded": this.hear("bad"); told.say(`They board ${event.captain === this.me ? "your ship" : `${game.captains[event.captain].name}'s ship`}`, "bad"); return clock.wait(.8);
            case "escaped": this.hear("good", null, .5); told.say(this.does(game, event.captain, "get away", "gets away"), event.captain === this.me ? "good" : ""); return clock.wait(.4);
            case "wrecked": this.hear("groan", game.captains[event.captain]); return world.founder(world.ships[event.captain]).then(() => { world.ships[event.captain].sunk = 0; });
            case "docked": this.hear("ship-bell", game.captains[event.captain], .6); told.say(`${this.name(game, event.captain)} ${event.captain === this.me ? "dock" : "docks"} at ${(event.ground === "port" ? PORTS : YARD_NAMES)[event.place]}`); return clock.wait(.4);
            case "loaded": {
                const captain = game.captains[event.captain], ship = world.ships[event.captain];
                this.hear(`horn-${captain.colour}`, captain, 1);
                world.sparkle(ship.x, ship.z);
                told.say(event.captain === this.me ? `Cargo aboard. Home to ${PORTS[captain.home]}!` : `${captain.name} has cargo, and turns for home`, event.captain === this.me ? "good" : "bad");
                return clock.wait(.8);
            }
            case "leaking": if (event.captain === this.me) told.say("Home, but she leaks. Mend her at a shipyard or with a patch.", "bad"); return clock.wait(.6);
            case "home": {
                const captain = game.captains[event.captain], ship = world.ships[event.captain];
                this.look(captain, true);
                this.hear(`horn-${captain.colour}`, captain, 1);
                for (let i = 0; i < 4; i++) { world.sparkle(ship.x, ship.z); await clock.wait(.35); }
                told.say(`${this.name(game, event.captain)} ${event.captain === this.me ? "are" : "is"} home. This is the last round.`, "good");
                return clock.wait(1);
            }
            case "bought": this.hear("coins", null, .5); return clock.wait(.2);
            case "mended": this.hear("hammer", game.captains[event.captain], .7); told.say(this.does(game, event.captain, "stay in and mend", "stays in to mend")); return clock.wait(.4);
            case "ordered": this.hear("good", null, .35); told.say(`${this.name(game, event.captain)}: ${ORDERS[event.order].name}`); return clock.wait(.5);
            case "moved": this.look(event.to); this.hear("flip", event.to, .6); return clock.wait(.5);
            case "weather": this.weather(event.weather); told.say(WEATHER[event.weather]); if (event.weather === "storm") this.hear("thunder", null, .7); return clock.wait(.5);
            case "over": return clock.wait(.8);
        }
    }

    private async found({ what, captain, amount, at }: Extract<Happening, { type: "found" }>, game: Game) {
        const { clock, world } = this, told = this.heardBy({ type: "found", what, captain, amount, at }), mine = captain === this.me, [x, z] = toWorld(at);
        switch (what)
        {
            case "wind": this.hear("good", null, mine ? .35 : .1); told.say("A fair wind, one more step"); return clock.wait(.2);
            case "shallows": told.say("Shallows!", "bad"); this.hear("groan", at, .6); return clock.wait(.4);
            case "fog": if (!game.turn.lantern) told.say("Fog. Not a yard further."); this.hear("fog-horn", at, .5); return clock.wait(.4);
            case "bottle": told.say(mine ? "A bottle, with one more order in it" : "A bottle"); world.sparkle(x, z); this.hear("good", null, .4); return clock.wait(.5);
            case "chest": told.say("A chest: two orders and coins!", "good"); this.hear("coins", at); return clock.wait(.4);
            case "wreck": told.say("A wreck, and something of use in it"); this.hear("creak", at, .7); return clock.wait(.5);
            case "castaway": told.say("Someone on a raft, waving", "good"); this.hear("shout", at, .5, 1.1); return clock.wait(.5);
            default: void amount; return;
        }
    }
}

const angleOf = (from: Hex, to: Hex) => { const [a, b] = toWorld(from), [c, d] = toWorld(to); return Math.atan2(c - a, d - b); };
