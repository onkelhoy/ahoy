import type { Hex } from "./hex";

export type Size = "short" | "medium" | "long";
/** What a hexagon is. `deep` is open water without a tile. */
export type Ground = "sea" | "deep" | "port" | "yard" | "light" | "rock";
/** What a tile hides. */
export type Find = "open" | "wind" | "fog" | "shallows" | "bottle" | "chest" | "wreck" | "castaway" | "kraken" | "megalodon" | "pirates";
export type Cell = Hex & { ground: Ground; /** which port, yard or lighthouse */ place: number; tile: Find | null; up: boolean };

export type Monster = "kraken" | "megalodon";
export type Order = "steam" | "kraken" | "chum" | "sounding" | "lantern" | "patch" | "wheel" | "reroll" | "flag";
export type Beam = "line" | "both" | "curve" | "triangle" | "dark";
export type Weather = "calm" | "mist" | "rain" | "storm";
export type Goods = "repair" | "crew" | "balls" | "engine" | "plating" | "searchlight";

export type Captain = Hex & {
    id: string;
    name: string;
    /** 0..5, also which port is home */
    colour: number;
    bot: boolean;
    home: number;
    goal: number;
    /** has the cargo, on the way home */
    loaded: boolean;
    hull: number;
    hullMax: number;
    crew: number;
    coins: number;
    balls: number;
    hand: Order[];
    engine: number;
    searchlight: boolean;
    plated: boolean;
    /** rounds to sit out */
    skip: number;
    /** the round they came home in */
    done: number | null;
    /** ports where orders were traded already */
    traded: number[];
};

export type Pirate = Hex & { id: number };
export type Phase = "roll" | "light" | "sail";
export type Turn = {
    captain: number;
    phase: Phase;
    die: number;
    beam: Beam | null;
    steps: number;
    /** an order was played */
    played: boolean;
    /** fog doesn't hold you */
    lantern: boolean;
    /** steps from orders, they stay when the die is thrown again */
    extra: number;
    /** on a wind: it has to carry you one step on */
    blown: boolean;
    /** sailed already: too late to stay and mend, or to roll the steps again */
    moved: boolean;
    /** fog, ground or a quay: no more sailing this turn */
    held: boolean;
    /** steps the fog took, a lantern gives them back */
    lost: number;
};

/** Someone has to choose before the game goes on. */
export type Ask =
    /** `roll` 0: the die has to be thrown first */
    | { kind: "aground"; captain: number; roll: number; from: Hex }
    /** too many orders in hand, put some back until `keep` are left */
    | { kind: "drop"; captain: number; keep: number; why: "deal" | "full" | "trade" }
    | { kind: "pirates"; captain: number; pirate: number; toll: number; /** they were waiting in the yard */ ashore: boolean }
    | { kind: "overboard"; captain: number };
export type Option = "roll" | "accept" | "reroll" | "pay" | "fight" | "run" | "flag" | "rescue" | "leave";

export type Game = {
    size: Size;
    radius: number;
    seed: number;
    random: [number, number, number, number];
    cells: Cell[];
    captains: Captain[];
    turn: Turn;
    round: number;
    /** the first one has to be answered before the game goes on */
    asks: Ask[];
    weather: Weather;
    kraken: Hex | null;
    megalodon: Hex | null;
    pirates: Pirate[];
    /** ids handed out */
    met: number;
    /** lighthouse with the keeper, and the one that's put out */
    keeper: number | null;
    dark: number | null;
    deck: Order[];
    discard: Order[];
    winners: string[] | null;
};

export type Action =
    | { type: "roll" }
    /** `at` is the lighthouse, by place */
    | { type: "light"; at: number; direction: number }
    | { type: "sail"; to: Hex }
    | { type: "fire"; pirate: number }
    /** `at` for a monster, a sounding or where the tile goes, `from` the tile that moves */
    | { type: "order"; order: Order; at?: Hex; from?: Hex; which?: "step" | "light" }
    | { type: "choose"; option: Option }
    /** the answer to a `drop` */
    | { type: "drop"; order: Order }
    | { type: "buy"; goods: Goods }
    /** stay in harbour a round, one hole mended */
    | { type: "mend" }
    /** three new orders for the ones in hand */
    | { type: "trade" }
    | { type: "end" };

/** What happened, in order, for whoever shows it. `captain` is an index. */
export type Happening =
    | { type: "turn"; captain: number }
    | { type: "round"; round: number }
    | { type: "rolled"; captain: number; die: number; beam: Beam; steps: number }
    | { type: "lit"; at: number; direction: number; beam: Beam; cells: number[]; up: boolean }
    | { type: "sailed"; captain: number; from: Hex; to: Hex; how: "sail" | "back" | "tow" }
    | { type: "turned"; cells: number[]; up: boolean }
    | { type: "found"; captain: number; what: Find; amount: number; at: Hex }
    | { type: "aground"; captain: number; roll: number }
    | { type: "stuck"; captain: number }
    | { type: "hull"; captain: number; change: number; hull: number }
    | { type: "crew"; captain: number; change: number; how: "hired" | "found" | "storm" | "pirates" | "kraken" | "megalodon" | "rescued" }
    | { type: "coins"; captain: number; change: number }
    | { type: "overboard"; captain: number }
    | { type: "surfaced"; monster: Monster; at: Hex }
    | { type: "swam"; monster: Monster; from: Hex | null; to: Hex; dive: boolean }
    | { type: "attack"; monster: Monster; captain: number }
    | { type: "pirates"; captain: number; pirate: number; at: Hex }
    | { type: "prowled"; pirate: number; from: Hex; to: Hex; dive: boolean }
    | { type: "fired"; captain: number; pirate: number; at: Hex; hit: boolean }
    | { type: "sunk"; pirate: number; at: Hex }
    | { type: "boarded"; captain: number }
    | { type: "escaped"; captain: number }
    | { type: "wrecked"; captain: number }
    | { type: "docked"; captain: number; ground: "port" | "yard"; place: number }
    | { type: "loaded"; captain: number }
    | { type: "leaking"; captain: number }
    | { type: "home"; captain: number }
    | { type: "bought"; captain: number; goods: Goods }
    | { type: "mended"; captain: number }
    | { type: "ordered"; captain: number; order: Order }
    | { type: "moved"; tile: Find; from: Hex; to: Hex }
    | { type: "weather"; weather: Weather }
    | { type: "over"; winners: string[] };
