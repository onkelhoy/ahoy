import { CustomElement, html, property } from "@papit/web-component";
import "@ahoy/icon";
import type { IconName } from "@ahoy/icon";

import sheet from "./style.css" with { type: "css" };

/** What every order is called and does. */
export const ORDERS: Record<string, { icon: IconName; name: string; what: string }> = {
    steam: { icon: "steam", name: "Full steam", what: "One more step this turn." },
    lantern: { icon: "lantern", name: "Lantern", what: "Sail on through fog this turn." },
    sounding: { icon: "sounding", name: "Sounding line", what: "Turn up a tile beside you." },
    patch: { icon: "patch", name: "Patch", what: "Mend one hole, right here." },
    kraken: { icon: "kraken", name: "Steer the kraken", what: "Move it anywhere, once it's been found." },
    chum: { icon: "chum", name: "Steer the megalodon", what: "Move it anywhere, once it's been found." },
    wheel: { icon: "wheel", name: "Shift", what: "Move a wind or a fog to open sea." },
    reroll: { icon: "reroll", name: "Second throw", what: "Roll a die again, aground too." },
    flag: { icon: "flag", name: "White flag", what: "Pirates let you go, for free." },
};

/**
 * One Captain's Order.
 * @element ahoy-order-card
 * @fires pick - the order's id, also when it's disabled: whoever listens can say why
 */
export class OrderCard extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) order: string = "steam";
    @property({ type: Boolean, rerender: true, reflect: true }) disabled: boolean = false;
    @property({ type: Boolean, rerender: true, reflect: true }) chosen: boolean = false;

    private pick = () => this.dispatchEvent(new CustomEvent("pick", { detail: this.order, bubbles: true, composed: true }));

    render() {
        const { icon, name, what } = ORDERS[this.order] ?? ORDERS.steam;
        return html`<button type="button" aria-disabled="${String(this.disabled)}" aria-pressed="${String(this.chosen)}" @click="${this.pick}"><ahoy-icon name="${icon}"></ahoy-icon><strong>${name}</strong><span>${what}</span></button>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-order-card": OrderCard } }
