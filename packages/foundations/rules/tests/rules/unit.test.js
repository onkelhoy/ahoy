import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cellAt, distance, fromWorld, isWater, moves, newGame, reach, pack, unpack, placeOf, play, same, shines, think, toWorld, current } from "@ahoy/rules";

const seats = count => Array.from({ length: count }, (_, i) => ({ id: `c${i}`, name: `Captain ${i}`, bot: true }));
const start = (seed = 1, count = 2, size = "short") => newGame(size, seats(count), seed);

/** A captain about to sail onto a tile of that kind, with nothing else around. */
function beside(tile, seed = 3) {
    const game = start(seed);
    for (const cell of game.cells) if (cell.tile) { cell.tile = "open"; cell.up = true; }
    const cell = game.cells.find(c => c.ground === "sea" && distance(c, { q: 0, r: 0 }) < 3 && game.cells.some(o => o.ground === "sea" && distance(o, c) === 1));
    const from = game.cells.find(o => o.ground === "sea" && distance(o, cell) === 1);
    cell.tile = tile; cell.up = false;
    const captain = current(game);
    captain.q = from.q; captain.r = from.r; captain.hand = [];
    game.weather = "calm";
    Object.assign(game.turn, { phase: "sail", steps: 3, die: 2, beam: "line" });
    return { game, captain, cell, from };
}

describe("hexagons", () => {
    it("finds its way back from the ground", () => {
        for (let q = -5; q < 6; q++) for (let r = -5; r < 6; r++) {
            const [x, z] = toWorld({ q, r });
            assert.ok(same(fromWorld(x + .4, z - .4), { q, r }));
        }
    });
});

describe("the map", () => {
    it("gives everyone the same distance, and the same map for the same seed", () => {
        for (const size of ["short", "medium", "long"]) {
            const game = start(7, 6, size), far = game.captains.map(c => distance(placeOf(game, "port", c.home), placeOf(game, "port", c.goal)));
            assert.equal(new Set(far).size, 1);
            assert.deepEqual(game, start(7, 6, size));
        }
    });
    it("has a tile on every sea hexagon and none elsewhere", () => {
        for (const cell of start(4).cells) assert.equal(cell.tile !== null, cell.ground === "sea");
    });
});

describe("the light", () => {
    it("is three tiles in any direction, dark is all six round it", () => {
        const at = { q: 0, r: 0 }, far = beam => reach(beam, at, 2).map(hex => distance(at, hex)).sort().join("");
        assert.deepEqual(["line", "both", "curve", "triangle", "dark"].map(far), ["123", "112", "111", "112", "111111"]);
        assert.equal(new Set(reach("both", at, 0).map(({ r }) => r)).size, 1);
    });
});

describe("a monster in the way", () => {
    it("can only be steered once it's been found", () => {
        const game = start(3);
        game.captains[0].hand = ["kraken", "chum"];
        Object.assign(game.turn, { captain: 0, phase: "sail", steps: 2, played: false });
        const at = game.cells.find(({ ground, q, r }) => ground === "sea" && Math.abs(q) + Math.abs(r) < 6);
        assert.equal(play(game, { type: "order", order: "kraken", at }), null);
        game.kraken = { q: 9, r: -3 };
        assert.ok(play(game, { type: "order", order: "kraken", at: { q: at.q, r: at.r } }));
        assert.deepEqual(game.kraken, { q: at.q, r: at.r });
        assert.equal(game.megalodon, null);
    });

    it("can't be sailed onto, beside it you go on", () => {
        const game = start(3), me = game.captains[0], middle = { q: 0, r: 0 };
        for (const cell of game.cells) if (distance(cell, middle) < 5) Object.assign(cell, { ground: "deep", tile: null, place: -1 });
        Object.assign(me, { q: 3, r: 0 });
        game.kraken = { q: 0, r: 0 };
        Object.assign(game.turn, { captain: 0, phase: "sail", steps: 4 });
        assert.ok(play(game, { type: "sail", to: { q: 2, r: 0 } }) && !game.turn.held);
        assert.ok(play(game, { type: "sail", to: { q: 1, r: 0 } }));
        assert.ok(moves(game).length && !moves(game).some(({ q, r }) => !q && !r));
        assert.equal(play(game, { type: "sail", to: middle }), null);
    });
});

describe("packing", () => {
    it("comes out the same, and small enough to send", () => {
        const game = start(9, 6, "long");
        for (let i = 0; i < 60; i++) play(game, think(game));
        const text = JSON.stringify(pack(game));
        assert.deepEqual(unpack(JSON.parse(text)), game);
        assert.ok(text.length < 8000, `${text.length}`);
        assert.equal(unpack({ size: "long", cells: "xx" }), null);
        assert.equal(unpack(null), null);
    });
});

describe("a turn", () => {
    it("rolls, lights, sails and ends", () => {
        const game = start(5);
        assert.equal(play(game, { type: "end" }), null);
        const [rolled] = play(game, { type: "roll" });
        assert.equal(rolled.type, "rolled");
        assert.equal(game.turn.steps, rolled.die);
        if (game.turn.phase === "light") {
            const [{ at, direction, cells }] = shines(game), up = game.turn.beam !== "dark";
            play(game, { type: "light", at, direction });
            assert.ok(cells.every(i => game.cells[i].up === up));
        }
        assert.equal(game.turn.phase, "sail");
        const [to] = moves(game);
        assert.ok(isWater(cellAt(game, to)));
        assert.equal(play(game, { type: "sail", to: { q: 99, r: 0 } }), null);
        assert.ok(play(game, { type: "sail", to }));
        assert.ok(play(game, { type: "end" }));
        assert.equal(game.turn.captain, 1);
    });
});

describe("tiles", () => {
    it("wind gives a step, and it has to be taken", () => {
        const { game, cell, from } = beside("wind");
        game.turn.steps = 1;
        play(game, { type: "sail", to: cell });
        assert.equal(game.turn.steps, 1);
        assert.equal(play(game, { type: "end" }), null);
        assert.ok(play(game, { type: "sail", to: from }));
        assert.ok(play(game, { type: "end" }));
    });
    it("a bottle and a chest are yours when you stop there", () => {
        for (const [tile, orders] of [["bottle", 1], ["chest", 2]]) {
            const { game, cell, captain, from } = beside(tile);
            captain.hand = ["steam", "steam", "patch"];
            play(game, { type: "sail", to: cell });
            assert.equal(captain.hand.length, 3);
            play(game, { type: "sail", to: from });
            assert.equal(cell.tile, tile);
            play(game, { type: "sail", to: cell });
            play(game, { type: "end" });
            assert.equal(captain.hand.length, 3 + orders);
            assert.equal(cell.tile, null);
        }
    });
    it("fog stops you, a lantern gives the steps back", () => {
        const { game, cell, captain } = beside("fog");
        captain.hand = ["lantern"];
        play(game, { type: "sail", to: cell });
        assert.equal(moves(game).length, 0);
        assert.ok(play(game, { type: "order", order: "lantern" }));
        assert.equal(game.turn.steps, 2);
    });
    it("shallows: back off, stuck or a leak", () => {
        const seen = new Set();
        for (let seed = 1; seed < 40; seed++) {
            const { game, cell, from, captain } = beside("shallows", seed);
            assert.ok(!play(game, { type: "sail", to: cell }).some(({ type }) => type === "aground"));
            assert.equal(play(game, { type: "end" }), null);
            const { roll } = play(game, { type: "choose", option: "roll" }).find(({ type }) => type === "aground");
            seen.add(roll);
            assert.equal(same(captain, from), roll === 1);
            assert.equal(captain.skip, roll === 2 ? 1 : 0);
            assert.equal(captain.hull, roll === 3 ? 2 : 3);
            assert.equal(moves(game).length, 0);
        }
        assert.deepEqual([...seen].sort(), [1, 2, 3]);
    });
    it("aground can be thrown again with the order, once", () => {
        const { game, cell, captain } = beside("shallows");
        captain.hand = ["reroll"];
        play(game, { type: "sail", to: cell });
        play(game, { type: "choose", option: "roll" });
        assert.equal(game.asks[0].kind, "aground");
        assert.ok(play(game, { type: "choose", option: "reroll" }));
        assert.equal(game.asks.length, 0);
        assert.equal(captain.hand.length, 0);
    });
    it("a monster throws you back, leaking, and stays", () => {
        const { game, cell, from, captain } = beside("kraken");
        play(game, { type: "sail", to: cell });
        assert.ok(same(captain, from) && same(game.kraken, cell));
        assert.equal(captain.hull, 2);
    });
    it("pirates wait for an answer", () => {
        const { game, cell, captain } = beside("pirates");
        play(game, { type: "sail", to: cell });
        assert.equal(game.asks[0].kind, "pirates");
        assert.equal(play(game, { type: "end" }), null);
        assert.ok(play(game, { type: "choose", option: "pay" }));
        assert.equal(captain.coins, 1);
        assert.equal(game.asks.length, 0);
    });
    it("hull 0 is towed in, not out", () => {
        const { game, cell, captain } = beside("megalodon");
        captain.hull = 1;
        play(game, { type: "sail", to: cell });
        assert.equal(captain.hull, 1);
        assert.ok(["port", "yard"].includes(cellAt(game, captain).ground));
    });
});

describe("official rules", () => {
    it("deals five, you keep three", () => {
        const game = newGame("short", [{ id: "a", name: "A" }, { id: "b", name: "B", bot: true }], 4), [me, bot] = game.captains;
        assert.deepEqual([me.hand.length, bot.hand.length], [5, 3]);
        assert.equal(play(game, { type: "roll" }), null);
        for (let i = 0; i < 2; i++) assert.ok(play(game, { type: "drop", order: me.hand[0] }));
        assert.equal(me.hand.length, 3);
        assert.ok(play(game, { type: "roll" }));
    });
    it("lets you play one order before the dice, and the step still counts", () => {
        const game = start(5), me = current(game);
        me.hand = ["steam", "steam", "patch"];
        assert.ok(play(game, { type: "order", order: "steam" }));
        assert.equal(play(game, { type: "order", order: "steam" }), null);
        const [rolled] = play(game, { type: "roll" });
        assert.equal(game.turn.steps, rolled.die + 1);
    });
    it("lets you play an order while you're stuck, but no extra step", () => {
        const game = start(5), me = current(game);
        Object.assign(me, { skip: 1, hull: 2, hand: ["steam", "patch"] });
        play(game, { type: "roll" });
        assert.equal(play(game, { type: "order", order: "steam" }), null);
        assert.ok(play(game, { type: "order", order: "patch" }));
        assert.equal(me.hull, 3);
        assert.equal(moves(game).length, 0);
    });
    it("mends one hole a round in a yard, and keeps you there until it's done", () => {
        const { game, captain } = beside("open"), yard = game.cells.find(({ ground }) => ground === "yard");
        Object.assign(captain, { q: yard.q, r: yard.r, hull: 1 });
        assert.equal(moves(game).length, 0);
        play(game, { type: "end" });
        assert.equal(captain.hull, 2);
    });
    it("doesn't mend in a port", () => {
        const { game, captain } = beside("open"), port = placeOf(game, "port", captain.goal), next = game.cells.find(c => isWater(c) && distance(c, port) === 1);
        Object.assign(captain, { q: next.q, r: next.r, hull: 1 });
        play(game, { type: "sail", to: port });
        assert.equal(captain.hull, 1);
        assert.equal(captain.loaded, true);
    });
    it("leaves a monster where it is until someone moves it", () => {
        const game = start(8, 3);
        game.kraken = null; game.megalodon = null;
        for (const cell of game.cells) if (cell.tile === "kraken" || cell.tile === "megalodon") cell.tile = "open";
        const at = game.cells.find(({ ground, q, r }) => ground === "sea" && !q && Math.abs(r) < 4);
        game.megalodon = { q: at.q, r: at.r };
        for (const c of game.captains) c.hand = c.hand.filter(order => order !== "chum");
        game.deck = game.deck.filter(order => order !== "chum");
        while (game.round < 6 && !game.winners) play(game, think(game));
        assert.deepEqual(game.megalodon, { q: at.q, r: at.r });
    });
});

describe("coming home", () => {
    const arrive = hull => {
        const game = start(6), captain = current(game), port = placeOf(game, "port", captain.home);
        const cell = game.cells.find(c => c.ground === "deep" && distance(c, port) === 1);
        Object.assign(captain, { q: cell.q, r: cell.r, loaded: true, hull, hand: [], coins: 0 });
        Object.assign(game.turn, { phase: "sail", steps: 2 });
        const out = play(game, { type: "sail", to: port });
        return { game, captain, out };
    };
    it("whole wins once the round is played out", () => {
        const { game, captain } = arrive(3);
        assert.equal(captain.done, 1);
        assert.equal(game.winners, null);
        play(game, { type: "roll" });
        while (!game.winners) assert.ok(play(game, think(game)));
        assert.deepEqual(game.winners, [captain.id]);
    });
    it("leaking has to be mended first", () => {
        const { captain, out } = arrive(1);
        assert.equal(captain.done, null);
        assert.ok(out.some(({ type }) => type === "leaking"));
    });
});

describe("bots", () => {
    it("always make an allowed move and get home", () => {
        const rounds = { short: [], medium: [], long: [] };
        for (const size of Object.keys(rounds)) for (let seed = 1; seed <= 25; seed++) {
            const game = start(seed, 1 + seed % 6, size);
            let actions = 0;
            while (!game.winners) {
                const action = think(game);
                assert.ok(play(game, action), `seed ${seed}: ${JSON.stringify(action)}`);
                assert.ok(++actions < 20000, `seed ${seed} ${size} never ends`);
                for (const c of game.captains) assert.ok(c.hull > 0 && c.hull <= c.hullMax && c.coins >= 0 && c.crew >= 0 && c.hand.length <= 7);
            }
            rounds[size].push(game.round);
        }
        for (const [size, all] of Object.entries(rounds)) console.log(size, "rounds", Math.min(...all), "to", Math.max(...all), "middle", all.sort((a, b) => a - b)[12]);
    });
});
