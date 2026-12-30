import { Segment } from "./component";

export * from "./component";

if (!customElements.get("ahoy-segment")) customElements.define("ahoy-segment", Segment);
