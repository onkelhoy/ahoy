import { PORTS, toWorld, YARD_NAMES, type Game } from "@ahoy/rules";
import type { BoardView } from "@ahoy/stage";

/** Names over the harbours. */
export class Labels {
    readonly element = document.createElement("div");
    private spots: { x: number; z: number; label: HTMLElement; port: number }[] = [];
    constructor(private readonly view: BoardView) { this.element.className = "labels"; }

    build(game: Game) {
        this.spots = game.cells.filter(({ ground }) => ground === "port" || ground === "yard").map(cell => {
            const [x, z] = toWorld(cell), label = document.createElement("span"), port = cell.ground === "port";
            label.textContent = (port ? PORTS : YARD_NAMES)[cell.place] ?? "";
            label.className = cell.ground;
            return { x, z, label, port: port ? cell.place : -1 };
        });
        this.element.replaceChildren(...this.spots.map(({ label }) => label));
    }

    update(aim: number) {
        const { view } = this;
        for (const { x, z, label, port } of this.spots)
        {
            const at = view.screen(x, 1.5, z);
            label.hidden = !at || view.focus.far > (port >= 0 ? 60 : 24);
            if (at) label.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -100%)`;
            label.classList.toggle("aim", port >= 0 && port === aim);
        }
    }
}
