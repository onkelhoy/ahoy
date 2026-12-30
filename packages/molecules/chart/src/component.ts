import { bind, CustomElement, html } from "@papit/web-component";
import { PORTS, toWorld, YARD_NAMES, type Cell, type Game } from "@ahoy/rules";

import sheet from "./style.css" with { type: "css" };

const PAINT = ["#a63a2c", "#2f5f86", "#b98217", "#3f7154", "#765286", "#5f6667"];
const SEA: Partial<Record<string, string>> = { wind: "#9dbcc0", fog: "#d5d5cd", shallows: "#c5b88f", kraken: "#a7b9ba" };

/**
 * The sea chart: what's known, on paper.
 * @element ahoy-chart
 * @fires go - `{x, z}` on the board, to look there
 */
export class Chart extends CustomElement {
    static sheet = sheet;
    private game: Game | null = null;
    private me = -1;
    private scale = 1;

    show(game: Game, me: number) { this.game = game; this.me = me; this.draw(); }

    firstRender() { new ResizeObserver(() => this.draw()).observe(this); }

    @bind private handleClick(event: MouseEvent) {
        const { offsetX, offsetY } = event, { clientWidth, clientHeight } = event.currentTarget as HTMLCanvasElement;
        this.dispatchEvent(new CustomEvent("go", { detail: { x: (offsetX - clientWidth / 2) / this.scale, z: (offsetY - clientHeight / 2) / this.scale } }));
    }

    private draw() {
        const { game } = this, canvas = this.shadowRoot?.querySelector("canvas"), side = canvas?.clientWidth ?? 0;
        if (!game || !canvas || !side) return;
        const ratio = devicePixelRatio || 1, pen = canvas.getContext("2d")!, scale = this.scale = side / ((game.radius * 2 + 1.6) * Math.sqrt(3)), size = scale * .97;
        canvas.width = canvas.height = side * ratio;
        pen.setTransform(ratio, 0, 0, ratio, side / 2 * ratio, side / 2 * ratio);
        const put = (hex: { q: number; r: number }) => { const [x, z] = toWorld(hex); return [x * scale, z * scale] as const; };
        const hexagon = (x: number, y: number, much = 1) => { pen.beginPath(); for (let i = 0; i < 6; i++) { const a = (i + .5) * Math.PI / 3; pen.lineTo(x + Math.cos(a) * size * much, y + Math.sin(a) * size * much); } pen.closePath(); };
        const dot = (x: number, y: number, r: number, colour: string) => { pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fillStyle = colour; pen.fill(); };
        const known = (cell: Cell) => cell.up || cell.ground !== "sea";

        for (const cell of game.cells)
        {
            const [x, y] = put(cell);
            hexagon(x, y);
            pen.fillStyle = cell.ground === "rock" ? "#77756a" : cell.ground === "light" ? "#e0ab4c" : cell.ground === "port" || cell.ground === "yard" ? "#8d8468" : known(cell) ? SEA[cell.tile ?? ""] ?? "#b4c6c4" : "#e3dfcf";
            pen.fill();
            pen.strokeStyle = "#5c5a4d40";
            pen.lineWidth = 1;
            pen.stroke();
        }
        const { goal, home, loaded, done } = game.captains[this.me] ?? { goal: -1, home: -1, loaded: false, done: 0 }, aim = done === null ? loaded ? home : goal : -1;
        const text = Math.max(11, Math.min(17, scale * 1.05));
        pen.textAlign = "center";
        pen.lineJoin = "round";
        for (const cell of game.cells)
        {
            if (cell.ground !== "port" && cell.ground !== "yard") continue;
            const [x, y] = put(cell), port = cell.ground === "port";
            if (port && cell.place === aim) { pen.lineWidth = 3; pen.strokeStyle = "#a8412f"; pen.beginPath(); pen.arc(x, y, size * 1.7, 0, Math.PI * 2); pen.stroke(); }
            pen.font = `${port ? text : text * .8}px Federo, serif`;
            pen.lineWidth = 4;
            pen.strokeStyle = "#e3dfcfd9";
            pen.fillStyle = "#26302f";
            const name = (port ? PORTS : YARD_NAMES)[cell.place] ?? "", half = pen.measureText(name).width / 2, at = Math.max(half + 4 - side / 2, Math.min(side / 2 - half - 4, x)), down = y + (y > side / 2 - size * 3 ? -size * 1.4 : size * 1.4 + text * .7);
            pen.strokeText(name, at, down);
            pen.fillText(name, at, down);
        }
        for (const pirate of game.pirates) { const [x, y] = put(pirate); dot(x, y, size * .55, "#1b1b1b"); }
        for (const [beast, colour] of [[game.kraken, "#7d2f36"], [game.megalodon, "#33474f"]] as const) if (beast) { const [x, y] = put(beast); hexagon(x, y, .8); pen.fillStyle = colour; pen.fill(); }
        game.captains.forEach((captain, i) => {
            if (captain.done !== null) return;
            const [x, y] = put(captain);
            dot(x, y, size * (i === this.me ? .95 : .75), "#fff");
            dot(x, y, size * (i === this.me ? .72 : .55), PAINT[captain.colour]);
        });
    }

    render() { return html`<canvas role="img" aria-label="Sea chart" @click="${this.handleClick}"></canvas>`; }
}

declare global { interface HTMLElementTagNameMap { "ahoy-chart": Chart } }
