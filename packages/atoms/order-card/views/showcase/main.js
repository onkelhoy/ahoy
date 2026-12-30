import { ORDERS } from "@ahoy/order-card";
document.body.innerHTML = Object.keys(ORDERS).map((order, i) => `<ahoy-order-card order="${order}" ${i === 1 ? "chosen" : ""} ${i === 2 ? "disabled" : ""}></ahoy-order-card>`).join("");
window.ready = true;
