import "@ahoy/results";
import { newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "Solveig" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
while (!game.winners) play(game, think(game));
document.querySelector("ahoy-results").show(game, game.captains.findIndex(({ id }) => id === game.winners[0]), true);
window.ready = true;
