import { bind, CustomElement, html } from "@papit/web-component";
import { canMend, canTrade, cellAt, current, inHarbour, offer, PORTS, YARD_NAMES, type Action, type Game, type Goods } from "@ahoy/rules";
import "@papit/button";
import "@ahoy/icon";
import "@ahoy/stat";
import type { IconName } from "@ahoy/icon";

import sheet from "./style.css" with { type: "css" };

const GOODS: Record<Goods, { icon: IconName; name: string; what: string }> = {
    repair: { icon: "patch", name: "Mend a hole", what: "Right away" },
    crew: { icon: "crew", name: "Hire a hand", what: "Two or fewer sail slowly" },
    balls: { icon: "balls", name: "Two cannonballs", what: "For pirates" },
    engine: { icon: "engine", name: "Better engine", what: "One more step, every turn" },
    plating: { icon: "plating", name: "Iron plating", what: "One more hull" },
    searchlight: { icon: "searchlight", name: "Searchlight", what: "Turns up what's round you" },
};

/**
 * What a harbour sells, when you lie in one.
 * @element ahoy-shop
 * @fires act - the action
 */
export class Shop extends CustomElement {
    static sheet = sheet;
    private game: Game | null = null;

    show(game: Game, me: number) {
        this.game = game;
        this.hidden = game.turn.captain !== me || !inHarbour(game);
        this.requestUpdate();
    }

    private act(action: Action) { this.dispatchEvent(new CustomEvent("act", { detail: action })); }
    @bind private handleBuy(event: Event) {
        const button = event.currentTarget as HTMLElement;
        if (button.getAttribute("aria-disabled") !== "true") this.act({ type: "buy", goods: button.dataset.goods as Goods });
    }
    @bind private handleMend() { this.act({ type: "mend" }); }
    @bind private handleTrade() { this.act({ type: "trade" }); }

    render() {
        const { game } = this;
        if (!game || this.hidden) return html`<section></section>`;
        const captain = current(game), cell = cellAt(game, captain)!;
        return html`<section>
            <header><h2>${(cell.ground === "port" ? PORTS : YARD_NAMES)[cell.place] ?? "Harbour"}</h2><ahoy-stat icon="coins" label="Coins" value="${String(captain.coins)}"></ahoy-stat></header>
            <ul>${(Object.keys(GOODS) as Goods[]).map(goods => ({ goods, cost: offer(game, goods) })).filter(({ cost }) => cost !== null).map(({ goods, cost }) => html`
                <li key="${goods}"><button type="button" data-goods="${goods}" aria-disabled="${String(cost! > captain.coins)}" @click="${this.handleBuy}"><ahoy-icon name="${GOODS[goods].icon}"></ahoy-icon><span><strong>${GOODS[goods].name}</strong>${GOODS[goods].what}</span><b>${String(cost)}</b></button></li>`)}</ul>
            ${canMend(game) ? html`<pap-button variant="outline" @click="${this.handleMend}">Stay this turn and mend one hole</pap-button>` : ""}
            ${canTrade(game) ? html`<pap-button variant="outline" @click="${this.handleTrade}">Draw three orders, put three back</pap-button>` : ""}
        </section>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-shop": Shop } }
