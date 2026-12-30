import { bind, CustomElement, html, property } from "@papit/web-component";
import type { Size } from "@ahoy/rules";
import "@papit/button";
import "@papit/input";
import "@papit/switch";
import "@ahoy/icon";
import type { IconName } from "@ahoy/icon";
import "@ahoy/invite";
import type { Choice, Segment } from "@ahoy/segment";
import "@ahoy/segment";

import { loadSettings, saveSettings, type Settings } from "./settings";
import sheet from "./style.css" with { type: "css" };

export type Screen = "title" | "solo" | "lobby" | "settings" | "how";
/** The lobby, as the menu shows it. */
export type LobbyView = { code: string; link: string; host: boolean; me: string; size: Size; bots: number; seats: { id: string; name: string; colour: number }[] };

export const LINES = [["Red Funnel", "#b04a38"], ["Blue Funnel", "#3f749e"], ["Yellow Funnel", "#d0a03c"], ["Green Funnel", "#4d8a68"], ["Violet Funnel", "#8d6a9c"], ["White Funnel", "#c9ccc4"]] as const;
const SIZES: Record<Size, [label: string, about: string]> = { short: ["Short", "About 18 rounds."], medium: ["Medium", "About 26 rounds."], long: ["Long", "About 32 rounds, a whole evening with friends."] };
const HOW: [icon: IconName, title: string, text: string][] = [
    ["anchor", "There and back", "Fetch cargo from the port on your compass, then bring it home. First ship home with a whole hull wins."],
    ["line", "Light", "Every turn you roll two dice. One is light or dark. Light: pick a lighthouse, and three tiles turn up, in the shape on the die and any direction you like. Dark: put one out, and all six round it turn face down."],
    ["steps", "Steps", "The other die is how far you may sail, 1 to 3. Sailing onto a dark tile is allowed. You'll find out what it was."],
    ["aground", "Shallows", "You stop, and roll the die. 1: you slide back. 2: stuck, you lose your next turn. 3: a hole in the hull. Wind carries you one step on, fog ends your turn. Stop on a bottle or a chest to take it."],
    ["kraken", "What lives there", "They hide under tiles until someone finds them. After that a card can steer them anywhere. Nobody can sail onto one, so they're good for blocking someone's way. Sail onto one and you're thrown back with a hole in the hull. It stays there until a card moves it. Lie beside one when the round ends and it may hurt you."],
    ["pirates", "Pirates", "Pay them, outrun them or fire a cannonball. Lose, and they take your coins and your crew."],
    ["coins", "Harbours", "A shipyard mends one hole a turn, and you stay until she's whole. Ports don't mend. Coins mend faster, hire crew, and buy a better engine, plating and a searchlight."],
    ["wheel", "Orders", "You're dealt five and keep three. One a turn, at any time in it, also before the dice. Then you draw back up to three."],
];

/**
 * Everything before and around a game, over the view of the sea.
 * @element ahoy-menu
 * @fires solo - `{size, bots}` @fires create @fires leave @fires start @fires resume
 * @fires join - the code
 * @fires table - `{size?, bots?}` the host changes the voyage
 * @fires paint - 0..5
 * @fires settings - `Settings`
 */
export class Menu extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true, reflect: true }) screen: Screen = "title";
    @property({ type: String, attribute: false, rerender: true }) status: string = "";
    @property({ type: String, attribute: false, rerender: true }) error: string = "";
    /** which one this is, on the front page */
    @property({ type: String, attribute: false, rerender: true }) version: string = "";
    /** there's a game going on behind it */
    @property({ type: Boolean, attribute: false, rerender: true }) sailing: boolean = false;

    settings: Settings = loadSettings();
    private room: LobbyView | null = null;
    private previous: Screen = "title";
    private code = "";

    set lobby(value: LobbyView | null) { this.room = value; this.requestUpdate(); }

    private say(type: string, detail?: unknown) { this.dispatchEvent(new CustomEvent(type, { detail })); }
    private change(part: Partial<Settings>) {
        this.settings = { ...this.settings, ...part };
        saveSettings(this.settings);
        this.say("settings", this.settings);
        this.requestUpdate();
    }

    @bind private handleSolo() { this.error = ""; this.screen = "solo"; }
    @bind private handleSail() { this.say("solo", { size: this.settings.size, bots: this.settings.bots }); }
    @bind private handleCreate() { this.error = ""; this.say("create"); }
    @bind private handleStart() { this.say("start"); }
    @bind private handleResume() { this.say("resume"); }
    @bind private handleLeave() { this.room = null; this.status = ""; this.screen = "title"; this.say("leave"); }
    @bind private handleSettings() { this.previous = this.screen; this.screen = "settings"; }
    @bind private handleHow() { this.previous = this.screen; this.screen = "how"; }
    @bind private handleBack() { this.screen = this.previous === "solo" ? "title" : this.previous; this.previous = "title"; }
    @bind private handleName(event: Event) { this.settings.name = valueOf(event).slice(0, 16); }
    @bind private handleNamed() { this.change({}); }
    @bind private handleCode(event: Event) {
        this.code = valueOf(event).replace(/\D/g, "").slice(0, 4);
        if (this.code.length === 4) this.handleJoin();
    }
    @bind private handleJoin(event?: Event) {
        event?.preventDefault();
        if (this.code.length !== 4) { this.error = "The code has four digits."; return; }
        const { code } = this;
        this.code = "";
        this.error = "";
        this.say("join", code);
    }
    @bind private handleSize(event: Event) { this.table({ size: (event as CustomEvent<Size>).detail }); }
    @bind private handleBots(event: Event) { this.table({ bots: Number((event as CustomEvent<string>).detail) }); }
    @bind private handlePaint(event: Event) { this.say("paint", Number((event as CustomEvent<string>).detail)); }
    @bind private handleMusic(event: Event) { this.change({ music: Number(valueOf(event)) }); }
    @bind private handleSound(event: Event) { this.change({ sound: Number(valueOf(event)) }); }
    @bind private handlePlain(event: Event) { this.change({ plain: !!(event.currentTarget as HTMLInputElement).checked }); }
    @bind private handleQuick(event: Event) { this.change({ quick: !!(event.currentTarget as HTMLInputElement).checked }); }

    private table(part: { size?: Size; bots?: number }) {
        if (this.screen === "lobby") this.say("table", part);
        else this.change(part);
    }

    update() {
        super.update();
        const give = (name: string, choices: Choice[]) => { const segment = this.shadowRoot?.querySelector<Segment>(`.${name}`); if (segment) segment.choices = choices; };
        const seats = this.room?.seats ?? [], lobby = this.screen === "lobby";
        give("size", (Object.keys(SIZES) as Size[]).map(value => ({ value, label: SIZES[value][0] })));
        give("bots", Array.from({ length: lobby ? Math.max(1, 7 - seats.length) : 5 }, (_, i) => i + (lobby ? 0 : 1)).map(count => ({ value: String(count), label: String(count) })));
        give("line", LINES.map(([label, colour], i) => ({ value: String(i), label, colour, disabled: seats.some(seat => seat.colour === i && seat.id !== this.room?.me) })));
        return undefined;
    }

    private voyage(size: Size, bots: number, lowest: number) {
        return html`
            <div class="field"><h2>Voyage</h2><ahoy-segment class="size" label="Voyage" value="${size}" @pick="${this.handleSize}"></ahoy-segment><p>${SIZES[size][1]}</p></div>
            <div class="field"><h2>${lowest ? "Other ships" : "Ships sailed by the computer"}</h2><ahoy-segment class="bots" label="Ships sailed by the computer" value="${String(bots)}" @pick="${this.handleBots}"></ahoy-segment></div>`;
    }

    private get front() {
        return html`
            <h1>Ahoy</h1>
            <p class="lead">Out for cargo, and home again. If the sea lets you.</p>
            <pap-button size="large" @click="${this.handleSolo}">Sail alone</pap-button>
            <pap-button size="large" variant="outline" @click="${this.handleCreate}">Sail with friends</pap-button>
            <form @submit="${this.handleJoin}">
                <pap-input aria-label="Code from a friend" placeholder="Code from a friend" inputmode="numeric" maxlength="4" autocomplete="off" @input="${this.handleCode}"></pap-input>
                <pap-button variant="outline" @click="${this.handleJoin}">Join</pap-button>
            </form>
            <label class="field">Your name <pap-input aria-label="Your name" maxlength="16" autocomplete="nickname" value="${this.settings.name}" @input="${this.handleName}" @change="${this.handleNamed}"></pap-input></label>
            <div class="row"><pap-button variant="clear" @click="${this.handleHow}">How to play</pap-button><pap-button variant="clear" @click="${this.handleSettings}">Settings</pap-button></div>
            ${this.version ? html`<p class="version">${`Version ${this.version}`}</p>` : ""}`;
    }

    private get solo() {
        const { size, bots } = this.settings;
        return html`<h1>Sail alone</h1>${this.voyage(size, bots, 1)}<pap-button size="large" @click="${this.handleSail}">Cast off</pap-button><div class="row"><pap-button variant="clear" @click="${this.handleLeave}">Back</pap-button><pap-button variant="clear" @click="${this.handleHow}">How to play</pap-button></div>`;
    }

    private get together() {
        const { room } = this;
        if (!room) return html`<h1>Ahoy</h1><p class="lead" role="status">${this.status || "Connecting…"}</p><pap-button variant="outline" @click="${this.handleLeave}">Cancel</pap-button>`;
        const mine = room.seats.find(({ id }) => id === room.me), ready = room.seats.length + room.bots > 1;
        return html`
            <ahoy-invite code="${room.code}" link="${room.link}"></ahoy-invite>
            <ul>${room.seats.map(({ id, name, colour }) => html`<li key="${id}" style="${`--c:${LINES[colour][1]}`}">${name}${id === room.me ? " (you)" : ""}<span>${LINES[colour][0]}</span></li>`)}</ul>
            <div class="field"><h2>Your line</h2><ahoy-segment class="line" label="Your line" value="${String(mine?.colour ?? "")}" @pick="${this.handlePaint}"></ahoy-segment></div>
            ${room.host ? html`${this.voyage(room.size, room.bots, 0)}<pap-button size="large" disabled="${ready ? "" : "true"}" @click="${this.handleStart}">${ready ? "Cast off" : "Waiting for a second ship"}</pap-button>`
                : html`<p>${`${SIZES[room.size][0]} voyage. ${room.bots ? `${room.bots} sailed by the computer. ` : ""}Waiting for the host to cast off.`}</p>`}
            <div class="row"><pap-button variant="clear" @click="${this.handleLeave}">Leave</pap-button><pap-button variant="clear" @click="${this.handleHow}">How to play</pap-button></div>`;
    }

    private get options() {
        const { music, sound, plain, quick } = this.settings;
        return html`
            <h1>Settings</h1>
            <label class="slide">Music <output>${`${Math.round(music * 100)}%`}</output><input type="range" min="0" max="1" step=".05" value="${String(music)}" @input="${this.handleMusic}"></label>
            <label class="slide">Sound <output>${`${Math.round(sound * 100)}%`}</output><input type="range" min="0" max="1" step=".05" value="${String(sound)}" @input="${this.handleSound}"></label>
            <div class="toggle"><span>Quicker turns</span><pap-switch aria-label="Quicker turns" checked="${String(quick)}" @change="${this.handleQuick}"></pap-switch></div>
            <div class="toggle"><span>Simpler picture, for slow devices</span><pap-switch aria-label="Simpler picture" checked="${String(plain)}" @change="${this.handlePlain}"></pap-switch></div>
            ${this.sailing ? html`<pap-button size="large" @click="${this.handleResume}">Back to the game</pap-button><div class="row"><pap-button variant="clear" @click="${this.handleHow}">How to play</pap-button><pap-button variant="clear" @click="${this.handleLeave}">Leave the game</pap-button></div>` : html`<pap-button size="large" @click="${this.handleBack}">Done</pap-button>`}`;
    }

    private get rules() {
        return html`<h1>How to play</h1><dl>${HOW.map(([icon, title, text]) => html`<div><ahoy-icon name="${icon}"></ahoy-icon><dt>${title}</dt><dd>${text}</dd></div>`)}</dl><pap-button size="large" @click="${this.handleBack}">Done</pap-button>`;
    }

    render() {
        const page = { title: () => this.front, solo: () => this.solo, lobby: () => this.together, settings: () => this.options, how: () => this.rules }[this.screen]();
        return html`<main>${page}${this.error ? html`<p class="error" role="alert">${this.error}</p>` : ""}</main>`;
    }
}

const valueOf = (event: Event) => String((event.currentTarget as HTMLInputElement).value ?? "");

declare global { interface HTMLElementTagNameMap { "ahoy-menu": Menu } }
