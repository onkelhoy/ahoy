import { newGame, play, think, waitsFor, type Action, type Game, type Happening, type Size } from "@ahoy/rules";

export type Seat = { id: string; name: string; /** 0..5, their shipping line */ colour: number };
export type Lobby = { size: Size; bots: number; seats: Seat[] };
export type TableEvents = {
    lobby: Lobby;
    /** `out` is empty when you only just got here */
    play: { game: Game; out: Happening[] };
    /** what it's busy with, "" when all is fine */
    status: string;
    end: string;
};
type Handler<T> = (detail: T) => void;

export const MOST_SEATS = 6;
export const cleanName = (name: unknown) => String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 16) || "Captain";
const NAMES = ["Ingrid", "Osvald", "Sigrun", "Halvard", "Astrid", "Torsten", "Ragna", "Birger"];

/** A game on this device: you and the bots. `Room` adds friends. */
export class Table {
    lobby: Lobby;
    game: Game | null = null;
    me = "me";
    private readonly handlers = new Map<keyof TableEvents, Set<Handler<any>>>();

    constructor(name: string, size: Size = "short", bots = 2) { this.lobby = { size, bots, seats: [{ id: this.me, name: cleanName(name), colour: 0 }] }; }

    on<K extends keyof TableEvents>(event: K, handler: Handler<TableEvents[K]>) {
        if (!this.handlers.has(event)) this.handlers.set(event, new Set());
        this.handlers.get(event)!.add(handler);
    }
    protected emit<K extends keyof TableEvents>(event: K, detail: TableEvents[K]) { for (const handler of this.handlers.get(event) ?? []) handler(detail); }

    /** Whether the rules are worked out here. */
    get isHost() { return true; }
    get code() { return ""; }
    get link() { return ""; }
    get captain() { return this.game?.captains.findIndex(({ id }) => id === this.me) ?? -1; }

    /** Host only. */
    set(part: Partial<Pick<Lobby, "size" | "bots">>) {
        if (!this.isHost) return;
        Object.assign(this.lobby, part);
        this.lobby.bots = Math.max(0, Math.min(MOST_SEATS - this.lobby.seats.length, this.lobby.bots));
        this.told();
    }

    /** Another shipping line, when nobody has it. */
    paint(colour: number) { this.repaint(this.me, colour); }

    protected repaint(id: string, colour: number) {
        const { seats } = this.lobby, seat = seats.find(other => other.id === id);
        if (!seat || !Number.isInteger(colour) || colour < 0 || colour >= MOST_SEATS || seats.some(other => other.colour === colour)) return;
        seat.colour = colour;
        this.told();
    }

    protected told() { this.emit("lobby", this.lobby); }

    start(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
        if (!this.isHost) return;
        const { size, seats, bots } = this.lobby, names = NAMES.filter(name => !seats.some(seat => seat.name === name)), first = seed % names.length;
        const others = Array.from({ length: Math.min(bots, MOST_SEATS - seats.length) }, (_, i) => ({ id: `bot ${i}`, name: names[(first + i) % names.length], bot: true }));
        this.show(newGame(size, [...seats, ...others], seed), []);
    }

    act(action: Action) { this.request(this.me, action); }

    /** Host only: someone wants something. Nothing happens when it isn't theirs to do. */
    protected request(id: string, action: Action) {
        const { game } = this;
        if (!game || !this.isHost || waitsFor(game)?.id !== id) return;
        // the old one stays as it was, it may still be on the screen
        const next = structuredClone(game);
        let out: Happening[] | null = null;
        try { out = play(next, action); }
        catch (error) { console.warn("[warn ahoy] that can't be played", action, error); }
        if (out) this.show(next, out);
    }

    /** The host lets a bot have its go, once everyone has seen the last one. */
    nudge() {
        const { game } = this, captain = game && waitsFor(game);
        if (captain?.bot && this.isHost) this.request(captain.id, think(game!));
    }

    protected show(game: Game, out: Happening[]) {
        this.game = game;
        this.emit("play", { game, out });
    }

    leave() { this.game = null; }
}
