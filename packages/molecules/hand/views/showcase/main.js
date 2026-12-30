import "@ahoy/hand";
import { current, newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "You" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
play(game, { type: "roll" });
const hand = document.querySelector("ahoy-hand");
hand.show(game, 0);
hand.addEventListener("order", ({ detail }) => { hand.chosen = hand.chosen === detail ? "" : detail; });
window.ready = true;
