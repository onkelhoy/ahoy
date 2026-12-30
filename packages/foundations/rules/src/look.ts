import { DIRECTIONS, distance, same, step, type Hex } from "./hex";
import { around, cellAt, indexOf, isHarbour, isWater } from "./map";
import type { Action, Beam, Captain, Game, Goods, Option, Order } from "./types";

/** Everything you can ask about a game without changing it. */

export const MOST_CREW = 5, MOST_BALLS = 5, MOST_ORDERS = 5, FULL_HAND = 3, MOST_ENGINE = 2, FIRE_RANGE = 2;
export const BEAMS: readonly Beam[] = ["line", "both", "curve", "triangle", "dark", "dark"];

export const current = (game: Game) => game.captains[game.turn.captain];
/** Who the game waits for. */
export const waitsFor = (game: Game) => game.winners ? null : game.captains[game.asks[0]?.captain ?? game.turn.captain];
export const leaking = ({ hull, hullMax }: Captain) => hull < hullMax;
export const atSea = (game: Game, captain: Captain) => captain.done === null && !isHarbour(cellAt(game, captain)!);

/** On top of the die. With two hands or fewer she runs slow. */
export const speed = ({ engine, crew }: Captain) => engine - (crew <= 2 ? 1 : 0);

export function price(captain: Captain, goods: Goods): number | null {
    switch (goods)
    {
        case "repair": return leaking(captain) ? 3 : null;
        case "crew": return captain.crew < MOST_CREW ? 2 : null;
        case "balls": return captain.balls < MOST_BALLS ? 2 : null;
        case "engine": return captain.engine < MOST_ENGINE ? 8 + captain.engine * 4 : null;
        case "plating": return captain.plated ? null : 6;
        case "searchlight": return captain.searchlight ? null : 6;
    }
}

/** What it costs where the captain lies. Hulls are only mended in a shipyard. */
export const offer = (game: Game, goods: Goods) => goods === "repair" && !inYard(game) ? null : price(current(game), goods);

export const shipAt = (game: Game, hex: Hex) => game.captains.find(captain => same(captain, hex) && captain.done === null);
export const monsterAt = (game: Game, hex: Hex) => game.kraken && same(game.kraken, hex) ? "kraken" as const : game.megalodon && same(game.megalodon, hex) ? "megalodon" as const : null;
export const pirateAt = (game: Game, hex: Hex) => game.pirates.find(pirate => same(pirate, hex));

/** Open water with nobody on it. */
export function free(game: Game, hex: Hex) {
    const cell = cellAt(game, hex);
    return !!cell && (cell.ground === "sea" || cell.ground === "deep") && !shipAt(game, hex) && !monsterAt(game, hex) && !pirateAt(game, hex);
}

export function canEnter(game: Game, hex: Hex) {
    const cell = cellAt(game, hex);
    return !!cell && isWater(cell) && !monsterAt(game, hex) && !pirateAt(game, hex) && (isHarbour(cell) || !shipAt(game, hex));
}

/** Hexagons the captain can sail to now, one step. */
export function moves(game: Game): Hex[] {
    const { turn } = game;
    if (game.winners || game.asks.length || turn.phase !== "sail" || turn.held || turn.steps < 1) return [];
    // she stays in the yard until she's whole
    if (inYard(game) && leaking(current(game))) return [];
    return around(game, current(game)).filter(cell => canEnter(game, cell));
}

/** A wind has to be followed by a step, when there's somewhere to go. */
export const canEnd = (game: Game) => !game.winners && !game.asks.length && game.turn.phase === "sail" && !(game.turn.blown && moves(game).length);

/** Tiles a beam covers, on the board or not. */
export function reach(beam: Beam, at: Hex, direction: number): Hex[] {
    const next = (turn: number, times = 1) => step(at, direction + turn, times);
    switch (beam)
    {
        case "line": return [next(0), next(0, 2), next(0, 3)];
        case "both": return [next(3), next(0), next(0, 2)];
        case "curve": return [next(-1), next(0), next(1)];
        case "triangle": return [next(0), next(1), step(next(0), direction + 1)];
        case "dark": return DIRECTIONS.map((_, turn) => next(turn));
    }
}

/** Tiles that would turn, as indexes. */
export function turns(game: Game, beam: Beam, place: number, direction: number): number[] {
    const tower = game.cells.find(cell => cell.ground === "light" && cell.place === place);
    if (!tower) return [];
    return reach(beam, tower, direction).map(hex => indexOf(game, hex)).filter(i => {
        const cell = game.cells[i];
        return cell?.tile && cell.up === (beam === "dark") && !(beam === "dark" && shipAt(game, cell));
    });
}

export type Shine = { at: number; direction: number; cells: number[] };
/** Every way to use the light that was rolled. */
export function shines(game: Game, beam = game.turn.beam): Shine[] {
    if (!beam) return [];
    const aimed = beam !== "dark", out: Shine[] = [];
    for (const { ground, place } of game.cells)
    {
        if (ground !== "light" || place === game.dark || (beam === "dark" && place === game.keeper)) continue;
        for (let direction = 0; direction < (aimed ? DIRECTIONS.length : 1); direction++)
        {
            const cells = turns(game, beam, place, direction);
            if (cells.length) out.push({ at: place, direction, cells });
        }
    }
    return out;
}

/** The answers to the first question, and which ones can be given. */
export function options(game: Game): { option: Option; able: boolean }[] {
    const [ask] = game.asks;
    if (!ask) return [];
    const captain = game.captains[ask.captain], has = (order: Order) => captain.hand.includes(order) && !(game.turn.captain === ask.captain && game.turn.played);
    switch (ask.kind)
    {
        case "drop": return [];
        case "aground": return !ask.roll ? [{ option: "roll", able: true }] : [{ option: "accept", able: true }, { option: "reroll", able: has("reroll") }];
        case "overboard": return [{ option: "rescue", able: true }, { option: "leave", able: true }];
        case "pirates": return [{ option: "pay", able: captain.coins >= ask.toll }, { option: "fight", able: captain.balls > 0 }, { option: "run", able: true }, { option: "flag", able: has("flag") }];
    }
}

/** Where an order can be played now. `null`: not at all, `[]`: it needs no place. */
export function targets(game: Game, order: Order, from?: Hex): Hex[] | null {
    const { turn } = game, captain = current(game);
    if (game.winners || game.asks.length || turn.played || !captain.hand.includes(order)) return null;
    const stuck = turn.held || (turn.phase === "roll" && captain.skip > 0);
    const some = (hexes: Hex[]) => hexes.length ? hexes : null;
    switch (order)
    {
        case "steam": return !stuck ? [] : null;
        case "lantern": return !turn.lantern && (!stuck || turn.lost > 0) ? [] : null;
        case "patch": return leaking(captain) ? [] : null;
        case "reroll": return turn.phase === "light" || (turn.phase === "sail" && !turn.moved && !turn.held) ? [] : null;
        case "flag": return null;
        // somebody has to find it first
        case "kraken": case "chum": return !game[order === "kraken" ? "kraken" : "megalodon"] ? null : some(game.cells.filter(cell => free(game, cell)));
        case "sounding": return some(around(game, captain).filter(({ tile, up }) => tile && !up));
        case "wheel": return some(from
            ? game.cells.filter(cell => free(game, cell) && !same(cell, from) && !cell.tile)
            : game.cells.filter(({ tile, up, ...hex }) => up && (tile === "wind" || tile === "fog") && !shipAt(game, hex)));
    }
}

/** Pirates close enough to fire at. */
export const inRange = (game: Game) => game.winners || game.asks.length || game.turn.phase !== "sail" || !current(game).balls ? [] : game.pirates.filter(pirate => distance(pirate, current(game)) <= FIRE_RANGE);

/** In harbour, on your own turn. */
export const inHarbour = (game: Game) => !game.winners && !game.asks.length && game.turn.phase === "sail" && isHarbour(cellAt(game, current(game))!);

export const inYard = (game: Game) => cellAt(game, current(game))?.ground === "yard";
export const canMend = (game: Game) => inHarbour(game) && inYard(game) && !game.turn.moved && leaking(current(game));
export const canTrade = (game: Game) => {
    const captain = current(game), cell = cellAt(game, captain)!;
    return inHarbour(game) && cell.ground === "port" && cell.place !== captain.home && cell.place !== captain.goal && !captain.traded.includes(cell.place) && captain.hand.length > 0;
};

export type { Action };

/** The orders a bot likes least first. */
const LEAST: readonly Order[] = ["flag", "wheel", "chum", "kraken", "reroll", "sounding", "patch", "lantern", "steam"];
export const least = (hand: Order[]) => LEAST.find(order => hand.includes(order))!;
