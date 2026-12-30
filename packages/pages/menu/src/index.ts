import { Menu } from "./component";

export * from "./component";
export * from "./settings";

if (!customElements.get("ahoy-menu")) customElements.define("ahoy-menu", Menu);
