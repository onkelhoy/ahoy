import { Hand } from "./component";

export * from "./component";

if (!customElements.get("ahoy-hand")) customElements.define("ahoy-hand", Hand);
