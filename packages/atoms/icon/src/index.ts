import { Icon } from "./component";

export * from "./component";

if (!customElements.get("ahoy-icon")) customElements.define("ahoy-icon", Icon);
