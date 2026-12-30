import "@ahoy/compass";
document.querySelector("input").oninput = ({ target }) => { document.querySelector("ahoy-compass").bearing = Number(target.value); };
window.ready = true;
