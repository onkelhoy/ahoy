import { Die } from "./component";

export * from "./component";

if (!customElements.get("ahoy-die")) customElements.define("ahoy-die", Die);
