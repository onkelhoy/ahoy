import { Compass } from "./component";

export * from "./component";

if (!customElements.get("ahoy-compass")) customElements.define("ahoy-compass", Compass);
