import "@ahoy/hud";
import { newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "Solveig" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
const hud = window.hud = document.querySelector("ahoy-hud"), show = () => hud.show(game, 0);
hud.addEventListener("act", ({ detail }) => { play(game, detail); if (detail.type === "roll") hud.roll(game.turn.die, game.turn.beam); while (game.turn.captain !== 0 || game.turn.phase === "light") play(game, think(game)); show(); });
show(); hud.bearing = 1; hud.say("A gull lands on the bridge");
window.ready = true;
