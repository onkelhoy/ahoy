import { Hud } from "./component";

export * from "./component";

if (!customElements.get("ahoy-hud")) customElements.define("ahoy-hud", Hud);
