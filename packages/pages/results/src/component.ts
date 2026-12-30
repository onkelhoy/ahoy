import { bind, CustomElement, html } from "@papit/web-component";
import { leaking, type Game } from "@ahoy/rules";
import "@papit/button";
import type { Confetti } from "@papit/confetti";
import "@papit/confetti";
import "@ahoy/icon";
import "@ahoy/stat";

import sheet from "./style.css" with { type: "css" };

/**
 * Who came home, and how.
 * @element ahoy-results
 * @fires again @fires leave
 */
export class Results extends CustomElement {
    static sheet = sheet;
    private game: Game | null = null;
    private me = -1;
    private host = true;

    show(game: Game, me: number, host: boolean) {
        this.game = game; this.me = me; this.host = host;
        this.hidden = false;
        this.requestUpdate();
        if (game.winners?.includes(game.captains[me]?.id)) setTimeout(() => this.shadowRoot?.querySelector<Confetti>("pap-confetti")?.play({ amount: 90, placement: "top" }), 300);
    }

    @bind private handleAgain() { this.dispatchEvent(new CustomEvent("again")); }
    @bind private handleLeave() { this.dispatchEvent(new CustomEvent("leave")); }

    render() {
        const { game, me } = this;
        if (!game?.winners) return html`<main></main>`;
        const won = game.captains.filter(({ id }) => game.winners!.includes(id)), mine = won.includes(game.captains[me]);
        const order = [...game.captains].sort((a, b) => Number(won.includes(b)) - Number(won.includes(a)) || (a.done ?? 99) - (b.done ?? 99) || Number(b.loaded) - Number(a.loaded) || b.coins - a.coins);
        return html`<pap-confetti></pap-confetti><main>
            <h1>${mine ? won.length > 1 ? "Home, side by side" : "Home, and first" : `${won.map(({ name }) => name).join(" and ")} made it home`}</h1>
            <p>${mine ? `The cargo is ashore after ${game.round} rounds. The harbour buys you a drink.` : `It took ${game.round} rounds. The sea has the rest of you a while longer.`}</p>
            <ol>${order.map(captain => html`<li key="${captain.id}" class="${captain === game.captains[me] ? "me" : ""}"><strong>${captain.name}</strong><span>${captain.done !== null ? `Home in round ${captain.done}` : captain.loaded ? leaking(captain) ? "Loaded, but leaking" : "On the way home" : "Still outward bound"}</span><ahoy-stat icon="crew" label="Crew" value="${String(captain.crew)}"></ahoy-stat><ahoy-stat icon="coins" label="Coins" value="${String(captain.coins)}"></ahoy-stat></li>`)}</ol>
            ${this.host ? html`<pap-button size="large" @click="${this.handleAgain}">Sail again</pap-button>` : html`<p>The host can cast off again.</p>`}
            <pap-button variant="clear" @click="${this.handleLeave}">Back to the menu</pap-button>
        </main>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-results": Results } }
