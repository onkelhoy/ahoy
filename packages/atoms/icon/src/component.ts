import { CustomElement, html, property } from "@papit/web-component";

import { PATHS, type IconName } from "./paths";
import sheet from "./style.css" with { type: "css" };

export type { IconName };
export const ICONS = Object.keys(PATHS) as IconName[];

/**
 * A line icon in the colour of the text, as large as the text.
 * @element ahoy-icon
 */
export class Icon extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) name: IconName = "hull";

    update() {
        super.update();
        const path = this.shadowRoot?.querySelector("path");
        path?.setAttribute("d", PATHS[this.name] ?? "");
        return undefined;
    }

    render() { return html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=""></path></svg>`; }
}

declare global { interface HTMLElementTagNameMap { "ahoy-icon": Icon } }
