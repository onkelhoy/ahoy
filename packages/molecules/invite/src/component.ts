import { bind, CustomElement, html, property } from "@papit/web-component";
import "@papit/button";

import { encodeQr } from "./qr";
import sheet from "./style.css" with { type: "css" };

const QUIET_ZONE = 4;

/**
 * The four digits to read out, a picture to scan and a link to send.
 * @element ahoy-invite
 */
export class Invite extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) code: string = "";
    @property({ type: String, rerender: true }) link: string = "";
    private copied = false;
    private drawn = "";

    /** The share sheet on a phone, else the link is copied. */
    @bind
    private async handleShare() {
        const url = this.link;
        if (matchMedia("(pointer: coarse)").matches && navigator.share) return void navigator.share({ url }).catch(() => undefined);
        try { await navigator.clipboard.writeText(url); }
        catch { return void window.prompt("Copy the link", url); }
        this.copied = true;
        this.requestUpdate();
        setTimeout(() => { this.copied = false; this.requestUpdate(); }, 2000);
    }

    update() {
        super.update();
        const holder = this.shadowRoot?.querySelector<HTMLElement>(".qr"), { link } = this;
        if (holder && link && this.drawn !== link) { this.drawn = link; holder.replaceChildren(draw(link)); }
        return undefined;
    }

    render() {
        return html`<div class="qr" role="img" aria-label="QR code of the link"></div>
            <div><p>Code</p><p class="code" aria-label="${[...this.code].join(" ")}">${this.code}</p><pap-button size="small" variant="outline" @click="${this.handleShare}">${this.copied ? "Copied" : "Share the link"}</pap-button></div>`;
    }
}

/** One path, not a square per dot. */
function draw(link: string) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), code = encodeQr(link);
    if (!code) return svg;
    const side = code.size + QUIET_ZONE * 2, path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", `0 0 ${side} ${side}`);
    svg.setAttribute("shape-rendering", "crispEdges");
    path.setAttribute("d", code.modules.map((dark, i) => dark ? `M${i % code.size + QUIET_ZONE} ${Math.floor(i / code.size) + QUIET_ZONE}h1v1h-1z` : "").join(""));
    svg.append(path);
    return svg;
}

declare global { interface HTMLElementTagNameMap { "ahoy-invite": Invite } }
