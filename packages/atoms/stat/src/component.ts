import { CustomElement, html, property } from "@papit/web-component";
import "@ahoy/icon";
import type { IconName } from "@ahoy/icon";

import sheet from "./style.css" with { type: "css" };

/**
 * How much of something you have. `of` shows it as pips instead of a number.
 * @element ahoy-stat
 */
export class Stat extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) icon: IconName = "coins";
    @property({ type: String, rerender: true }) label: string = "";
    @property({ type: Number, rerender: true }) value: number = 0;
    @property({ type: Number, rerender: true }) of: number = 0;
    /** little enough to worry */
    @property({ type: Boolean, reflect: true }) low: boolean = false;
    private shown: number | null = null;
    private readonly born = performance.now();

    update() {
        super.update();
        const { value, shown } = this;
        this.shown = value;
        // what it starts with isn't news
        if (shown !== null && shown !== value && performance.now() - this.born > 1500) this.animate([{ transform: "none" }, { transform: `translateY(${value > shown ? -5 : 4}px)`, color: value > shown ? "var(--lamp)" : "var(--signal)" }, { transform: "none" }], { duration: 520, easing: "ease-out" });
        return undefined;
    }

    render() {
        const { value, of } = this;
        return html`<span class="stat" role="img" aria-label="${`${this.label} ${value}${of ? ` of ${of}` : ""}`}" title="${this.label}"><ahoy-icon name="${this.icon}"></ahoy-icon>${of ? html`<span class="pips">${Array.from({ length: of }, (_, i) => html`<i class="${i < value ? "on" : ""}"></i>`)}</span>` : html`<b>${value}</b>`}</span>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-stat": Stat } }
