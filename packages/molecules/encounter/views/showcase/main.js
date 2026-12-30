import "@ahoy/encounter";
import { current, newGame, play, think } from "@ahoy/rules";
const game = newGame("short", [{ id: "me", name: "You" }, { id: "a", name: "Ingrid", bot: true }, { id: "b", name: "Osvald", bot: true }], 7);
const asks = [{ kind: "aground", captain: 0, roll: 0, from: { q: 0, r: 0 } }, { kind: "pirates", captain: 0, pirate: 1, toll: 2, ashore: false }, { kind: "overboard", captain: 0 }];
document.querySelectorAll("ahoy-encounter").forEach((element, i) => { element.show({ ...game, asks: [asks[i]] }, 0); element.addEventListener("choose", ({ detail }) => console.log(detail)); });
window.ready = true;
