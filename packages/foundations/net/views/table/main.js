import { invited, Room } from "@ahoy/net";
import { think } from "@ahoy/rules";

const room = window.room = new Room(invited() ? "Guest" : "Host", "short", 1), out = document.querySelector("pre"), log = window.log = [];
const show = () => { out.textContent = JSON.stringify({ code: room.code, link: room.link, host: room.isHost, lobby: room.lobby, round: room.game?.round, turn: room.game?.turn, log: log.slice(-12) }, null, 2); };
room.on("lobby", show);
room.on("status", status => { log.push(`status: ${status}`); show(); });
room.on("play", ({ out }) => { log.push(...out.map(({ type }) => type)); show(); room.nudge(); });
if (invited()) await room.join(invited());
document.querySelector("#create").onclick = () => room.create();
document.querySelector("#start").onclick = () => room.start();
document.querySelector("#act").onclick = () => room.act(think(room.game));
window.ready = true;
