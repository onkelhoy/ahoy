import { ICONS } from "@ahoy/icon";
document.querySelector("main").innerHTML = ICONS.map(name => `<p style="display:inline-grid;justify-items:center;width:7rem;font-size:.9rem"><ahoy-icon name="${name}" style="width:2.5rem;height:2.5rem"></ahoy-icon>${name}</p>`).join("");
window.ready = true;
