import { Captains } from "./component";

export * from "./component";

if (!customElements.get("ahoy-captains")) customElements.define("ahoy-captains", Captains);
