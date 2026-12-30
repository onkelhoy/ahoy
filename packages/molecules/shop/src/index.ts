import { Shop } from './component.js';

// export 
export * from "./component";
export * from "./types";

// Register the element with the browser

if (!window.customElements) {
  throw new Error('Custom Elements not supported');
}

if (!window.customElements.get('ahoy-shop')) {
  window.customElements.define('ahoy-shop', Shop);
}
