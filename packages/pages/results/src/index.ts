import { Results } from "./component";

export * from "./component";

if (!customElements.get("ahoy-results")) customElements.define("ahoy-results", Results);
