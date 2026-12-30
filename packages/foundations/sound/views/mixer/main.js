import { EFFECTS, SONGS, Sound } from "@ahoy/sound";

const sound = window.sound = new Sound();
sound.volume(.8, .8);
const button = (parent, text, click) => { const b = document.createElement("button"); b.textContent = text; b.onclick = click; document.querySelector(parent).append(b); };
for (const song of Object.keys(SONGS)) button("#songs", song, () => sound.music(song, 1));
button("#songs", "stop", () => sound.music(null, 1));
const now = {}, beds = ["sea", "wind", "gale", "rain", "engine", "crowd", "work"];
for (const name of beds) button("#beds", name, ({ target }) => { now[name] = now[name] ? 0 : 1; target.style.outline = now[name] ? "2px solid" : ""; sound.surround(now); });
for (const name of Object.keys(EFFECTS)) if (!beds.includes(name)) button("#effects", name, () => sound.play(name));
window.ready = true;
