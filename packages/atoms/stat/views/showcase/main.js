import "@ahoy/stat";
const [more, less] = document.querySelectorAll("button"), coins = document.querySelector("#coins");
more.onclick = () => { coins.value += 2; }; less.onclick = () => { coins.value -= 1; };
window.ready = true;
