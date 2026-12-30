import { distance, same, type Hex } from "./hex";
import { atSea, canEnd, canEnter, canMend, current, free, inHarbour, inRange, inYard, leaking, least, monsterAt, moves, offer, options, price, shines, targets } from "./look";
import { around, cellAt, indexOf, isHarbour, isWater, placeOf } from "./map";
import type { Action, Captain, Cell, Game, Option } from "./types";

/** What a captain who can only see what's turned up would do. Never looks under a tile. */
export function think(game: Game): Action {
    const [ask] = game.asks;
    if (ask?.kind === "drop") return { type: "drop", order: least(game.captains[ask.captain].hand) };
    if (ask) return { type: "choose", option: answer(game) };
    const { turn } = game, captain = current(game);
    if (turn.phase === "roll") return { type: "roll" };
    const target = heading(game, captain), route = path(game, captain, target);
    if (turn.phase === "light") return shine(game, captain, route);

    if (inHarbour(game))
    {
        const spare = (goods: Parameters<typeof price>[1], keep: number) => { const cost = offer(game, goods); return cost !== null && captain.coins >= cost + keep; };
        if (spare("repair", 0)) return { type: "buy", goods: "repair" };
        if (canMend(game)) return { type: "mend" };
        if (captain.crew <= 2 && spare("crew", 0)) return { type: "buy", goods: "crew" };
        if (spare("engine", 1)) return { type: "buy", goods: "engine" };
        if (captain.balls < 1 && spare("balls", 3)) return { type: "buy", goods: "balls" };
    }
    const [pirate] = inRange(game);
    if (pirate) return { type: "fire", pirate: pirate.id };

    const has = (order: Parameters<typeof targets>[1]) => targets(game, order) !== null;
    if (has("patch")) return { type: "order", order: "patch" };
    if (turn.held && turn.lost > 0 && has("lantern")) return { type: "order", order: "lantern" };
    const [next] = route, cell = next && cellAt(game, next);
    if (cell && turn.steps === 0 && !turn.held && has("steam") && (!cell.tile || (cell.up && cell.tile !== "shallows"))) return { type: "order", order: "steam" };
    for (const order of ["kraken", "chum"] as const)
    {
        if (!has(order) || turn.steps > 0) continue;
        const at = trouble(game, captain);
        if (at) return { type: "order", order, at };
    }
    if (next && turn.steps > 0 && !turn.held && canEnter(game, next)) return { type: "sail", to: { q: next.q, r: next.r } };
    if (canEnd(game)) return { type: "end" };
    // the wind takes you somewhere
    const [away] = moves(game).map(hex => ({ hex, far: distance(hex, target) + (cellAt(game, hex)!.tile === "wind" && cellAt(game, hex)!.up ? 9 : COST[(cellAt(game, hex)!.up && cellAt(game, hex)!.tile) || "open"] ?? 1) })).sort((a, b) => a.far - b.far);
    return { type: "sail", to: { q: away.hex.q, r: away.hex.r } };
}

function heading(game: Game, captain: Captain): Hex {
    const place = placeOf(game, "port", captain.loaded ? captain.home : captain.goal);
    // home counts only with a whole hull, and only a yard mends it
    if (inYard(game) || !(captain.loaded ? leaking(captain) : captain.hull < 2)) return place;
    return game.cells.filter(({ ground }) => ground === "yard").sort((a, b) => distance(a, captain) - distance(b, captain))[0];
}

const COST: Partial<Record<NonNullable<Cell["tile"]>, number>> = { wind: .5, fog: 2.6, shallows: 9, kraken: 40, megalodon: 40, pirates: 12, bottle: .9, chest: .8, wreck: .9, castaway: .9 };

/** Cheapest way there, without the hexagon it starts on. */
function path(game: Game, from: Hex, to: Hex): Hex[] {
    const start = indexOf(game, from), goal = indexOf(game, to), cost = new Map([[start, 0]]), back = new Map<number, number>(), open = new Set([start]);
    while (open.size)
    {
        let at = -1;
        for (const i of open) if (at < 0 || cost.get(i)! < cost.get(at)!) at = i;
        if (at === goal) break;
        open.delete(at);
        for (const cell of around(game, game.cells[at]))
        {
            const i = indexOf(game, cell);
            if (!isWater(cell) || monsterAt(game, cell) || (isHarbour(cell) && i !== goal)) continue;
            // ships count wherever they are, or two winds side by side could send it back and forth for ever
            if (!canEnter(game, cell)) continue;
            const danger = around(game, cell).some(hex => monsterAt(game, hex)) ? 2 : 0;
            const sum = cost.get(at)! + danger + (!cell.tile ? 1 : cell.up ? COST[cell.tile] ?? 1 : 1.9);
            if (sum >= (cost.get(i) ?? Infinity)) continue;
            cost.set(i, sum);
            back.set(i, at);
            open.add(i);
        }
    }
    const out: Hex[] = [];
    for (let i = goal; i !== start && back.has(i); i = back.get(i)!) out.unshift(game.cells[i]);
    return out;
}

function shine(game: Game, captain: Captain, route: Hex[]): Action {
    const dark = game.turn.beam === "dark", others = game.captains.filter(other => other !== captain && other.done === null);
    const worth = (index: number) => {
        const cell = game.cells[index];
        if (!dark) return Math.max(.1, 6 - Math.min(...route.slice(0, 7).map((hex, i) => distance(hex, cell) * 2 + i * .5), 6));
        const mine = distance(cell, captain) < 5 ? -3 : 0;
        return mine + (others.some(other => distance(other, cell) < 5) ? 2 : .2);
    };
    let best = shines(game)[0], most = -Infinity;
    for (const option of shines(game))
    {
        const value = option.cells.reduce((sum, i) => sum + worth(i), 0);
        if (value > most) { most = value; best = option; }
    }
    return { type: "light", at: best.at, direction: best.direction };
}

/** Right ahead of whoever is closest to winning, and not near yourself. */
function trouble(game: Game, captain: Captain): Hex | null {
    const left = (other: Captain) => distance(other, placeOf(game, "port", other.loaded ? other.home : other.goal)) + (other.loaded ? 0 : 100);
    const [leader] = game.captains.filter(other => other !== captain && atSea(game, other)).sort((a, b) => left(a) - left(b));
    if (!leader || left(leader) > left(captain)) return null;
    const ahead = path(game, leader, placeOf(game, "port", leader.loaded ? leader.home : leader.goal)).slice(0, 3).find(hex => free(game, hex) && distance(hex, captain) > 3 && !same(hex, captain));
    return ahead ? { q: ahead.q, r: ahead.r } : null;
}

function answer(game: Game): Option {
    const [ask] = game.asks, captain = game.captains[ask.captain], able = (option: Option) => options(game).some(choice => choice.option === option && choice.able);
    if (ask.kind === "aground") return able("roll") ? "roll" : able("reroll") && ask.roll !== 1 ? "reroll" : "accept";
    if (ask.kind !== "pirates") return captain.crew <= 3 ? "rescue" : "leave";
    if (able("flag")) return "flag";
    if (able("fight") && !(leaking(captain) && captain.hull === 1)) return "fight";
    return able("pay") && captain.coins > ask.toll ? "pay" : "run";
}
