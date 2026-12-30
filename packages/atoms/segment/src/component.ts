import { CustomElement, html, property } from "@papit/web-component";

import sheet from "./style.css" with { type: "css" };

export type Choice = { value: string; label: string; colour?: string; disabled?: boolean };

/**
 * Pick one of a few.
 * @element ahoy-segment
 * @fires pick - the value
 */
export class Segment extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) label: string = "";
    @property({ type: String, rerender: true }) value: string = "";
    @property({ type: Object, attribute: false, rerender: true }) choices: Choice[] = [];

    private pick = (event: Event) => {
        const { value } = (event.currentTarget as HTMLElement).dataset;
        if (value === undefined || value === this.value) return;
        this.value = value;
        this.dispatchEvent(new CustomEvent("pick", { detail: value }));
    };

    render() {
        return html`<div role="group" aria-label="${this.label}">${this.choices.map(({ value, label, colour, disabled }) => html`<button type="button" class="${colour ? "swatch" : ""}" style="${colour ? `--c:${colour}` : ""}" title="${label}" aria-label="${label}" data-value="${value}" aria-disabled="${String(!!disabled)}" aria-pressed="${String(value === this.value)}" @click="${this.pick}">${colour ? "" : label}</button>`)}</div>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-segment": Segment } }
