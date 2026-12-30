import { App } from "@ahoy/game";

const sorry = text => { const p = document.createElement("p"); p.className = "sorry"; p.textContent = text; document.body.replaceChildren(p); };

/** An old page from the cache gets itself the new one, once. */
async function renew() {
    const mine = document.querySelector('meta[name="version"]')?.content;
    if (!mine || sessionStorage.getItem("ahoy:renewed") === mine) return;
    const page = await fetch(location.pathname, { cache: "reload", signal: AbortSignal.timeout(4000) }).then(answer => answer.text()).catch(() => ""), newest = page.match(/name="version" content="([^"]+)"/)?.[1];
    if (!newest || newest === mine) return;
    sessionStorage.setItem("ahoy:renewed", mine);
    location.reload();
    await new Promise(() => undefined);
}
await renew();

if (!navigator.gpu) sorry("Ahoy needs WebGPU, and this browser doesn't have it. Try the newest Chrome, Edge or Safari.");
else
{
    const app = new App(document.querySelector("canvas"));
    if (["localhost", "127.0.0.1"].includes(location.hostname)) window.app = app;
    app.start().then(() => { window.ready = true; }, error => { console.error("[error ahoy] couldn't start", error); sorry("The sea didn't load. Reload the page, or try another browser."); });
}
