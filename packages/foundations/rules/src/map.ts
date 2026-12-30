import { Random } from "@papit/random";

import { DIRECTIONS, distance, step, type Hex } from "./hex";
import type { Cell, Find, Game, Ground, Size } from "./types";

export const RADIUS: Record<Size, number> = { short: 10, medium: 13, long: 17 };
const LIGHTS: Record<Size, number> = { short: 9, medium: 13, long: 16 };
const YARDS: Record<Size, number> = { short: 5, medium: 7, long: 9 };
/** Out of a hundred tiles, a quarter is left open. Monsters and pirates come by size. */
const SHARE: [Find, number][] = [["wind", 17], ["fog", 17], ["shallows", 19], ["bottle", 9], ["chest", 3], ["wreck", 4], ["castaway", 3]];
/** Tiles of each monster, there's still only one of it. */
const LAIRS: Record<Size, number> = { short: 2, medium: 3, long: 4 };
const PIRATES: Record<Size, number> = { short: 2, medium: 3, long: 5 };

export const PORTS = ["Kaldhamn", "Skerrow", "Varnmouth", "Holmgat", "Tarnwick", "Brennsund"];
export const YARD_NAMES = ["Rustholm", "Tar Island", "Anvil Skerry", "Keelby", "Oakum", "Pitch Rock", "Slipway Sound", "Caulker Bay", "Hawser Holm"];

const indexes = new Map<number, Map<number, number>>();
const key = (q: number, r: number) => (q + 64) * 128 + r + 64;

/** Every hexagon of a board that wide, row by row. */
export function hexes(radius: number): Hex[] {
    const out: Hex[] = [];
    for (let r = -radius; r <= radius; r++)
        for (let q = Math.max(-radius, -r - radius); q <= Math.min(radius, -r + radius); q++) out.push({ q, r });
    return out;
}

/** Where a hexagon is in `cells`, -1 outside the board. */
export function indexOf({ radius }: Pick<Game, "radius">, { q, r }: Hex) {
    let index = indexes.get(radius);
    if (!index) indexes.set(radius, index = new Map(hexes(radius).map((hex, i) => [key(hex.q, hex.r), i])));
    return index.get(key(q, r)) ?? -1;
}
export const cellAt = (game: Pick<Game, "radius" | "cells">, hex: Hex): Cell | undefined => game.cells[indexOf(game, hex)];
export const around = (game: Pick<Game, "radius" | "cells">, hex: Hex) => DIRECTIONS.map((_, i) => cellAt(game, step(hex, i))).filter((cell): cell is Cell => !!cell);
export const placeOf = (game: Pick<Game, "cells">, ground: Ground, place: number) => game.cells.find(cell => cell.ground === ground && cell.place === place)!;
export const isHarbour = ({ ground }: Cell) => ground === "port" || ground === "yard";
/** Ships can be there. */
export const isWater = ({ ground }: Cell) => ground !== "light" && ground !== "rock";

export function makeMap(size: Size, random: Random): { radius: number; cells: Cell[] } {
    const radius = RADIUS[size];
    for (;;)
    {
        const cells: Cell[] = hexes(radius).map(hex => ({ ...hex, ground: "sea", place: -1, tile: null, up: false }));
        const board = { radius, cells }, middle = { q: 0, r: 0 };
        // a port in every corner: home and goal are as far apart for everyone
        const ports = DIRECTIONS.map((_, i) => step(middle, i, radius - 1));
        ports.forEach((hex, i) => Object.assign(cellAt(board, hex)!, { ground: "port", place: i }));
        // the mainland starts right behind a port
        for (const cell of cells) if (distance(cell, middle) === radius && ports.some(port => distance(port, cell) === 1)) cell.ground = "rock";

        const free = random.shuffle([...cells]), taken: Hex[] = [];
        const put = (ground: Ground, count: number, apart: number) => {
            for (let place = 0, i = 0; place < count && i < free.length; i++)
            {
                const cell = free[i];
                if (cell.ground !== "sea" || ports.some(port => distance(port, cell) < 3) || taken.some(other => distance(other, cell) < apart) || distance(cell, middle) >= radius) continue;
                Object.assign(cell, { ground, place: place++ });
                taken.push(cell);
            }
        };
        put("light", LIGHTS[size], 4);
        put("yard", YARDS[size], 3);
        put("rock", Math.round(cells.length * .035), 2);

        // clear water off the ports, and here and there
        for (const cell of cells) if (cell.ground === "sea" && (ports.some(port => distance(port, cell) === 1) || random.chance(.02))) cell.ground = "deep";
        const lights = cells.filter(({ ground }) => ground === "light").length, yards = cells.filter(({ ground }) => ground === "yard").length;
        if (lights < LIGHTS[size] || yards < YARDS[size] || !open(board, ports[0])) continue;

        const sea = cells.filter(({ ground }) => ground === "sea"), tiles: Find[] = [...Array<Find>(LAIRS[size]).fill("kraken"), ...Array<Find>(LAIRS[size]).fill("megalodon"), ...Array<Find>(PIRATES[size]).fill("pirates")];
        for (const [find, share] of SHARE) tiles.push(...Array<Find>(Math.round(sea.length * share / 100)).fill(find));
        while (tiles.length < sea.length) tiles.push("open");
        random.shuffle(tiles);
        // nothing with teeth right outside a port
        const near = (cell: Cell) => ports.some(port => distance(port, cell) < 4), wild = (tile: Find) => tile === "kraken" || tile === "megalodon" || tile === "pirates";
        sea.forEach((cell, i) => { cell.tile = tiles[i]; });
        for (const cell of sea)
        {
            if (!wild(cell.tile!) || !near(cell)) continue;
            const other = random.pick(sea.filter(({ tile, ...hex }) => tile === "open" && !near(hex as Cell)));
            if (other) { other.tile = cell.tile; cell.tile = "open"; }
        }
        return board;
    }
}

/** All water hangs together. */
function open(board: Pick<Game, "radius" | "cells">, from: Hex) {
    const seen = new Set([indexOf(board, from)]), queue: Hex[] = [from];
    for (const hex of queue) for (const next of around(board, hex))
    {
        const i = indexOf(board, next);
        if (seen.has(i) || !isWater(next)) continue;
        seen.add(i);
        queue.push(next);
    }
    return seen.size === board.cells.filter(isWater).length;
}
