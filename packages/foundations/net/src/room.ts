import { GameError, GameNetwork, type Game as Net } from "@papit/game-network";
import { pack, unpack, waitsFor, type Action, type Game, type Happening, type Size } from "@ahoy/rules";

import { APP, cleanCode, linkTo, longCode, newCode, shortCode, signalUrl, TIMING, VERSION } from "./config";
import { cleanName, MOST_SEATS, Table, type Lobby } from "./table";

const SIZES: readonly Size[] = ["short", "medium", "long"];
/** ms a bot may be waited for: the host could be looking at another tab, where nothing moves */
const PATIENCE = 9000;

/**
 * The same table with friends, peer to peer. The host works out the rules and tells everyone the new game and what
 * happened. When the host drops the next in line goes on with it, whoever leaves is sailed by a bot until they're back.
 *
 * - guest → host: `act`, `paint` · host → everyone: `lobby`, `play`
 */
export class Room extends Table {
    private net: Net | null = null;
    private readonly network: GameNetwork;
    private ticking = 0;
    private since = 0;
    private closed = false;

    constructor(private readonly name: string, size: Size = "short", bots = 0) {
        super(name, size, bots);
        this.network = new GameNetwork({ signal: signalUrl(), app: APP, version: VERSION, profile: { name: cleanName(name) }, timing: TIMING });
        this.network.addEventListener("status", () => { if (!this.net) this.emit("status", this.waiting); });
        this.network.addEventListener("trying", () => this.emit("status", "Getting you back in…"));
    }

    private get waiting() { return String(this.network.status) === "waking" ? "Waking up the server, this can take a minute…" : "Connecting…"; }

    override get isHost() { return !!this.net?.isHost; }
    override get code() { return this.net ? shortCode(this.net.code) : ""; }
    override get link() { return this.code && linkTo(this.code); }

    async create(code = newCode()): Promise<void> {
        this.emit("status", this.waiting);
        // nobody has a fresh code, no need to look for it long
        this.network.config.timing.unknownFor = 0;
        const net = await this.network.createGame({ code: longCode(code), name: `${this.name}'s voyage`, ownership: "shared", max: MOST_SEATS });
        // someone else has it: another one
        if (!net.isHost) { net.leave(); return this.create(); }
        this.enter(net);
    }

    /** In as someone new, or back after a reload. Rejects with a `GameError`. */
    async join(code: string) {
        const clean = cleanCode(code);
        if (!clean) throw new GameError("not-found");
        this.emit("status", this.waiting);
        const last = this.network.last, net = last?.code === longCode(clean) ? await this.network.resume() : null;
        this.enter(net ?? await this.network.joinGame(longCode(clean)));
    }

    private enter(net: Net) {
        if (this.closed) return net.leave();
        this.net = net;
        this.me = net.me;
        this.lobby.seats = [];
        history.replaceState(history.state, "", linkTo(this.code));

        const from = <T>(type: string, handler: (data: T, id: string) => void) => net.onMessage(type, (data, id) => { if (data && typeof data === "object") handler(data as T, id); });
        from<Lobby>("lobby", (lobby, id) => {
            if (id !== net.host || this.isHost || !SIZES.includes(lobby.size) || !Array.isArray(lobby.seats)) return;
            this.lobby = lobby;
            this.emit("lobby", lobby);
        });
        from<{ game: unknown; out: Happening[] }>("play", ({ game: packed, out }, id) => {
            const game = id === net.host && !this.isHost ? unpack(packed) : null;
            if (game) super.show(game, Array.isArray(out) ? out : []);
        });
        from<{ action: Action }>("act", ({ action }, id) => { if (action) this.request(id, action); });
        from<{ colour: number }>("paint", ({ colour }, id) => { if (this.isHost) this.repaint(id, colour); });

        net.on("join", ({ player, previous }) => {
            if (!this.isHost) return;
            this.seat(player.id, nameOf(player.profile), previous);
            this.told();
            // they see the game as it is now
            if (this.game) net.send(player.id, "play", { game: pack(this.game), out: [] });
        });
        net.on("leave", ({ player, reason }) => {
            if (!this.isHost) return;
            // who only dropped keeps the seat, a bot sails meanwhile
            if (reason !== "dropped" || !this.game) this.lobby.seats = this.lobby.seats.filter(({ id }) => id !== player.id);
            this.sailedBy(player.id, true);
            this.told();
        });
        net.on("host", () => this.take());
        net.on("reconnecting", () => this.emit("status", "Connection lost, getting you back in…"));
        net.on("reconnected", () => { this.me = net.me; this.emit("status", ""); });
        net.on("end", reason => { if (this.net === net) { this.stop(); this.network.close(); this.emit("end", String(reason)); } });

        // not in the drawing loop: that stops while the host looks at another tab
        this.ticking = window.setInterval(() => { if (this.isHost && performance.now() - this.since > PATIENCE) { this.since = performance.now(); this.nudge(); } }, 1000);
        this.take();
        this.emit("status", "");
        this.emit("lobby", this.lobby);
    }

    /** I'm the host now: everyone who's here has a seat, and who isn't is sailed by a bot. */
    private take() {
        const { net } = this;
        if (!net?.isHost) return;
        for (const { id, profile } of net.players) this.seat(id, id === net.me ? this.name : nameOf(profile));
        const here = new Set(net.players.map(({ id }) => id));
        if (!this.game) this.lobby.seats = this.lobby.seats.filter(({ id }) => here.has(id));
        else for (const { id, bot } of this.game.captains) if (!bot && !here.has(id)) this.sailedBy(id, true);
        this.told();
        if (this.game) this.send(this.game, []);
    }

    private seat(id: string, name: string, previous?: string) {
        const { seats } = this.lobby, known = seats.find(seat => seat.id === id || seat.id === previous);
        if (known) { known.id = id; known.name = cleanName(name); }
        else if (seats.length < MOST_SEATS) seats.push({ id, name: cleanName(name), colour: [0, 1, 2, 3, 4, 5].find(colour => !seats.some(seat => seat.colour === colour))! });
        this.lobby.bots = Math.min(this.lobby.bots, MOST_SEATS - seats.length);
        const captain = this.game?.captains.find(other => other.id === id || other.id === previous);
        if (captain) { captain.id = id; this.sailedBy(id, false); }
    }

    private sailedBy(id: string, bot: boolean) {
        const captain = this.game?.captains.find(other => other.id === id);
        if (!captain || captain.bot === bot) return;
        captain.bot = bot;
        this.show(this.game!, []);
    }

    protected override told() {
        if (this.isHost) this.net!.broadcast("lobby", this.lobby);
        super.told();
    }

    override paint(colour: number) {
        if (this.isHost) super.paint(colour);
        else this.net?.send(this.net.host, "paint", { colour });
    }

    override act(action: Action) {
        if (this.isHost) return super.act(action);
        if (this.net && this.game && waitsFor(this.game)?.id === this.me) this.net.send(this.net.host, "act", { action });
    }

    protected override show(game: Game, out: Happening[]) {
        this.since = performance.now();
        this.send(game, out);
        super.show(game, out);
    }

    private send(game: Game, out: Happening[]) { if (this.isHost) this.net!.broadcast("play", { game: pack(game), out }); }

    private stop() {
        this.closed = true;
        clearInterval(this.ticking);
        this.net = null;
        history.replaceState(history.state, "", linkTo(null));
    }

    override leave() {
        super.leave();
        this.stop();
        this.network.close();
    }
}

const nameOf = (profile: unknown) => cleanName((profile as { name?: unknown } | null)?.name);

/** What went wrong, for people. */
export function explain(error: unknown) {
    const reason = error instanceof GameError ? error.reason : "";
    switch (reason)
    {
        case "not-found": return "No voyage has that code. Check the four digits.";
        case "full": return "That voyage is full.";
        case "locked": case "gone": return "That voyage has left already.";
        default: return "Couldn't connect. Try the same Wi-Fi, and turn off a VPN.";
    }
}
