import { bind, CustomElement, html, property } from "@papit/web-component";
import { atSea, canEnd, canMend, cellAt, current, distance, inRange, leaking, placeOf, PORTS, targets, waitsFor, type Action, type Beam, type Find, type Game, type Hex, type Option, type Order } from "@ahoy/rules";
import "@papit/button";
import "@ahoy/captains";
import type { Captains } from "@ahoy/captains";
import "@ahoy/chart";
import type { Chart } from "@ahoy/chart";
import "@ahoy/compass";
import type { Compass } from "@ahoy/compass";
import type { Die } from "@ahoy/die";
import "@ahoy/die";
import "@ahoy/encounter";
import type { Encounter } from "@ahoy/encounter";
import "@ahoy/hand";
import type { Hand } from "@ahoy/hand";
import "@ahoy/icon";
import type { IconName } from "@ahoy/icon";
import "@ahoy/shop";
import type { Shop } from "@ahoy/shop";
import "@ahoy/stat";

import sheet from "./style.css" with { type: "css" };

const BEAM: Record<Beam, string> = { line: "three tiles in a line", both: "one tile behind and two in front", curve: "three tiles curved round the island", triangle: "three tiles in a triangle", dark: "" };
const AIM: Partial<Record<Order, string>> = { kraken: "Where does the kraken go?", chum: "Where does the megalodon go?", sounding: "Which tile beside you?", wheel: "Which wind or fog?" };
const STOP: Partial<Record<Find, string>> = { bottle: "End your turn here to take the bottle: one more order.", chest: "End your turn here to take the chest: two orders and coins.", wreck: "End your turn here to search the wreck.", castaway: "End your turn here to take them aboard." };
const DROP = { deal: "Your orders", full: "Your hand is full", trade: "New orders" };
const WEATHER = { calm: "Calm", mist: "Mist", rain: "Rain", storm: "Storm" };

/**
 * What you see while playing, round the board. It has no say in the rules, it asks.
 * @element ahoy-hud
 * @fires act - an `Action`
 * @fires aim - the order that needs a place, or "" when you changed your mind
 * @fires find - a captain's index, to look there
 * @fires go - `{x, z}` to look there
 * @fires menu
 */
export class Hud extends CustomElement {
    static sheet = sheet;

    /** the order that waits for a place on the board */
    @property({ type: String, attribute: false, rerender: true }) aiming: string = "";
    /** a wind was picked, now where to */
    @property({ type: Boolean, attribute: false, rerender: true }) placing: boolean = false;
    /** something is moving, wait */
    @property({ type: Boolean, reflect: true, rerender: true }) busy: boolean = false;
    @property({ type: Boolean, attribute: false, rerender: true }) charted: boolean = false;
    @property({ type: Boolean, attribute: false, rerender: true }) rethrow: boolean = false;
    private game: Game | null = null;
    private me = -1;
    private news: { icon: IconName; title: string; text: string } | null = null;
    private read: () => void = () => undefined;

    show(game: Game, me: number) { this.game = game; this.me = me; this.requestUpdate(); }

    /** Both dice tumble, resolves when they lie still. */
    async roll(die: number, beam?: Beam) {
        const find = (kind: string) => this.shadowRoot?.querySelector<Die>(`ahoy-die[kind="${kind}"]`);
        await Promise.all([find("steps")?.roll(String(die)), beam && find("light")?.roll(beam)]);
    }

    /** Where your port is, radians clockwise from up on the screen. */
    set bearing(value: number) { const compass = this.shadowRoot?.querySelector<Compass>("ahoy-compass"); if (compass) compass.bearing = value; }

    /** A line of what happened, over the sea. */
    say(text: string, tone: "" | "bad" | "good" = "") {
        const log = this.shadowRoot?.querySelector(".log");
        if (!log) return;
        const line = document.createElement("p");
        line.textContent = text;
        line.className = tone;
        log.append(line);
        while (log.children.length > 3) log.firstElementChild!.remove();
        setTimeout(() => line.remove(), 5200);
    }

    private act(action: Action) { if (!this.busy) this.dispatchEvent(new CustomEvent("act", { detail: action })); }
    private aim(order: string) { this.aiming = order; this.placing = false; this.dispatchEvent(new CustomEvent("aim", { detail: order })); }

    @bind private handleRoll() { this.act({ type: "roll" }); }
    @bind private handleEnd() { this.act({ type: "end" }); }
    @bind private handleFire() { const [pirate] = this.game ? inRange(this.game) : []; if (pirate) this.act({ type: "fire", pirate: pirate.id }); }
    @bind private handleMenu() { this.dispatchEvent(new CustomEvent("menu")); }
    @bind private handleChart() { this.charted = !this.charted; }
    @bind private handleGo(event: Event) { this.charted = false; this.dispatchEvent(new CustomEvent("go", { detail: (event as CustomEvent).detail })); }
    @bind private handleFind(event: Event) { this.dispatchEvent(new CustomEvent("find", { detail: (event as CustomEvent).detail })); }
    @bind private handleGoal() { const { game, me } = this; if (game) { const { loaded, home, goal } = game.captains[me], port = placeOf(game, "port", loaded ? home : goal); this.dispatchEvent(new CustomEvent("go", { detail: { hex: port } })); } }
    @bind private handleAct(event: Event) { this.act((event as CustomEvent<Action>).detail); }
    @bind private handleChoose(event: Event) { this.act({ type: "choose", option: (event as CustomEvent<Option>).detail }); }
    @bind private handleCancel() { this.rethrow = false; this.aim(""); }
    @bind private handleStep() { this.rethrow = false; this.act({ type: "order", order: "reroll", which: "step" }); }
    @bind private handleLight() { this.rethrow = false; this.act({ type: "order", order: "reroll", which: "light" }); }
    @bind private handleOrder(event: Event) {
        const order = (event as CustomEvent<Order>).detail, { game } = this;
        if (!game || this.busy) return;
        const [ask] = game.asks;
        if (ask?.kind === "drop" && ask.captain === this.me) return this.act({ type: "drop", order });
        if (order === this.aiming) return this.aim("");
        const places = targets(game, order);
        if (!places) return this.say(this.why(game, order));
        if (order === "reroll" && game.turn.phase === "light") { this.aim(""); this.rethrow = true; }
        else if (order === "reroll") this.act({ type: "order", order, which: "step" });
        else if (places.length) this.aim(order);
        else this.act({ type: "order", order });
    }

    /** Why an order can't be given now. */
    private why(game: Game, order: Order) {
        const { turn } = game, captain = game.captains[this.me];
        if (waitsFor(game) !== captain || game.turn.captain !== this.me) return "Orders are for your own turn";
        if (game.asks.length) return "Answer the question first";
        if (turn.played) return "One order a turn, and you've given one";
        switch (order)
        {
            case "steam": return "You're stopped, no more steps this turn";
            case "lantern": return "That's for when fog stops you with steps left";
            case "patch": return "Your hull is whole";
            case "kraken": case "chum": return `Nobody has found the ${order === "kraken" ? "kraken" : "megalodon"} yet`;
            case "sounding": return "There's no dark tile beside you";
            case "wheel": return "No wind or fog is turned up";
            case "reroll": return turn.phase === "roll" ? "Roll the dice first" : "Only before you sail, or when you run aground";
            case "flag": return "You can raise it when pirates stop you";
        }
    }

    update() {
        super.update();
        const { game, me } = this, find = <T>(name: string) => this.shadowRoot?.querySelector(name) as T | null;
        if (!game) return undefined;
        find<Captains>("ahoy-captains")?.show(game, me);
        find<Hand>("ahoy-hand")?.show(game, me);
        find<Encounter>("ahoy-encounter")?.show(game, this.busy ? -1 : me);
        find<Shop>("ahoy-shop")?.show(game, me);
        if (this.charted) find<Chart>("ahoy-chart")?.show(game, me);
        return undefined;
    }

    /** What's close enough to hurt you when the round ends. */
    private get danger() {
        const { game, me } = this, captain = game?.captains[me];
        if (!game || !captain || captain.done !== null || !atSea(game, captain)) return "";
        const near = (hex: Hex | null) => hex ? distance(hex, captain) : 99;
        if (near(game.megalodon) === 1) return "The megalodon is beside you. It may bite when the round ends.";
        if (near(game.kraken) === 1) return "The kraken is beside you. It may take one of your crew when the round ends.";
        if (game.pirates.some(pirate => near(pirate) === 1)) return "Pirates beside you. They board when the round ends.";
        return "";
    }

    /** Stops the game to say what happened to you, until you've read it. */
    explain(icon: IconName, title: string, text: string): Promise<void> {
        this.dismiss();
        this.news = { icon, title, text };
        this.requestUpdate();
        return new Promise(read => { this.read = read; });
    }
    @bind dismiss() { this.news = null; this.requestUpdate(); this.read(); }

    /** What to do now, in a few words, and the button for it. */
    private get now() {
        const { game, me, busy } = this, line = (text: string, more: unknown = "") => html`<div class="now"><p role="status">${text}</p>${more}</div>`;
        if (!game || game.winners) return line("");
        const captain = waitsFor(game)!, { turn } = game, end = html`<pap-button size="large" variant="${turn.steps && !turn.held ? "outline" : "filled"}" @click="${this.handleEnd}">End turn</pap-button>`;
        if (game.captains[me]?.done !== null) return line("You're home. The others have this round left.");
        if (captain !== game.captains[me]) return line(`${captain.name} is at the wheel`);
        const [ask] = game.asks;
        if (!busy && ask?.kind === "drop") { const over = captain.hand.length - ask.keep; return line(`${DROP[ask.why]}. Keep ${ask.keep}: tap ${over === 1 ? "one card" : `${over} cards`} to put back.`); }
        if (busy || ask) return line("");
        if (this.rethrow) return line("Which die again?", html`<div class="pair"><pap-button @click="${this.handleStep}">Steps</pap-button><pap-button @click="${this.handleLight}">Light</pap-button><pap-button variant="clear" @click="${this.handleCancel}">Neither</pap-button></div>`);
        if (this.aiming) return line(this.placing ? "And where does it go?" : AIM[this.aiming as Order] ?? "", html`<pap-button variant="outline" @click="${this.handleCancel}">Never mind</pap-button>`);
        if (turn.phase === "roll") return line("Your turn. An order can be given before the dice, too.", html`<pap-button size="large" @click="${this.handleRoll}">Roll the dice</pap-button>`);
        if (turn.phase === "light") return line(turn.beam === "dark" ? "Dark: tap a lighthouse to put out, the tiles round it turn face down again." : `Light: turn up ${BEAM[turn.beam!]}. Tap a lighthouse, or where it should shine.`);
        const fire = inRange(game).length ? html`<pap-button variant="outline" @click="${this.handleFire}">Fire at the pirates</pap-button>` : "";
        if (!canEnd(game)) return line("The wind carries you on. Tap where it takes you.", fire);
        const afloat = STOP[cellAt(game, captain)!.tile ?? "open"];
        if (afloat) return line(`${afloat}${turn.steps && !turn.held ? ` Or sail on, ${turn.steps} left.` : ""}`, html`${fire}${end}`);
        if (canMend(game)) return line("She stays in the yard until the hull is whole. One hole a turn.", html`${fire}${end}`);
        return line(turn.held ? "No further this turn" : turn.steps ? `${turn.steps} ${turn.steps === 1 ? "step" : "steps"} left. Tap a bright tile.` : "Out of steps", html`${fire}${end}`);
    }

    render() {
        const { game, me } = this, captain = game?.captains[me], { news, danger } = this;
        if (!game || !captain) return html`<div></div>`;
        const to = captain.loaded ? captain.home : captain.goal, [ask] = game.asks, choosing = ask?.kind === "drop" && ask.captain === me, mine = choosing || current(game) === captain;
        return html`
            <div class="top">
                <button type="button" class="goal" title="Look there" @click="${this.handleGoal}"><ahoy-compass to="${PORTS[to]}" far="${String(distance(captain, placeOf(game, "port", to)))}"></ahoy-compass>${captain.loaded ? html`<span><ahoy-icon name="cargo"></ahoy-icon> ${leaking(captain) ? "Mend at a shipyard to win" : "Cargo aboard, go home"}</span>` : ""}</button>
                <ahoy-captains @find="${this.handleFind}"></ahoy-captains>
            </div>
            <div class="right">
                <div class="tools"><span class="round">${`Round ${game.round}, ${WEATHER[game.weather].toLowerCase()}`}</span><button type="button" aria-label="Sea chart" title="Sea chart" aria-pressed="${String(this.charted)}" @click="${this.handleChart}"><ahoy-icon name="chart"></ahoy-icon></button><button type="button" aria-label="Menu" title="Menu" @click="${this.handleMenu}"><ahoy-icon name="cog"></ahoy-icon></button></div>
                <ahoy-shop hidden="hidden" @act="${this.handleAct}"></ahoy-shop>
            </div>
            <div class="log" role="log"></div>
            ${this.charted ? html`<div class="sheet"><ahoy-chart @go="${this.handleGo}"></ahoy-chart><pap-button variant="filled" @click="${this.handleChart}">Close the chart</pap-button></div>` : ""}
            ${news ? html`<section class="news" role="alertdialog" aria-label="${news.title}"><ahoy-icon name="${news.icon}"></ahoy-icon><h2>${news.title}</h2><p>${news.text}</p><pap-button @click="${this.dismiss}">Carry on</pap-button></section>` : ""}
            <ahoy-encounter hidden="hidden" @choose="${this.handleChoose}"></ahoy-encounter>
            <div class="${`bottom${mine ? " mine" : ""}${choosing ? " choosing" : ""}`}">
                <ahoy-hand chosen="${this.aiming}" @order="${this.handleOrder}"></ahoy-hand>
                <div class="helm">
                    <div class="mine-stats"><ahoy-stat icon="hull" label="Hull" value="${String(captain.hull)}" of="${String(captain.hullMax)}" low="${String(captain.hull === 1)}"></ahoy-stat><ahoy-stat icon="crew" label="Crew" value="${String(captain.crew)}" low="${String(captain.crew <= 2)}"></ahoy-stat><ahoy-stat icon="coins" label="Coins" value="${String(captain.coins)}"></ahoy-stat><ahoy-stat icon="balls" label="Cannonballs" value="${String(captain.balls)}"></ahoy-stat></div>
                    ${danger ? html`<p class="danger">${danger}</p>` : ""}
                    <div class="dice"><ahoy-die kind="light"></ahoy-die><ahoy-die kind="steps"></ahoy-die>${this.now}</div>
                </div>
            </div>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-hud": Hud } }
