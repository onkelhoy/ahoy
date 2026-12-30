import { Stat } from "./component";

export * from "./component";

if (!customElements.get("ahoy-stat")) customElements.define("ahoy-stat", Stat);
