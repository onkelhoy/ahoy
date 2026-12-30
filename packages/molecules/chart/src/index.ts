import { Chart } from "./component";

export * from "./component";

if (!customElements.get("ahoy-chart")) customElements.define("ahoy-chart", Chart);
