import { App } from "@ahoy/game";

const sorry = text => { const p = document.createElement("p"); p.className = "sorry"; p.textContent = text; document.body.replaceChildren(p); };

if (!navigator.gpu) sorry("Ahoy needs WebGPU, and this browser doesn't have it. Try the newest Chrome, Edge or Safari.");
else
{
    const app = new App(document.querySelector("canvas"));
    if (["localhost", "127.0.0.1"].includes(location.hostname)) window.app = app;
    app.start().then(() => { window.ready = true; }, error => { console.error("[error ahoy] couldn't start", error); sorry("The sea didn't load. Reload the page, or try another browser."); });
}
