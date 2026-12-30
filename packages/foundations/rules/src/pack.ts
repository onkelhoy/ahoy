import { hexes, RADIUS } from "./map";
import type { Cell, Find, Game, Ground } from "./types";

const GROUNDS: Record<Ground, string> = { sea: "s", deep: "d", port: "p", yard: "y", light: "l", rock: "r" };
const FINDS: Record<Find, string> = { open: "o", wind: "w", fog: "f", shallows: "s", bottle: "b", chest: "c", wreck: "r", castaway: "a", kraken: "k", megalodon: "m", pirates: "p" };
const flip = <K extends string>(record: Record<K, string>) => Object.fromEntries(Object.entries(record).map(([key, letter]) => [letter, key])) as Record<string, K>;
const GROUND = flip(GROUNDS), FIND = flip(FINDS);

/** A game with its board in three letters a hexagon: what it is, which one, what the tile hides (a capital is turned up). */
export type Packed = Omit<Game, "cells"> & { cells: string };

export function pack(game: Game): Packed {
    return { ...game, cells: game.cells.map(({ ground, place, tile, up }) => GROUNDS[ground] + (place < 0 ? "-" : place.toString(36)) + (tile ? up ? FINDS[tile].toUpperCase() : FINDS[tile] : up ? "+" : "-")).join("") };
}

/** `null` when it isn't one: it comes from someone else's machine. */
export function unpack(packed: unknown): Game | null {
    const game = packed as Packed | null;
    if (!game || typeof game !== "object" || typeof game.cells !== "string" || !Array.isArray(game.captains) || !(game.size in RADIUS)) return null;
    const board = hexes(RADIUS[game.size]);
    if (game.cells.length !== board.length * 3) return null;
    const cells: Cell[] = [];
    for (let i = 0; i < board.length; i++)
    {
        const [a, b, c] = game.cells.slice(i * 3, i * 3 + 3), ground = GROUND[a], tile = FIND[c.toLowerCase()] ?? null;
        if (!ground) return null;
        cells.push({ ...board[i], ground, place: b === "-" ? -1 : parseInt(b, 36), tile, up: tile ? c !== c.toLowerCase() : c === "+" });
    }
    return { ...game, radius: RADIUS[game.size], cells };
}
