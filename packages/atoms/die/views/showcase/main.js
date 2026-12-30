import "@ahoy/die";
const [steps, light] = document.querySelectorAll("ahoy-die"), any = list => list[Math.floor(Math.random() * list.length)];
document.querySelector("button").onclick = () => { steps.roll(any(["1", "2", "3"])); light.roll(any(["ring", "fan", "beam", "flood", "dark"])); };
window.ready = true;
