import { Camera, GameEngine } from "@papit/game-engine";
import "@ahoy/hud";
import type { Hud } from "@ahoy/hud";
import "@ahoy/menu";
import type { Menu, Settings } from "@ahoy/menu";
import { loadAnimals } from "@ahoy/models";
import { explain, invited, Room, Table } from "@ahoy/net";
import "@ahoy/results";
import type { Results } from "@ahoy/results";
import { around, canMend, current, fromWorld, indexOf, inHarbour, inRange, moves, newGame, placeOf, PORTS, reach, same, shines, targets, toWorld, waitsFor, type Action, type Game, type Happening, type Hex, type Order, type Shine, type Size } from "@ahoy/rules";
import { Sound } from "@ahoy/sound";
import { BoardView, Stage } from "@ahoy/stage";

import { Clock } from "./clock";
import { Director } from "./director";
import { Labels } from "./labels";
import { World, type Mark } from "./world";

const AMBER = [1, .68, .26] as const, PALE = [.62, .9, .95] as const, RED = [1, .32, .2] as const;
const mark = (colour: readonly [number, number, number], strength: number): Mark => [...colour, strength];

/** Ships that sail by themselves behind the menu. */
class Demo extends Table {
    override start() { this.show(newGame("short", ["a", "b", "c", "d"].map(id => ({ id, name: id, bot: true })), Math.floor(Math.random() * 1e9)), []); }
}

/** Puts it together: a table that knows the game, a world that shows it, and the screens round it. */
export class App {
    readonly clock = new Clock();
    readonly sound = new Sound();
    private readonly menu = document.createElement("ahoy-menu") as Menu;
    private readonly hud = document.createElement("ahoy-hud") as Hud;
    private readonly results = document.createElement("ahoy-results") as Results;
    private readonly view: BoardView;
    readonly stage: Stage;
    private readonly engine: GameEngine;
    private world!: World;
    private director!: Director;
    private readonly labels: Labels;

    table: Table = new Demo("");
    /** the game on the screen, the table may be ahead */
    game: Game | null = null;
    private queue: { game: Game; out: Happening[] }[] = [];
    private playing = false;
    /** goes up when another game starts: what was going on stops */
    private era = 0;
    private aiming: Order | "" = "";
    private from: Hex | null = null;
    private shine: Shine | null = null;
    private hover: Hex | null = null;
    private songSince = -100;
    private lightning = 8;
    private horn = 20;
    /** 0 far above the board, 1 right over the water: small sounds are only heard up close */
    private closeness = 0;
    private ending = 0;

    constructor(canvas: HTMLCanvasElement) {
        this.engine = new GameEngine({ name: "main", query: "canvas", type: "webgpu", contextSetting: { alpha: "opaque" } });
        const layer = (this.engine.layers as any).main;
        this.view = new BoardView(canvas, { ontap: (x, z, touch) => this.tap(fromWorld(x, z), touch), onhover: (x, z) => this.over(fromWorld(x, z)) });
        layer.camera = new Camera({ fov: .52, near: .5, far: 260, controllers: [this.view] });
        this.stage = new Stage(layer, this.view);
        this.labels = new Labels(this.view);
        this.menu.version = document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content ?? "";
        this.hud.hidden = this.results.hidden = true;
        document.body.append(this.labels.element, this.hud, this.results, this.menu);
        this.wire();
    }

    async start() {
        const animals = await loadAnimals();
        this.world = new World(this.stage, this.view, this.clock, animals);
        this.director = new Director(this.world, this.stage, this.view, this.clock, this.sound, {
            say: (text, tone = "") => { if (!this.demo) this.hud.say(text, tone); },
            explain: (icon, title, text) => this.demo ? Promise.resolve() : this.hud.explain(icon, title, text),
            roll: (die, beam) => this.demo ? Promise.resolve() : this.hud.roll(die, beam),
        });
        await this.stage.prepare();
        this.engine.add(this.stage);
        this.apply(this.menu.settings);
        this.sit(this.table);
        this.table.start();
        this.engine.loop((_, dt) => this.frame(Math.min(.1, dt)));
        const code = invited();
        if (code) void this.join(code);
    }

    private get demo() { return this.table instanceof Demo; }
    private get me() { return this.table.captain; }
    /** Your go, and nothing is moving. */
    private get mine() { const { game } = this; return !!game && !this.playing && !this.demo && !!game.captains[this.me] && waitsFor(game) === game.captains[this.me]; }

    // ------------------------------------------------------------------ the screens

    private wire() {
        const { menu, hud, results } = this, on = (element: HTMLElement, type: string, handler: (detail: any) => void) => element.addEventListener(type, event => handler((event as CustomEvent).detail));
        const unlock = () => { void this.sound.mixer.unlock(); };
        for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, unlock);
        on(menu, "settings", (settings: Settings) => this.apply(settings));
        on(menu, "solo", ({ size, bots }: { size: Size; bots: number }) => { const table = new Table(menu.settings.name, size, bots); this.sit(table); table.start(); });
        on(menu, "create", () => void this.create());
        on(menu, "join", (code: string) => void this.join(code));
        on(menu, "leave", () => this.home());
        on(menu, "start", () => (this.waiting ?? this.table).start());
        on(menu, "table", part => (this.waiting ?? this.table).set(part));
        on(menu, "paint", (colour: number) => (this.waiting ?? this.table).paint(colour));
        on(menu, "resume", () => { menu.hidden = true; });
        on(hud, "menu", () => { menu.sailing = true; menu.screen = "settings"; menu.hidden = false; });
        on(hud, "act", (action: Action) => this.act(action));
        on(hud, "aim", (order: Order | "") => { this.aiming = order; this.from = null; this.light(); });
        on(hud, "find", (i: number) => { if (this.game) this.go(this.game.captains[i]); });
        on(hud, "go", ({ hex, x, z }) => this.go(hex ?? fromWorld(x, z)));
        on(results, "again", () => { results.hidden = true; this.table.start(); });
        on(results, "leave", () => this.home());
        window.addEventListener("keydown", event => {
            if (menu.hidden && event.key === "Escape") { if (this.aiming) { hud.aiming = this.aiming = ""; this.light(); } else hud.dispatchEvent(new CustomEvent("menu")); }
            if (!this.mine || !menu.hidden || (event.key !== " " && event.key !== "Enter") || event.composedPath().some(node => node instanceof HTMLElement && node.matches("button, pap-button, input"))) return;
            const { phase } = this.game!.turn;
            if (!this.game!.asks.length && phase !== "light") { event.preventDefault(); this.act({ type: phase === "roll" ? "roll" : "end" }); }
        });
        document.addEventListener("visibilitychange", () => { if (document.hidden) this.clock.hurry(); });
    }

    private apply({ music, sound, plain, quick }: Settings) {
        this.sound.volume(music, sound);
        this.stage.sharpness = plain ? .6 : 1;
        this.clock.pace = quick ? 1.8 : 1;
    }

    private go(hex: Hex) { const [x, z] = toWorld(hex); this.view.look({ x, z, far: innerHeight > innerWidth ? 17 : 12, pace: 3 }); }

    private home() {
        const { waiting } = this;
        this.waiting = null;
        waiting?.leave();
        this.table.leave();
        const demo = new Demo("");
        this.menu.sailing = false;
        this.menu.lobby = null;
        this.menu.status = "";
        this.menu.screen = "title";
        this.menu.hidden = false;
        this.sit(demo);
        demo.start();
    }

    private async create() {
        const { menu } = this, room = new Room(menu.settings.name, menu.settings.size, 0);
        await this.enter(room, () => room.create());
    }
    private async join(code: string) {
        const room = new Room(this.menu.settings.name);
        await this.enter(room, () => room.join(code));
    }
    private async enter(room: Room, how: () => Promise<void>) {
        const { menu } = this, before = this.table;
        menu.error = "";
        menu.lobby = null;
        menu.screen = "lobby";
        // the ships behind it go on meanwhile
        this.waiting = room;
        room.on("status", status => { menu.status = status; if (this.table === room && status) this.hud.say(status, "bad"); });
        room.on("lobby", () => { if (this.waiting === room || this.table === room) this.showLobby(room); });
        room.on("play", () => { if (this.waiting === room) { this.waiting = null; before.leave(); this.sit(room); this.queue.push({ game: room.game!, out: [] }); void this.work(); } });
        room.on("end", () => { if (this.table !== room && this.waiting !== room) return; this.waiting = null; this.home(); menu.error = "The voyage has ended."; });
        try { await how(); }
        catch (error) {
            console.warn("[warn ahoy] couldn't get in", error);
            if (this.waiting !== room) return;
            this.waiting = null;
            room.leave();
            menu.screen = "title";
            menu.error = explain(error);
        }
    }
    private waiting: Room | null = null;

    private showLobby(room: Room) {
        const { size, bots, seats } = room.lobby;
        this.menu.lobby = { code: room.code, link: room.link, host: room.isHost, me: room.me, size, bots, seats: [...seats] };
    }

    // ------------------------------------------------------------------ the game

    private sit(table: Table) {
        if (this.table !== table) this.table.leave();
        this.waiting = null;
        this.table = table;
        this.era++;
        this.queue = [];
        this.game = null;
        this.clock.skip = true;
        this.clock.hurry();
        this.hud.dismiss();
        table.on("play", ({ game, out }) => { if (this.table === table) { this.queue.push({ game, out }); void this.work(); } });
    }

    private act(action: Action) {
        if (!this.mine) return;
        this.aiming = "";
        this.hud.aiming = "";
        this.hud.placing = false;
        this.from = this.shine = null;
        this.table.act(action);
    }

    private async work() {
        if (this.playing) return;
        this.playing = true;
        this.world.marks.clear();
        for (let next = this.queue.shift(); next; next = this.queue.shift())
        {
            const { game, out } = next, before = this.game, era = this.era, { director, world, hud, menu, results } = this;
            director.me = this.demo ? -1 : this.me;
            if (!before || before.seed !== game.seed || before.size !== game.size) { hud.busy = true; this.open(game); await this.clock.wait(this.demo ? .2 : 1.2); }
            // too far behind, somebody was away: just how it is now
            else if (this.queue.length < 6 && out.length)
            {
                hud.busy = true;
                try { await director.play(before, game, out); }
                catch (error) { console.error("[error ahoy] couldn't show that", error); }
            }
            if (era !== this.era) continue;
            this.game = game;
            world.sync(game);
            director.weather(game.weather);
            this.sing(game);
            hud.busy = false;
            if (!this.demo) hud.show(game, this.me);
            if (game.winners && !this.queue.length)
            {
                if (this.demo) { await this.clock.wait(4); if (era === this.era) this.table.start(); }
                else { menu.hidden = true; await this.clock.wait(1.2); if (era === this.era) { hud.hidden = true; results.show(game, this.me, this.table.isHost); } }
            }
        }
        this.playing = false;
        this.light();
        this.after();
    }

    /** Another board. */
    private open(game: Game) {
        const { world, director, view, hud, menu, results, demo } = this;
        this.clock.skip = false;
        world.build(game);
        world.wildlife!.heard = (name, at, volume = 1) => this.sound.play(name, { at, volume: volume * this.closeness });
        this.sound.effects = demo ? 0 : 1;
        this.labels.build(game);
        this.labels.element.hidden = demo;
        Object.assign(this.stage.now, this.stage.mood);
        results.hidden = true;
        hud.hidden = demo;
        menu.hidden = !demo;
        this.songSince = -100;
        if (demo) return view.look({ x: 0, z: 0, far: 19, yaw: view.focus.yaw });
        const own = game.captains[this.me];
        hud.show(game, this.me);
        view.idle = 100;
        view.look({ yaw: 0 });
        const port = placeOf(game, "port", own.loaded ? own.home : own.goal);
        director.look(port, false, 20);
        void this.clock.wait(1.7).then(() => { if (this.world.game?.seed === game.seed) director.look(own, false, 15); });
        hud.say(`Fetch cargo in ${PORTS[port.place]}, then come home`, "good");
        this.sound.play(`horn-${own.colour}`, { volume: .8 });
    }

    /** Bots go on, and a turn with nothing left to do ends itself. */
    private after() {
        const { game, era, demo } = this;
        if (!game || game.winners) return;
        const captain = waitsFor(game);
        if (captain?.bot && this.table.isHost) void this.clock.wait(demo ? 1 : .45).then(() => { if (era === this.era && !this.playing) this.table.nudge(); });
        if (!this.mine || game.asks.length || game.turn.phase !== "sail") return;
        const { hand } = current(game), idle = !moves(game).length && !inHarbour(game) && !canMend(game) && !inRange(game).length && !hand.some(order => targets(game, order));
        if (!idle) return;
        this.ending = performance.now();
        const stamp = this.ending;
        void this.clock.wait(.9).then(() => { if (era === this.era && stamp === this.ending && this.game === game && this.mine) this.act({ type: "end" }); });
    }

    private sing(game: Game) {
        const song = this.demo ? "menu" : this.director.song(game), now = this.stage.time;
        // a monster is heard at once, but not for a moment only
        if (song === "sea" && now - this.songSince < 14) return;
        this.songSince = song === "sea" || song === "menu" ? -100 : now;
        void this.sound.music(song, song === "sea" || song === "menu" ? 4 : 1.2);
    }

    // ------------------------------------------------------------------ the board under your finger

    private over(hex: Hex) {
        if (this.hover && same(this.hover, hex)) return;
        this.hover = hex;
        if (!this.mine) return;
        if (this.game!.turn.phase === "light") this.shine = this.aim(hex);
        this.light();
    }

    /** The way to use the light that fits this hexagon best. */
    private aim(hex: Hex): Shine | null {
        const { game } = this, beam = game?.turn.beam;
        if (!game || !beam || game.turn.phase !== "light") return null;
        const [x, z] = toWorld(hex);
        let best: Shine | null = null, score = Infinity;
        for (const shine of shines(game))
        {
            const tower = placeOf(game, "light", shine.at), [tx, tz] = toWorld(tower), here = same(tower, hex), covered = reach(beam, tower, shine.direction);
            if (!here && !covered.some(other => same(other, hex))) continue;
            const middle = covered.reduce(([a, b], other) => { const [cx, cz] = toWorld(other); return [a + cx / covered.length, b + cz / covered.length]; }, [0, 0]);
            const off = here ? 0 : Math.abs(Math.atan2(Math.sin(Math.atan2(x - tx, z - tz) - Math.atan2(middle[0] - tx, middle[1] - tz)), Math.cos(Math.atan2(x - tx, z - tz) - Math.atan2(middle[0] - tx, middle[1] - tz))));
            const value = (here ? 0 : Math.hypot(x - tx, z - tz)) + off * 2 - shine.cells.length * .01;
            if (value < score) { score = value; best = shine; }
        }
        return best;
    }

    private tap(hex: Hex, touch: boolean) {
        const { game } = this;
        if (!game || !this.mine || !this.menu.hidden || game.asks.length) return;
        if (this.aiming)
        {
            const places = targets(game, this.aiming, this.from ?? undefined);
            if (!places?.some(other => same(other, hex))) return this.sound.play("bad", { volume: .25 });
            if (this.aiming === "wheel" && !this.from) { this.from = hex; this.hud.placing = true; this.sound.play("tap", { volume: .4 }); return this.light(); }
            return this.act({ type: "order", order: this.aiming, at: hex, from: this.from ?? undefined });
        }
        if (game.turn.phase === "roll") return this.act({ type: "roll" });
        if (game.turn.phase === "light")
        {
            const shine = this.aim(hex), again = shine && this.shine && shine.at === this.shine.at && shine.direction === this.shine.direction;
            this.shine = shine;
            // a finger shows it first, the second tap does it
            if (shine && (!touch || again)) return this.act({ type: "light", at: shine.at, direction: shine.direction });
            if (shine) this.hud.say("Tap again to light it");
            return this.light();
        }
        if (moves(game).some(other => same(other, hex))) return this.act({ type: "sail", to: hex });
        if (inRange(game).some(pirate => same(pirate, hex))) return this.act({ type: "fire", pirate: inRange(game).find(pirate => same(pirate, hex))!.id });
    }

    /** Which tiles are lit up to choose from. */
    private light() {
        const { game, world } = this, { marks } = world;
        marks.clear();
        this.view.cursor = "";
        if (!game || !this.mine) return;
        const at = (hex: Hex) => indexOf(game, hex), hovered = this.hover ? at(this.hover) : -1, put = (hexes: Hex[], colour: readonly [number, number, number], strength = .8) => { for (const hex of hexes) { const i = at(hex); marks.set(i, mark(colour, i === hovered ? strength * 1.8 : strength)); } };
        const captain = current(game);
        if (game.asks.length) return;
        if (this.aiming) put(targets(game, this.aiming, this.from ?? undefined) ?? [], this.aiming === "kraken" || this.aiming === "chum" ? RED : PALE, .55);
        else if (game.turn.phase === "light")
        {
            const dark = game.turn.beam === "dark", all = shines(game);
            put([...new Set(all.map(({ at: place }) => place))].map(place => placeOf(game, "light", place)), dark ? RED : AMBER, .9);
            if (this.shine) for (const i of this.shine.cells) marks.set(i, mark(dark ? RED : AMBER, 1.3));
        }
        else if (game.turn.phase === "sail")
        {
            put(moves(game), PALE);
            put(inRange(game), RED);
        }
        else marks.set(at(captain), mark(AMBER, .8));
        // red is within reach of something
        for (const beast of [game.kraken, game.megalodon, ...game.pirates]) if (beast && !this.aiming && game.turn.phase === "sail") for (const hex of around(game, beast)) { const i = at(hex); marks.set(i, mark(RED, marks.has(i) ? .95 : .35)); }
        if (hovered >= 0 && marks.has(hovered)) this.view.cursor = "pointer";
    }

    // ------------------------------------------------------------------ every frame

    private frame(dt: number) {
        const { view, stage, world, game, hud, sound } = this, { focus } = view;
        this.clock.update(dt);
        world.update(dt);
        if (this.demo && view.idle > 3) view.look({ yaw: focus.yaw + .05, pace: .8 });
        const own = this.demo ? null : game?.captains[this.me], aim = own ? own.loaded ? own.home : own.goal : -1;
        this.labels.update(aim);
        if (own && game)
        {
            const [x, z] = world.port(aim), ship = world.ships[this.me];
            hud.bearing = Math.atan2(x - ship.x, -(z - ship.z)) + focus.yaw;
        }
        // what you hear depends on how close you are
        const near = this.closeness = Math.min(1, Math.max(0, 1 - (focus.far - 6) / 20)) ** 1.5, { now } = stage;
        // engines are deep and carry far, the one you look at is the loudest
        const chug = this.demo ? 0 : Math.max(0, ...world.ships.map(ship => (.3 + ship.moving * .7) * Math.max(0, 1 - Math.hypot(ship.x - focus.x, ship.z - focus.z) / 9) * (.35 + near * .65)));
        this.horn -= dt;
        if (this.horn < 0 && !this.demo && world.ships.length)
        {
            this.horn = 22 + Math.random() * 28;
            const i = Math.floor(Math.random() * world.ships.length), ship = world.ships[i];
            sound.play(`horn-${game?.captains[i]?.colour ?? 0}`, { at: { x: ship.x, y: .4, z: ship.z }, volume: .55, rate: .84 });
        }
        let port = 99, yard = 99;
        for (const cell of world.game?.cells ?? []) { if (cell.ground !== "port" && cell.ground !== "yard") continue; const [x, z] = toWorld(cell), far = Math.hypot(x - focus.x, z - focus.z); if (cell.ground === "port") port = Math.min(port, far); else yard = Math.min(yard, far); }
        sound.surround({ sea: .15 + near * .85, wind: (.4 + now.mist * .4) * (.4 + near * .6), gale: now.storm, rain: now.rain, engine: chug, crowd: Math.max(0, 1 - port / 5) * near, work: Math.max(0, 1 - yard / 5) * near });
        const s = Math.sin(focus.yaw), c = Math.cos(focus.yaw);
        sound.listen({ x: focus.x + s * focus.far * .3, y: focus.far * .25, z: focus.z + c * focus.far * .3 }, { x: -s, y: 0, z: -c });
        this.lightning -= dt * now.storm;
        if (this.lightning < 0) { this.lightning = 7 + Math.random() * 14; stage.flash = 1; const after = .3 + Math.random() * 1.6; setTimeout(() => sound.play("thunder", { volume: .9 - after * .3 }), after * 1000); }
    }
}
