import { Invite } from "./component";

export * from "./component";

if (!customElements.get("ahoy-invite")) customElements.define("ahoy-invite", Invite);
