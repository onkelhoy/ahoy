import { Random } from "@papit/random";

import { distance, same, type Hex } from "./hex";
import { BEAMS, atSea, canEnter, canMend, canTrade, current, free, FULL_HAND, inHarbour, inRange, leaking, monsterAt, MOST_BALLS, MOST_CREW, MOST_ORDERS, moves, options, price, shines, speed, targets, turns } from "./look";
import { around, cellAt, isHarbour, makeMap, placeOf } from "./map";
import type { Action, Beam, Captain, Game, Happening, Monster, Option, Order, Pirate, Size, Weather } from "./types";

const DECK: Record<Order, number> = { steam: 10, lantern: 6, sounding: 5, patch: 4, kraken: 4, chum: 4, wheel: 4, reroll: 4, flag: 4 };
/** What the weather turns into, by chance. */
const TURNS: Record<Weather, [Weather, number][]> = {
    calm: [["calm", 5], ["mist", 3], ["rain", 2]],
    mist: [["calm", 3], ["mist", 5], ["rain", 2]],
    rain: [["calm", 2], ["rain", 4], ["storm", 4]],
    storm: [["storm", 5], ["rain", 5]],
};
const STORM_TAKES = .1, YARD_PIRATES = 1 / 6;

export type Seat = { id: string; name: string; bot?: boolean; /** 0..5 */ colour?: number };

export function newGame(size: Size, seats: Seat[], seed: number): Game {
    const random = new Random(seed), map = makeMap(size, random);
    const colours = random.shuffle([0, 1, 2, 3, 4, 5]).filter(colour => !seats.some(seat => seat.colour === colour));
    const deck = random.shuffle((Object.keys(DECK) as Order[]).flatMap(order => Array<Order>(DECK[order]).fill(order)));
    const captains = seats.slice(0, 6).map(({ id, name, bot = false, colour = colours.shift()! }): Captain => {
        const { q, r } = placeOf(map, "port", colour);
        return {
            id, name, bot, colour, q, r, home: colour, goal: (colour + 3) % 6, loaded: false, hull: 3, hullMax: 3, crew: 4, coins: 3, balls: 1,
            hand: deck.splice(0, FULL_HAND), engine: 0, searchlight: false, plated: false, skip: 0, done: null, traded: [],
        };
    });
    return {
        size, seed, random: random.state, ...map, captains, turn: fresh(0), round: 1, asks: [], weather: "mist",
        kraken: null, megalodon: null, pirates: [], met: 0, keeper: null, dark: null, deck, discard: [], winners: null,
    };
}

const fresh = (captain: number): Game["turn"] => ({ captain, phase: "roll", die: 0, beam: null, steps: 0, played: false, lantern: false, winds: [], moved: false, held: false, lost: 0 });

/** Does it and tells what happened, or `null` when it isn't allowed: then nothing changed. */
export function play(game: Game, action: Action): Happening[] | null {
    if (game.winners) return null;
    if ((game.asks.length > 0) !== (action.type === "choose")) return null;
    const voyage = new Voyage(game);
    if (!voyage.act(action)) return null;
    game.random = voyage.random.state;
    return voyage.out;
}

/** One action being worked out. */
class Voyage {
    readonly out: Happening[] = [];
    readonly random = new Random(0);

    constructor(private readonly game: Game) { this.random.state = game.random; }

    private get index() { return this.game.turn.captain; }
    private get captain() { return current(this.game); }
    private tell(happening: Happening) { this.out.push(happening); }
    private three() { return this.random.int(1, 4); }

    act(action: Action): boolean {
        switch (action.type)
        {
            case "roll": return this.roll();
            case "light": return this.light(action.at, action.direction);
            case "sail": { const { index } = this; return this.sail(action.to) && this.block(index); }
            case "fire": return this.fire(action.pirate);
            case "order": return this.order(action.order, action.at, action.from, action.which);
            case "choose": return this.choose(action.option);
            case "buy": return this.buy(action.goods);
            case "mend": return this.mend();
            case "trade": return this.trade();
            case "end": return this.end();
            default: return false;
        }
    }

    // ------------------------------------------------------------------ the turn

    private roll() {
        const { game, captain, index } = this, { turn } = game;
        if (turn.phase !== "roll") return false;
        turn.beam = BEAMS[this.random.int(0, BEAMS.length)];
        this.throwSteps();
        if (captain.skip > 0)
        {
            captain.skip--;
            turn.steps = 0;
            turn.held = true;
            this.tell({ type: "stuck", captain: index });
        }
        this.tell({ type: "rolled", captain: index, die: turn.die, beam: turn.beam, steps: turn.steps });
        turn.phase = shines(game).length ? "light" : "sail";
        if (captain.searchlight) this.turnUp(around(game, captain).map(cell => game.cells.indexOf(cell)));
        if (game.weather === "storm" && atSea(game, captain) && captain.crew > 0 && this.random.chance(STORM_TAKES))
        {
            this.tell({ type: "overboard", captain: index });
            game.asks.push({ kind: "overboard", captain: index });
        }
        return true;
    }

    private throwSteps() {
        const { turn } = this.game;
        turn.die = this.three();
        turn.steps = Math.max(1, turn.die + speed(this.captain));
    }

    private light(at: number, direction: number) {
        const { game } = this, { turn } = game, { beam } = turn;
        if (turn.phase !== "light" || !beam || at === (beam === "dark" ? game.keeper : game.dark)) return false;
        const cells = turns(game, beam, at, direction), up = beam !== "dark";
        if (!cells.length) return false;
        for (const i of cells) game.cells[i].up = up;
        if (up) game.keeper = at; else game.dark = at;
        this.tell({ type: "lit", at, direction, beam, cells, up });
        turn.phase = "sail";
        return true;
    }

    private turnUp(cells: number[]) {
        const turned = cells.filter(i => this.game.cells[i]?.tile && !this.game.cells[i].up);
        if (!turned.length) return;
        for (const i of turned) this.game.cells[i].up = true;
        this.tell({ type: "turned", cells: turned, up: true });
    }

    private hold() {
        const { turn } = this.game;
        turn.steps = 0;
        turn.held = true;
    }

    private end() {
        const { game } = this, { turn } = game;
        if (turn.phase !== "sail") return false;
        this.draw(this.captain, FULL_HAND);
        this.next();
        return true;
    }

    private next() {
        const { game } = this, last = game.turn.captain;
        for (let i = last + 1; i < game.captains.length; i++) if (game.captains[i].done === null) return this.start(i);
        const home = game.captains.filter(({ done }) => done !== null);
        if (home.length)
        {
            game.winners = home.map(({ id }) => id);
            return this.tell({ type: "over", winners: game.winners });
        }
        this.sea();
        game.round++;
        this.tell({ type: "round", round: game.round });
        this.start(0);
    }

    private start(captain: number) {
        this.game.turn = fresh(captain);
        this.tell({ type: "turn", captain });
    }

    private draw(captain: Captain, upTo: number) {
        const { game } = this;
        while (captain.hand.length < upTo)
        {
            if (!game.deck.length) { game.deck = this.random.shuffle(game.discard); game.discard = []; }
            const order = game.deck.pop();
            if (!order) return;
            captain.hand.push(order);
        }
    }

    // ------------------------------------------------------------------ sailing

    private sail(to: Hex) {
        const { game, captain, index } = this, { turn } = game;
        if (!moves(game).some(hex => same(hex, to))) return false;
        const from = { q: captain.q, r: captain.r }, cell = cellAt(game, to)!;
        turn.steps--;
        turn.moved = true;
        this.move(index, to, "sail");
        if (isHarbour(cell)) { this.hold(); this.dock(index); return true; }
        if (!cell.tile) return true;

        this.turnUp([game.cells.indexOf(cell)]);
        const found = (amount = 0) => this.tell({ type: "found", captain: index, what: cell.tile!, amount, at: { q: cell.q, r: cell.r } });
        const at = game.cells.indexOf(cell);
        switch (cell.tile)
        {
            case "open": break;
            case "wind":
                // the same wind helps once a turn, or two of them would carry you for ever
                if (turn.winds.includes(at)) break;
                turn.winds.push(at);
                turn.steps++;
                found(1);
                break;
            case "fog":
                found();
                if (turn.lantern) break;
                turn.lost = turn.steps;
                this.hold();
                break;
            case "shallows": {
                found();
                this.hold();
                const roll = this.three();
                this.tell({ type: "aground", captain: index, roll });
                if (captain.hand.includes("reroll") && !turn.played) game.asks.push({ kind: "aground", captain: index, roll, from });
                else this.aground(roll, from);
                break;
            }
            case "bottle":
                if (captain.hand.length >= MOST_ORDERS) break;
                this.draw(captain, captain.hand.length + 1);
                found(1);
                cell.tile = "open";
                break;
            case "chest": {
                const amount = this.random.int(4, 7);
                found(amount);
                this.earn(index, amount);
                cell.tile = "open";
                break;
            }
            case "wreck": {
                const balls = captain.balls < MOST_BALLS && this.random.chance(.6);
                found(2);
                if (balls) captain.balls = Math.min(MOST_BALLS, captain.balls + 2);
                else this.earn(index, 2);
                cell.tile = "open";
                break;
            }
            case "castaway":
                found(1);
                if (captain.crew < MOST_CREW) this.man(index, 1, "found");
                else this.earn(index, 2);
                cell.tile = "open";
                break;
            case "kraken": case "megalodon": {
                const monster = cell.tile;
                found();
                cell.tile = "open";
                this.surface(monster, to);
                this.hold();
                this.tell({ type: "attack", monster, captain: index });
                this.move(index, from, "back");
                if (this.random.chance(1 / 3)) this.man(index, -1, monster);
                this.damage(index);
                break;
            }
            case "pirates": {
                found();
                cell.tile = "open";
                const pirate: Pirate = { id: ++game.met, q: to.q, r: to.r }, beside = this.random.pick(around(game, to).filter(hex => free(game, hex)));
                if (beside) { pirate.q = beside.q; pirate.r = beside.r; }
                game.pirates.push(pirate);
                this.meet(index, pirate);
                break;
            }
        }
        return true;
    }

    /** Nobody slips past a monster: beside one, a ship goes no further this turn. */
    private block(index: number) {
        const { game } = this, { turn } = game, captain = game.captains[index];
        if (turn.captain !== index || turn.phase !== "sail" || !atSea(game, captain)) return true;
        const monster = around(game, captain).map(hex => monsterAt(game, hex)).find(Boolean);
        if (!monster) return true;
        turn.lost = 0;
        if (turn.held) return true;
        this.hold();
        this.tell({ type: "blocked", captain: index, monster });
        return true;
    }

    private move(index: number, to: Hex, how: "sail" | "back" | "tow") {
        const captain = this.game.captains[index], from = { q: captain.q, r: captain.r };
        captain.q = to.q;
        captain.r = to.r;
        this.tell({ type: "sailed", captain: index, from, to: { q: to.q, r: to.r }, how });
    }

    private aground(roll: number, from: Hex) {
        const { index, captain, game } = this;
        // someone may have got there meanwhile
        if (roll === 1 && canEnter(game, from)) this.move(index, from, "back");
        else if (roll === 2) { captain.skip = 1; this.tell({ type: "stuck", captain: index }); }
        else if (roll === 3) this.damage(index);
    }

    /** Tied up: one hole mended, cargo in or home. */
    private dock(index: number) {
        const { game } = this, captain = game.captains[index], { ground, place } = cellAt(game, captain)!;
        this.tell({ type: "docked", captain: index, ground: ground as "port" | "yard", place });
        if (leaking(captain)) this.patch(index);
        if (ground === "port" && place === captain.goal && !captain.loaded)
        {
            captain.loaded = true;
            this.tell({ type: "loaded", captain: index });
            this.earn(index, 3);
        }
        this.homecoming(index);
        if (ground === "yard" && this.random.chance(YARD_PIRATES)) this.meet(index, null);
    }

    private homecoming(index: number) {
        const { game } = this, captain = game.captains[index], { ground, place } = cellAt(game, captain)!;
        if (ground !== "port" || place !== captain.home || !captain.loaded || captain.done !== null) return;
        if (leaking(captain)) return this.tell({ type: "leaking", captain: index });
        captain.done = game.round;
        this.tell({ type: "home", captain: index });
        if (index === game.turn.captain) this.next();
    }

    // ------------------------------------------------------------------ what happens to a ship

    private earn(index: number, change: number) {
        if (!change) return;
        this.game.captains[index].coins += change;
        this.tell({ type: "coins", captain: index, change });
    }

    private man(index: number, change: number, how: Extract<Happening, { type: "crew" }>["how"]) {
        const captain = this.game.captains[index], before = captain.crew;
        captain.crew = Math.max(0, Math.min(MOST_CREW, before + change));
        if (captain.crew !== before) this.tell({ type: "crew", captain: index, change: captain.crew - before, how });
    }

    private patch(index: number) {
        const captain = this.game.captains[index];
        captain.hull++;
        this.tell({ type: "hull", captain: index, change: 1, hull: captain.hull });
    }

    private damage(index: number) {
        const { game } = this, captain = game.captains[index];
        captain.hull--;
        this.tell({ type: "hull", captain: index, change: -1, hull: captain.hull });
        if (captain.hull > 0) return;
        // towed in with what's left
        this.tell({ type: "wrecked", captain: index });
        const harbour = game.cells.filter(isHarbour).sort((a, b) => distance(a, captain) - distance(b, captain))[0];
        this.earn(index, -Math.floor(captain.coins / 2));
        this.move(index, harbour, "tow");
        captain.hull = 1;
        captain.skip = 1;
        if (index === game.turn.captain) this.hold();
        if (harbour.ground === "port" && harbour.place === captain.goal && !captain.loaded) { captain.loaded = true; this.tell({ type: "loaded", captain: index }); }
    }

    // ------------------------------------------------------------------ pirates

    private meet(index: number, pirate: Pirate | null) {
        const captain = this.game.captains[index];
        this.tell({ type: "pirates", captain: index, pirate: pirate?.id ?? -1, at: pirate ? { q: pirate.q, r: pirate.r } : { q: captain.q, r: captain.r } });
        this.game.asks.push({ kind: "pirates", captain: index, pirate: pirate?.id ?? -1, toll: 2 + Math.min(3, Math.floor(this.game.round / 6)), ashore: !pirate });
    }

    /** Back into the mist, somewhere else. */
    private vanish(id: number) {
        const { game } = this, pirate = game.pirates.find(other => other.id === id);
        if (!pirate) return;
        const to = this.away(5);
        if (!to) return void game.pirates.splice(game.pirates.indexOf(pirate), 1);
        const from = { q: pirate.q, r: pirate.r };
        pirate.q = to.q; pirate.r = to.r;
        this.tell({ type: "prowled", pirate: id, from, to, dive: true });
    }

    private sink(id: number, at: Hex) {
        const { pirates } = this.game, i = pirates.findIndex(pirate => pirate.id === id);
        if (i >= 0) pirates.splice(i, 1);
        this.tell({ type: "sunk", pirate: id, at: { q: at.q, r: at.r } });
    }

    private away(least: number): Hex | undefined {
        const { game } = this;
        for (let far = least; far > 1; far--)
        {
            const cell = this.random.pick(game.cells.filter(hex => free(game, hex) && game.captains.every(captain => distance(captain, hex) >= far)));
            if (cell) return { q: cell.q, r: cell.r };
        }
        return undefined;
    }

    private fire(id: number) {
        const { game, captain, index } = this, pirate = inRange(game).find(other => other.id === id);
        if (!pirate) return false;
        captain.balls--;
        const hit = this.three() > 1, at = { q: pirate.q, r: pirate.r };
        this.tell({ type: "fired", captain: index, pirate: id, at, hit });
        if (hit) { this.sink(id, at); this.earn(index, this.random.int(2, 5)); }
        return true;
    }

    private choose(option: Option) {
        const { game } = this, [ask] = game.asks;
        if (!options(game).some(choice => choice.option === option && choice.able)) return false;
        game.asks.shift();
        const { captain: index } = ask, captain = game.captains[index], mine = index === game.turn.captain;
        const spend = (order: Order) => { this.discard(captain, order); if (mine) game.turn.played = true; this.tell({ type: "ordered", captain: index, order }); };
        if (ask.kind === "aground")
        {
            let { roll } = ask;
            if (option === "reroll") { spend("reroll"); roll = this.three(); this.tell({ type: "aground", captain: index, roll }); }
            this.aground(roll, ask.from);
        }
        else if (ask.kind === "overboard")
        {
            if (option === "rescue") this.hold();
            if (option === "rescue" && this.three() > 1) this.tell({ type: "crew", captain: index, change: 0, how: "rescued" });
            else this.man(index, -1, "storm");
        }
        else
        {
            const at = game.pirates.find(({ id }) => id === ask.pirate) ?? captain;
            if (option === "pay") { this.earn(index, -ask.toll); this.tell({ type: "escaped", captain: index }); this.vanish(ask.pirate); }
            else if (option === "flag") { spend("flag"); this.tell({ type: "escaped", captain: index }); this.vanish(ask.pirate); }
            else if (option === "fight")
            {
                captain.balls--;
                const hit = this.three() > 1;
                this.tell({ type: "fired", captain: index, pirate: ask.pirate, at: { q: at.q, r: at.r }, hit });
                if (hit) { this.sink(ask.pirate, at); this.earn(index, this.random.int(3, 6)); }
                else { this.vanish(ask.pirate); this.damage(index); }
            }
            else if (this.three() > 1) { this.tell({ type: "escaped", captain: index }); this.vanish(ask.pirate); }
            else
            {
                this.tell({ type: "boarded", captain: index });
                if (mine) this.hold();
                if (!captain.coins || this.random.chance(1 / 3)) this.man(index, -1, "pirates");
                this.earn(index, -Math.ceil(captain.coins / 2));
                this.vanish(ask.pirate);
            }
        }
        return true;
    }

    // ------------------------------------------------------------------ orders and harbours

    private discard(captain: Captain, order: Order) {
        captain.hand.splice(captain.hand.indexOf(order), 1);
        this.game.discard.push(order);
    }

    private order(order: Order, at?: Hex, from?: Hex, which?: "step" | "light") {
        const { game, captain, index } = this, { turn } = game, places = targets(game, order, order === "wheel" ? from : undefined);
        if (!places || (places.length && !(at && places.some(hex => same(hex, at))))) return false;
        if (order === "wheel" && !(from && targets(game, "wheel")?.some(hex => same(hex, from)))) return false;
        if (order === "reroll" && which !== "light" && (turn.moved || turn.held)) return false;
        if (order === "reroll" && which === "light" && turn.phase !== "light") return false;
        this.discard(captain, order);
        turn.played = true;
        this.tell({ type: "ordered", captain: index, order });
        switch (order)
        {
            case "steam": turn.steps++; break;
            case "lantern":
                turn.lantern = true;
                if (turn.held) { turn.held = false; turn.steps = turn.lost; turn.lost = 0; }
                break;
            case "patch": this.patch(index); this.homecoming(index); break;
            case "kraken": this.surface("kraken", at!); break;
            case "chum": this.surface("megalodon", at!); break;
            case "sounding": this.turnUp([game.cells.indexOf(cellAt(game, at!)!)]); break;
            case "wheel": {
                const a = cellAt(game, from!)!, b = cellAt(game, at!)!, tile = a.tile!;
                b.tile = tile; b.up = true; a.tile = "open";
                this.tell({ type: "moved", tile, from: { q: a.q, r: a.r }, to: { q: b.q, r: b.r } });
                break;
            }
            case "reroll":
                if (which === "light") { turn.beam = BEAMS[this.random.int(0, BEAMS.length)] as Beam; if (!shines(game).length) turn.phase = "sail"; }
                else this.throwSteps();
                this.tell({ type: "rolled", captain: index, die: turn.die, beam: turn.beam!, steps: turn.steps });
                break;
        }
        return true;
    }

    private buy(goods: Extract<Action, { type: "buy" }>["goods"]) {
        const { game, captain, index } = this, cost = price(captain, goods);
        if (!inHarbour(game) || cost === null || captain.coins < cost) return false;
        this.earn(index, -cost);
        this.tell({ type: "bought", captain: index, goods });
        if (goods === "repair") { this.patch(index); this.homecoming(index); }
        else if (goods === "crew") this.man(index, 1, "hired");
        else if (goods === "balls") captain.balls++;
        else if (goods === "engine") { captain.engine++; if (!game.turn.held) game.turn.steps++; }
        else if (goods === "plating") { captain.plated = true; captain.hullMax++; captain.hull++; }
        else captain.searchlight = true;
        return true;
    }

    private mend() {
        const { game, index } = this;
        if (!canMend(game)) return false;
        this.hold();
        game.turn.moved = true;
        this.tell({ type: "mended", captain: index });
        this.patch(index);
        this.homecoming(index);
        return true;
    }

    private trade() {
        const { game, captain } = this;
        if (!canTrade(game)) return false;
        captain.traded.push(cellAt(game, captain)!.place);
        const count = captain.hand.length;
        for (const order of [...captain.hand]) this.discard(captain, order);
        this.draw(captain, count);
        return true;
    }

    // ------------------------------------------------------------------ the sea's turn

    private surface(monster: Monster, at: Hex) {
        const { game } = this, from = game[monster];
        game[monster] = { q: at.q, r: at.r };
        if (from) this.tell({ type: "swam", monster, from, to: { q: at.q, r: at.r }, dive: true });
        else this.tell({ type: "surfaced", monster, at: { q: at.q, r: at.r } });
    }

    private sea() {
        const { game } = this, weather = this.random.weighted(TURNS[game.weather].map(([name]) => name), TURNS[game.weather].map(([, share]) => share))!;
        if (weather !== game.weather) { game.weather = weather; this.tell({ type: "weather", weather }); }
        const out = game.captains.map((captain, index) => ({ captain, index })).filter(({ captain }) => atSea(game, captain));
        this.hunt(out);
        if (game.kraken) for (const { captain, index } of out)
        {
            if (!atSea(game, captain) || distance(captain, game.kraken) !== 1 || captain.crew < 1 || this.three() > 1) continue;
            this.tell({ type: "attack", monster: "kraken", captain: index });
            this.man(index, -1, "kraken");
        }
        const met = new Set<number>();
        for (const pirate of [...game.pirates]) this.prowl(pirate, out.filter(({ captain, index }) => atSea(game, captain) && !met.has(index)), met);
    }

    /** It smells a leaking ship far off, a whole one only up close. */
    private hunt(out: { captain: Captain; index: number }[]) {
        const { game } = this, { megalodon } = game;
        if (!megalodon) return;
        const [prey] = out.map(entry => ({ ...entry, far: distance(entry.captain, megalodon) })).filter(({ captain, far }) => far <= (leaking(captain) ? 6 : 3)).sort((a, b) => a.far - b.far);
        if (prey?.far === 1)
        {
            this.tell({ type: "attack", monster: "megalodon", captain: prey.index });
            if (this.random.chance(.5)) this.man(prey.index, -1, "megalodon");
            this.damage(prey.index);
            const to = this.away(5);
            if (to) this.surface("megalodon", to);
            return;
        }
        const to = this.toward(megalodon, prey?.captain);
        if (!to) return;
        game.megalodon = to;
        this.tell({ type: "swam", monster: "megalodon", from: megalodon, to, dive: false });
    }

    private prowl(pirate: Pirate, out: { captain: Captain; index: number }[], met: Set<number>) {
        const near = () => out.map(entry => ({ ...entry, far: distance(entry.captain, pirate) })).filter(({ far }) => far <= 3).sort((a, b) => a.far - b.far)[0];
        const prey = near(), from = { q: pirate.q, r: pirate.r }, to = prey?.far === 1 ? null : this.toward(pirate, prey?.captain);
        if (to) { pirate.q = to.q; pirate.r = to.r; this.tell({ type: "prowled", pirate: pirate.id, from, to, dive: false }); }
        const beside = near();
        if (beside?.far !== 1) return;
        met.add(beside.index);
        this.meet(beside.index, pirate);
    }

    /** One hexagon closer, or anywhere without someone to chase. */
    private toward(from: Hex, prey?: Hex): Hex | null {
        const next = around(this.game, from).filter(hex => free(this.game, hex) && !monsterAt(this.game, hex));
        const best = prey ? next.filter(hex => distance(hex, prey) < distance(from, prey)) : next, cell = this.random.pick(best);
        return cell ? { q: cell.q, r: cell.r } : null;
    }
}
