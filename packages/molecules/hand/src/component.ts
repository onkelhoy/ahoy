import { bind, CustomElement, html, property } from "@papit/web-component";
import { targets, waitsFor, type Game, type Order } from "@ahoy/rules";
import "@ahoy/order-card";

import sheet from "./style.css" with { type: "css" };

/**
 * The orders in your hand, the ones you can give now are bright.
 * @element ahoy-hand
 * @fires order - the order
 */
export class Hand extends CustomElement {
    static sheet = sheet;

    /** the one you're aiming */
    @property({ type: String, attribute: false, rerender: true }) chosen: string = "";
    private game: Game | null = null;
    private me = -1;

    show(game: Game, me: number) { this.game = game; this.me = me; this.requestUpdate(); }

    @bind private handlePick(event: CustomEvent<Order>) { event.stopPropagation(); this.dispatchEvent(new CustomEvent("order", { detail: event.detail })); }

    render() {
        const { game, me } = this, hand = game?.captains[me]?.hand ?? [], asked = !!game && waitsFor(game) === game.captains[me], dropping = asked && game.asks[0]?.kind === "drop", mine = asked && game.turn.captain === me;
        const middle = (hand.length - 1) / 2;
        return html`${hand.map((order, i) => html`<ahoy-order-card order="${order}" style="${`--lean:${((i - middle) * 2.5).toFixed(1)}deg;--drop:${(Math.abs(i - middle) ** 2 * 4).toFixed(0)}px`}" chosen="${String(this.chosen === order && hand.indexOf(order) === i)}" disabled="${String(!dropping && (!mine || !targets(game!, order)))}" @pick="${this.handlePick}"></ahoy-order-card>`)}`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-hand": Hand } }
