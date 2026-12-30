import "@ahoy/segment";
const [a, b] = document.querySelectorAll("ahoy-segment");
a.choices = ["Short", "Medium", "Long"].map(label => ({ value: label.toLowerCase(), label })); a.value = "short";
b.choices = ["#a63a2c", "#2f5f86", "#c9952f", "#3f7154"].map((colour, i) => ({ value: String(i), label: `Line ${i}`, colour, disabled: i === 3 })); b.value = "1";
window.ready = true;
