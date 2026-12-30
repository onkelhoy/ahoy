import { bind, CustomElement, html } from "@papit/web-component";
import { options, type Ask, type Game, type Option } from "@ahoy/rules";
import "@papit/button";
import "@ahoy/icon";
import type { Die } from "@ahoy/die";
import "@ahoy/die";
import type { IconName } from "@ahoy/icon";

import sheet from "./style.css" with { type: "css" };

type Text = { icon: IconName; title: string; what: string };
const GROUND = ["", "She slides off, back where you came from.", "Stuck fast. You lose your next turn.", "Over it, but with a hole in the hull."];

function tell(ask: Ask): Text {
    switch (ask.kind)
    {
        case "aground": return { icon: "aground", title: "Aground", what: ask.roll ? GROUND[ask.roll] : "Roll the die. 1: you slide back. 2: stuck, you lose your next turn. 3: a hole in the hull." };
        // that one is answered with the cards themselves
        case "drop": return { icon: "wheel", title: "", what: "" };
        case "pirates": return { icon: "pirates", title: ask.ashore ? "Pirates on the quay" : "Pirates alongside", what: `They want ${ask.toll} ${ask.toll === 1 ? "coin" : "coins"}, or they come aboard.` };
        case "overboard": return { icon: "overboard", title: "Man overboard", what: "Heave to and pull them out, or leave them to the sharks." };
    }
}
const LABEL: Record<Option, string> = { roll: "Roll the die", accept: "So be it", reroll: "Second throw", pay: "Pay", fight: "Fire a cannonball", run: "Outrun them", flag: "White flag", rescue: "Turn back for them", leave: "Sail on" };
const MORE: Partial<Record<Option, string>> = { fight: "hits on 2 and 3", run: "gets away on 2 and 3", rescue: "ends your turn", leave: "one crew less" };

/**
 * Something has come up, and you choose.
 * @element ahoy-encounter
 * @fires choose - the option
 */
export class Encounter extends CustomElement {
    static sheet = sheet;
    private game: Game | null = null;
    private me = -1;

    show(game: Game, me: number) {
        this.game = game;
        this.me = me;
        this.hidden = game.asks[0]?.captain !== me || game.asks[0].kind === "drop" || !!game.winners;
        this.requestUpdate();
    }

    @bind private handleChoice(event: Event) { this.dispatchEvent(new CustomEvent("choose", { detail: (event.currentTarget as HTMLElement).dataset.option })); }

    update() {
        super.update();
        const [ask] = this.game?.asks ?? [];
        if (ask?.kind === "aground" && ask.roll) void this.shadowRoot?.querySelector<Die>("ahoy-die")?.roll(String(ask.roll));
        return undefined;
    }

    render() {
        const { game } = this, ask = game?.asks[0];
        if (!game || !ask || ask.captain !== this.me) return html`<section></section>`;
        const { icon, title, what } = tell(ask);
        return html`<section role="alertdialog" aria-label="${title}">
            <header>${ask.kind === "aground" ? html`<ahoy-die kind="steps"></ahoy-die>` : html`<ahoy-icon name="${icon}"></ahoy-icon>`}<div><h2>${title}</h2><p>${what}</p></div></header>
            <div class="answers">${options(game).filter(({ able }) => able).map(({ option }, i) => html`<pap-button variant="${i ? "outline" : "filled"}" data-option="${option}" @click="${this.handleChoice}">${`${LABEL[option]}${MORE[option] ? `, ${MORE[option]}` : ""}`}</pap-button>`)}</div>
        </section>`;
    }
}

declare global { interface HTMLElementTagNameMap { "ahoy-encounter": Encounter } }
