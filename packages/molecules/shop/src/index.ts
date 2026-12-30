import { Shop } from "./component";

export * from "./component";

if (!customElements.get("ahoy-shop")) customElements.define("ahoy-shop", Shop);
