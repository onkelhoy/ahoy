import { CustomElement, html, property } from "@papit/web-component";
import "@ahoy/icon";
import type { IconName } from "@ahoy/icon";

import sheet from "./style.css" with { type: "css" };

/** Turn that brings each side to the front. */
const SIDES = [[0, 0], [0, -90], [0, 180], [0, 90], [-90, 0], [90, 0]];
const STEPS = ["1", "2", "3", "1", "2", "3"], LIGHTS = ["line", "both", "curve", "triangle", "dark", "dark"];

/**
 * A die that tumbles to a side with `roll("2")` or `roll("line")`.
 * @element ahoy-die
 */
export class Die extends CustomElement {
    static sheet = sheet;

    @property({ type: String, reflect: true, rerender: true }) kind: "steps" | "light" = "steps";
    @property({ type: String }) value: string = "";
    private turns = 0;

    private get sides() { return this.kind === "light" ? LIGHTS : STEPS; }

    /** Resolves when it lies still. */
    async roll(value: string) {
        this.value = value;
        const side = this.sides.indexOf(value), cube = this.shadowRoot?.querySelector<HTMLElement>(".cube");
        if (side < 0 || !cube) return;
        const [x, y] = SIDES[side], from = getComputedStyle(cube).transform, to = `rotateX(${x + 360 * 2}deg) rotateY(${y + 360 * (2 + ++this.turns % 2)}deg)`;
        cube.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        await cube.animate([{ transform: from === "none" ? "rotateX(0) rotateY(0)" : from }, { transform: to }], { duration: 850, easing: "cubic-bezier(.15,.7,.25,1)" }).finished.catch(() => undefined);
    }

    render() {
        return html`<div class="cube">${this.sides.map((side, i) => html`<span class="side s${i} ${side}">${this.kind === "light" ? html`<ahoy-icon name="${side as IconName}"></ahoy-icon>` : side}</span>`)}</div>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-die": Die } }
