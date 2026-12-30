import { CustomElement, html, property } from "@papit/web-component";

import sheet from "./style.css" with { type: "css" };

/**
 * Which way it is, and how far. `bearing` in radians clockwise from up, as you see the board.
 * @element ahoy-compass
 */
export class Compass extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) to: string = "";
    @property({ type: Number, rerender: true }) far: number = 0;
    private angle = 0;

    set bearing(value: number) {
        // the short way round
        this.angle += Math.atan2(Math.sin(value - this.angle), Math.cos(value - this.angle));
        this.style.setProperty("--turn", `${this.angle}rad`);
    }

    render() {
        return html`
            <div class="rose" role="img" aria-label="${`${this.to}, ${this.far} hexagons away`}"><i></i></div>
            <p><strong>${this.to}</strong>${this.far} hexagons</p>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-compass": Compass } }
