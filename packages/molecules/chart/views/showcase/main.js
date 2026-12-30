import "@ahoy/chart";
import { current, newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "You" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
for (let i = 0; i < 60; i++) play(game, think(game));
document.querySelector("ahoy-chart").show(game, 0);
window.ready = true;
