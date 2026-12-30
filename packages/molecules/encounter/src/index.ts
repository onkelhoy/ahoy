import { Encounter } from "./component";

export * from "./component";

if (!customElements.get("ahoy-encounter")) customElements.define("ahoy-encounter", Encounter);
