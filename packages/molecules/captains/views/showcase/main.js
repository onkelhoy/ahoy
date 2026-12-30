import "@ahoy/captains";
import { current, newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "You" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
document.querySelector("ahoy-captains").show(game, 0);
window.ready = true;
