import "@ahoy/shop";
import { current, newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "You" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
const me = current(game), shop = document.querySelector("ahoy-shop");
Object.assign(me, { coins: 7, hull: 2 }); Object.assign(game.turn, { phase: "sail" });
shop.show(game, 0);
shop.addEventListener("act", ({ detail }) => { play(game, detail); shop.show(game, 0); });
window.ready = true;
