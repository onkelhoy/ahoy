import { OrderCard } from "./component";

export * from "./component";

if (!customElements.get("ahoy-order-card")) customElements.define("ahoy-order-card", OrderCard);
