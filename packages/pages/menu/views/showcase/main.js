import "@ahoy/menu";
const menu = window.menu = document.querySelector("ahoy-menu");
for (const type of ["solo", "create", "join", "leave", "start", "table", "paint", "settings"]) menu.addEventListener(type, ({ detail }) => console.log(type, detail));
menu.addEventListener("create", () => { menu.lobby = { code: "4821", link: "https://example.com/?g=4821", host: true, me: "a", size: "short", bots: 1, seats: [{ id: "a", name: "Solveig", colour: 0 }, { id: "b", name: "Magnus", colour: 3 }] }; menu.screen = "lobby"; });
window.ready = true;
