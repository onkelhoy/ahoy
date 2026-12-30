import { CustomElement, html } from "@papit/web-component";
import { PORTS, waitsFor, type Game } from "@ahoy/rules";
import "@ahoy/icon";
import "@ahoy/stat";

import sheet from "./style.css" with { type: "css" };

/** Funnels of the six shipping lines, by colour. */
export const PAINT = ["#b04a38", "#3f749e", "#d0a03c", "#4d8a68", "#8d6a9c", "#c9ccc4"];

/**
 * Everyone at sea: how they're doing, and where they're headed.
 * @element ahoy-captains
 * @fires find - the captain's index, to look at their ship
 */
export class Captains extends CustomElement {
    static sheet = sheet;
    private game: Game | null = null;
    private me = -1;

    show(game: Game, me: number) { this.game = game; this.me = me; this.requestUpdate(); }

    private find = (event: Event) => this.dispatchEvent(new CustomEvent("find", { detail: Number((event.currentTarget as HTMLElement).dataset.i) }));

    render() {
        const { game } = this;
        if (!game) return html`<ol></ol>`;
        const now = waitsFor(game);
        return html`<ol>${game.captains.map((captain, i) => html`
            <li key="${captain.id}" class="${captain === now ? "now" : ""}" style="${`--c:${PAINT[captain.colour]}`}">
                <button type="button" data-i="${String(i)}" @click="${this.find}">
                    <strong>${captain.name}${i === this.me ? " (you)" : ""}</strong>
                    <span class="way">${captain.done !== null ? "Home" : captain.loaded ? `Homeward, ${PORTS[captain.home]}` : `To ${PORTS[captain.goal]}`}</span>
                    <span class="stats">
                        <ahoy-stat icon="hull" label="Hull" value="${String(captain.hull)}" of="${String(captain.hullMax)}" low="${String(captain.hull === 1)}"></ahoy-stat>
                        <ahoy-stat icon="crew" label="Crew" value="${String(captain.crew)}" low="${String(captain.crew <= 2)}"></ahoy-stat>
                        <ahoy-stat icon="coins" label="Coins" value="${String(captain.coins)}"></ahoy-stat>
                        <ahoy-stat icon="balls" label="Cannonballs" value="${String(captain.balls)}"></ahoy-stat>
                    </span>
                </button>
            </li>`)}</ol>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-captains": Captains } }
